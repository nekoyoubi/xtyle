import { godotTheme, type GodotColor, type GodotFrame, type GodotIcon, type GodotFont, type GodotStyleBox, type GodotStretch, type GodotTexture, type GodotTextureBox } from "../godot.js";
import { encodeBase64 } from "../theme-assets.js";
import type { EmitOptions, TokenRegister } from "../types.js";

/**
 * Emit a Godot 4 `Theme` resource (`.tres`) from the register: Godot's own Controls skinned the way xtyle's components
 * read the same tokens, `HeaderLarge` / `HeaderMedium` / `HeaderSmall` label variations, the font families as
 * `SystemFont`s, and every token as typed metadata (`xtyle_colors`, `xtyle_numbers`, `xtyle_curves`, `xtyle_strings`)
 * for a game to read by name.
 *
 * Given the theme's `fonts`, a face whose family a font names draws first, as a `FontFile` (inline from a `data:`
 * source, or a `res://` file from a relative one) with the system stack as its fallback. Given its `frames`, the framed
 * Controls draw the art as `StyleBoxTexture`s.
 */
export function emitGodot(register: TokenRegister, options: EmitOptions = {}): string {
	const theme = godotTheme(register, { fonts: options.fonts, frames: options.frames, resRoot: options.resRoot });
	const resources = new Resources();
	const fontRefs = new Map<string, string>();
	for (const [key, font] of Object.entries(theme.fonts)) fontRefs.set(key, fontResource(resources, key, font));

	const lines: string[] = [];
	lines.push(`metadata/xtyle_colors = ${dictionary(theme.colors, color)}`);
	lines.push(`metadata/xtyle_numbers = ${dictionary(theme.numbers, real)}`);
	lines.push(`metadata/xtyle_curves = ${dictionary(theme.curves, (curve) => `PackedFloat32Array(${curve.map(real).join(", ")})`)}`);
	lines.push(`metadata/xtyle_strings = ${dictionary(theme.strings, (text) => JSON.stringify(text))}`);
	if (Object.keys(theme.frames).length) lines.push(`metadata/xtyle_frames = ${dictionary(theme.frames, frameDictionary)}`);
	lines.push(`default_font = ${fontRefs.get(theme.defaultFont)}`);
	lines.push(`default_font_size = ${theme.defaultFontSize}`);

	for (const [type, items] of Object.entries(theme.types)) {
		if (items.base) lines.push(`${type}/base_type = &"${items.base}"`);
		for (const [name, value] of Object.entries(items.colors ?? {})) lines.push(`${type}/colors/${name} = ${color(value)}`);
		for (const [name, value] of Object.entries(items.constants ?? {})) lines.push(`${type}/constants/${name} = ${Math.round(value)}`);
		for (const [name, value] of Object.entries(items.fontSizes ?? {})) lines.push(`${type}/font_sizes/${name} = ${Math.round(value)}`);
		for (const [name, key] of Object.entries(items.fonts ?? {})) {
			const ref = fontRefs.get(key);
			if (ref) lines.push(`${type}/fonts/${name} = ${ref}`);
		}
		for (const [name, box] of Object.entries(items.styles ?? {})) {
			const id = `${boxType(box)}_${type}_${name}`;
			const body = box.kind === "texture" ? textureBoxBody(box, textureResource(resources, box.texture)) : boxBody(box);
			lines.push(`${type}/styles/${name} = ${resources.sub(boxType(box), id, body)}`);
		}
		for (const [name, icon] of Object.entries(items.icons ?? {})) {
			const id = `${type}_${name}`;
			const image = resources.sub("Image", `Image_${id}`, iconImageBody(icon));
			lines.push(`${type}/icons/${name} = ${resources.sub("ImageTexture", `ImageTexture_${id}`, `image = ${image}`)}`);
		}
	}

	const head = [...resources.exts, ...resources.subs].join("\n");
	return `[gd_resource type="Theme" load_steps=${resources.exts.length + resources.subs.length + 1} format=3]\n\n${head}\n[resource]\n${lines.join("\n")}\n`;
}

class Resources {
	readonly exts: string[] = [];
	readonly subs: string[] = [];
	private readonly shared = new Map<string, string>();

	sub(type: string, id: string, body: string): string {
		this.subs.push(`[sub_resource type="${type}" id="${id}"]\n${body}\n`);
		return `SubResource("${id}")`;
	}

	once(key: string, make: () => string): string {
		const known = this.shared.get(key);
		if (known) return known;
		const ref = make();
		this.shared.set(key, ref);
		return ref;
	}

	ext(type: string, path: string): string {
		return this.once(`ext:${type}:${path}`, () => {
			const id = `${this.exts.length + 1}_${type}`;
			this.exts.push(`[ext_resource type="${type}" path=${JSON.stringify(path)} id="${id}"]\n`);
			return `ExtResource("${id}")`;
		});
	}

	count(prefix: string): number {
		return this.subs.filter((sub) => sub.includes(`id="${prefix}_`)).length;
	}
}

const WGHT_TAG = 0x77676874;

function fontResource(resources: Resources, key: string, font: GodotFont): string {
	const names = font.names.map((name) => JSON.stringify(name)).join(", ");
	const system = resources.sub("SystemFont", `SystemFont_${key}`, `font_names = PackedStringArray(${names})\nfont_weight = ${Math.round(font.weight)}`);
	const face = font.face;
	if (!face) return system;
	const source = face.source;
	const file =
		source.kind === "file"
			? resources.ext("FontFile", source.path)
			: resources.once(`font:${encodeBase64(source.bytes)}`, () => resources.sub("FontFile", `FontFile_${resources.count("FontFile") + 1}`, `data = PackedByteArray("${encodeBase64(source.bytes)}")`));
	const body = [`base_font = ${file}`, `fallbacks = [${system}]`];
	if (face.variable) body.push(`variation_opentype = {\n${WGHT_TAG}: ${Math.round(font.weight)}\n}`);
	return resources.sub("FontVariation", `FontVariation_${key}`, body.join("\n"));
}

function textureResource(resources: Resources, texture: GodotTexture): string {
	if (texture.kind === "file") return resources.ext("Texture2D", texture.path);
	if (texture.kind === "svg") {
		return resources.once(`svg:${texture.svg}`, () => resources.sub("DPITexture", `DPITexture_${resources.count("DPITexture") + 1}`, `_source = ${JSON.stringify(texture.svg)}`));
	}
	const data = encodeBase64(portableTexture(texture));
	return resources.once(`raster:${data}`, () => resources.sub("PortableCompressedTexture2D", `PortableCompressedTexture2D_${resources.count("PortableCompressedTexture2D") + 1}`, `_data = PackedByteArray("${data}")`));
}

const RGBA8 = 5;

function portableTexture(texture: Extract<GodotTexture, { kind: "raster" }>): Uint8Array {
	const header = new DataView(new ArrayBuffer(24));
	header.setUint16(0, 0, true);
	header.setUint16(2, texture.format === "webp" ? 3 : 0, true);
	header.setUint32(4, RGBA8, true);
	header.setUint32(8, 1, true);
	header.setUint32(12, texture.width, true);
	header.setUint32(16, texture.height, true);
	header.setUint32(20, texture.bytes.length, true);
	const out = new Uint8Array(24 + texture.bytes.length);
	out.set(new Uint8Array(header.buffer), 0);
	out.set(texture.bytes, 24);
	return out;
}

const STRETCH_MODE: Record<GodotStretch, number> = { stretch: 0, tile: 1, "tile-fit": 2 };
const SIDES = ["left", "top", "right", "bottom"] as const;

function textureBoxBody(box: GodotTextureBox, texture: string): string {
	const body = [`texture = ${texture}`];
	SIDES.forEach((side, at) => body.push(`content_margin_${side} = ${real(box.content[at]!)}`));
	SIDES.forEach((side, at) => body.push(`texture_margin_${side} = ${real(box.margins[at]!)}`));
	SIDES.forEach((side, at) => {
		if (box.expand[at]! !== 0) body.push(`expand_margin_${side} = ${real(box.expand[at]!)}`);
	});
	const [across, down] = box.stretch.map((mode) => STRETCH_MODE[mode]);
	if (across) body.push(`axis_stretch_horizontal = ${across}`);
	if (down) body.push(`axis_stretch_vertical = ${down}`);
	if (!box.drawCenter) body.push("draw_center = false");
	return body.join("\n");
}

function boxType(box: GodotStyleBox): string {
	return { flat: "StyleBoxFlat", line: "StyleBoxLine", empty: "StyleBoxEmpty", texture: "StyleBoxTexture" }[box.kind];
}

function boxBody(box: Exclude<GodotStyleBox, GodotTextureBox>): string {
	const body: string[] = [];
	if (box.kind === "line") {
		body.push(`color = ${color(box.color)}`, `thickness = ${Math.max(1, Math.round(box.thickness))}`, `vertical = ${box.vertical}`);
	} else {
		body.push(...margins(box.marginX, box.marginY));
		if (box.kind === "flat") {
			body.push(`bg_color = ${color(box.bg)}`);
			if (!box.drawCenter) body.push("draw_center = false");
			const widths = typeof box.borderWidth === "number" ? [box.borderWidth, box.borderWidth, box.borderWidth, box.borderWidth] : box.borderWidth;
			const sides = ["left", "top", "right", "bottom"].map((side, at) => [side, Math.round(widths[at]!)] as const).filter(([, width]) => width > 0);
			for (const [side, width] of sides) body.push(`border_width_${side} = ${width}`);
			if (sides.length > 0) body.push(`border_color = ${color(box.borderColor[3] === 0 && box.drawCenter ? box.bg : box.borderColor)}`);
			const radius = Math.round(box.radius);
			if (radius > 0) for (const corner of ["top_left", "top_right", "bottom_right", "bottom_left"]) body.push(`corner_radius_${corner} = ${radius}`);
			if (box.expand > 0) for (const side of ["left", "top", "right", "bottom"]) body.push(`expand_margin_${side} = ${real(box.expand)}`);
			if (box.shadow) {
				body.push(`shadow_color = ${color(box.shadow.color)}`, `shadow_size = ${Math.round(box.shadow.size)}`, `shadow_offset = Vector2(${real(box.shadow.offsetX)}, ${real(box.shadow.offsetY)})`);
			}
		}
	}
	return body.join("\n");
}

function iconImageBody(icon: GodotIcon): string {
	const size = Math.max(2, Math.round(icon.size));
	return `data = {\n"data": PackedByteArray("${encodeBase64(rasterIcon(icon, size))}"),\n"format": "RGBA8",\n"height": ${size},\n"mipmaps": false,\n"width": ${size}\n}`;
}

const SAMPLES = 4;

function rasterIcon(icon: GodotIcon, size: number): Uint8Array {
	const pixels = new Uint8Array(size * size * 4);
	const half = size / 2;
	const radius = Math.min(icon.radius, half);
	const inset = Math.min(icon.borderWidth, half);
	const stroke = Math.max(1.5, size * 0.14);
	const check: ReadonlyArray<readonly [number, number]> = [
		[size * 0.26, size * 0.52],
		[size * 0.43, size * 0.69],
		[size * 0.75, size * 0.33],
	];
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			const sum = [0, 0, 0, 0];
			for (let sy = 0; sy < SAMPLES; sy++) {
				for (let sx = 0; sx < SAMPLES; sx++) {
					const px = x + (sx + 0.5) / SAMPLES;
					const py = y + (sy + 0.5) / SAMPLES;
					const shade = sampleIcon(icon, px, py, half, radius, inset, stroke, check, size);
					if (!shade) continue;
					sum[0]! += shade[0] * shade[3];
					sum[1]! += shade[1] * shade[3];
					sum[2]! += shade[2] * shade[3];
					sum[3]! += shade[3];
				}
			}
			const at = (y * size + x) * 4;
			const alpha = sum[3]! / (SAMPLES * SAMPLES);
			for (let channel = 0; channel < 3; channel++) pixels[at + channel] = alpha > 0 ? Math.round((sum[channel]! / sum[3]!) * 255) : 0;
			pixels[at + 3] = Math.round(alpha * 255);
		}
	}
	return pixels;
}

function sampleIcon(icon: GodotIcon, px: number, py: number, half: number, radius: number, inset: number, stroke: number, check: ReadonlyArray<readonly [number, number]>, size: number): GodotColor | null {
	if (roundedBox(px - half, py - half, half, radius) > 0) return null;
	let shade = roundedBox(px - half, py - half, half - inset, Math.max(0, radius - inset)) <= 0 ? icon.fill : icon.border;
	if (icon.mark === "check" && segmentDistance(px, py, check[0]!, check[1]!) <= stroke / 2) shade = icon.markColor;
	if (icon.mark === "check" && segmentDistance(px, py, check[1]!, check[2]!) <= stroke / 2) shade = icon.markColor;
	if (icon.mark === "dot" && Math.hypot(px - half, py - half) <= size * 0.2) shade = icon.markColor;
	return shade[3] > 0 ? shade : null;
}

function roundedBox(dx: number, dy: number, half: number, radius: number): number {
	const qx = Math.abs(dx) - (half - radius);
	const qy = Math.abs(dy) - (half - radius);
	return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
}

function segmentDistance(px: number, py: number, from: readonly [number, number], to: readonly [number, number]): number {
	const [ax, ay] = from;
	const [bx, by] = to;
	const length = (bx - ax) ** 2 + (by - ay) ** 2;
	const along = length === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / length));
	return Math.hypot(px - (ax + along * (bx - ax)), py - (ay + along * (by - ay)));
}

function margins(x: number, y: number): string[] {
	return [`content_margin_left = ${real(x)}`, `content_margin_top = ${real(y)}`, `content_margin_right = ${real(x)}`, `content_margin_bottom = ${real(y)}`];
}

function real(value: number): string {
	const rounded = Math.round(value * 10000) / 10000;
	return Number.isInteger(rounded) ? `${rounded}.0` : String(rounded);
}

function color(value: GodotColor): string {
	return `Color(${value.map(real).join(", ")})`;
}

function frameDictionary(frame: GodotFrame): string {
	const entries: Record<string, string> = { kind: JSON.stringify(frame.kind) };
	for (const [name, value] of Object.entries(frame.params)) {
		entries[name] =
			typeof value === "number" ? (frame.integers.includes(name) ? String(Math.round(value)) : real(value)) : typeof value === "boolean" ? String(value) : JSON.stringify(value);
	}
	return dictionary(entries, (text) => text);
}

function dictionary<T>(entries: Record<string, T>, write: (value: T) => string): string {
	const pairs = Object.entries(entries).map(([key, value]) => `${JSON.stringify(key)}: ${write(value)}`);
	return pairs.length === 0 ? "{}" : `{\n${pairs.join(",\n")}\n}`;
}
