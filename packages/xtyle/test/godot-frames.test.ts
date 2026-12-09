import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { buildThemeFile, derive, emit, frameSkin, godotTheme, parseThemeFile, serializeThemeFile, type ThemeFrames } from "../src/index.js";
import { xtyleDefault } from "../src/batteries.js";
import { inlineThemeAssets } from "../src/host/inline-assets.js";
import { decodeBase64, encodeBase64, rasterInfo, readThemeAsset } from "../src/theme-assets.js";
import { tintSvg } from "../src/theme-frames.js";
import type { ThemeFontFace } from "../src/theme-fonts.js";

const register = derive(xtyleDefault, { constraints: { "--bg-0": "#0b0a14", "--accent": "#ff3d9a", "--font-sans": "Oxanium, system-ui, sans-serif" } });
const BEVEL = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><path d="M6 0h12l6 6v12l-6 6H6l-6-6V6z"/><path fill="#fff" fill-opacity="0.25" d="M2 11h20v1H2z"/></svg>`;
const FONT_BYTES = new Uint8Array([0, 1, 0, 0, 0, 9, 0, 128, 0, 3, 0, 16]);
const FONT_URI = `data:font/ttf;base64,${encodeBase64(FONT_BYTES)}`;

function png(width: number, height: number): Uint8Array {
	const bytes = new Uint8Array(33);
	bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
	const view = new DataView(bytes.buffer);
	view.setUint32(16, width);
	view.setUint32(20, height);
	return bytes;
}

const frames: ThemeFrames = {
	button: { src: BEVEL, slice: 8, tint: "var(--accent)", inset: [6, 14, 6, 14], fill: true, skins: ["Button/normal", "Button/disabled"], targets: ["button"], states: { hover: "button_hover", pressed: { tint: "accent-active" } } },
	button_hover: { src: BEVEL, slice: 8, tint: "var(--accent-hover)", inset: [6, 14, 6, 14], fill: true, skins: ["Button/hover"], targets: ["button:hover"] },
	button_focus: { src: BEVEL, slice: 8, skins: ["Button/focus"] },
	panel: { src: `data:image/png;base64,${encodeBase64(png(30, 20))}`, slice: [2, 3, 4, 5], repeat: "repeat", outset: 3, fill: true, skins: ["Panel/panel", "PanelContainer/panel"], targets: ["panel", "card"] },
	field: { src: "frames/field.png", slice: 6, skins: ["LineEdit/normal"], targets: ["field"] },
	overlay: { src: "https://example.com/frame.png", slice: 4, skins: ["PopupPanel/panel"] },
	card: { src: BEVEL, slice: 8, fill: true, skins: ["GameCard/panel", "not-a-skin", 7] as unknown as string[] },
	grouped: { kind: "shape", headingStyle: "legend", line: "accent", targets: ["dialog"] },
};

const fonts: ThemeFontFace[] = [
	{ family: "Oxanium", src: FONT_URI, weight: "400" },
	{ family: "Oxanium", src: [{ local: "Oxanium Bold" }, { url: "fonts/Oxanium-Bold.ttf", format: "truetype" }], weight: "700" },
];

function block(tres: string, id: string): string {
	return new RegExp(`id="${id}"\\]\\n([\\s\\S]*?)\\n\\n`).exec(tres)?.[1] ?? "";
}

function resources(tres: string): { exts: string[]; subs: string[]; refs: Array<[string, string]>; steps: number } {
	return {
		exts: [...tres.matchAll(/\[ext_resource type="\w+" path="[^"]+" id="(\w+)"\]/g)].map((match) => match[1]!),
		subs: [...tres.matchAll(/\[sub_resource type="\w+" id="(\w+)"\]/g)].map((match) => match[1]!),
		refs: [...tres.matchAll(/(Sub|Ext)Resource\("(\w+)"\)/g)].map((match) => [match[1]!, match[2]!]),
		steps: Number(/load_steps=(\d+)/.exec(tres)?.[1]),
	};
}

describe("godot fonts and frames", () => {
	const tres = emit(register, "godot", { fonts, frames, resRoot: "res://ui/" });

	it("keeps every resource id unique and every reference resolvable, ext resources first", () => {
		const { exts, subs, refs, steps } = resources(tres);
		expect(new Set([...exts, ...subs]).size).toBe(exts.length + subs.length);
		expect(steps).toBe(exts.length + subs.length + 1);
		for (const [kind, id] of refs) expect(kind === "Ext" ? exts : subs, `${kind}Resource("${id}")`).toContain(id);
		expect(tres.indexOf("[ext_resource")).toBeLessThan(tres.indexOf("[sub_resource"));
		expect(tres).not.toMatch(/NaN|undefined/);
	});

	it("carries the slice, inset and outset over as Godot margins, left-top-right-bottom", () => {
		const panel = block(tres, "StyleBoxTexture_Panel_panel");
		expect(panel).toMatch(/texture = SubResource\("PortableCompressedTexture2D_1"\)/);
		expect([...panel.matchAll(/texture_margin_(\w+) = ([\d.]+)/g)].map(([, side, value]) => `${side}=${value}`)).toEqual(["left=5.0", "top=2.0", "right=3.0", "bottom=4.0"]);
		expect(panel).toContain("expand_margin_left = 3.0");
		expect(panel).toContain("axis_stretch_horizontal = 1");
		expect(panel).toContain("axis_stretch_vertical = 1");
		const button = block(tres, "StyleBoxTexture_Button_normal");
		expect([...button.matchAll(/content_margin_(\w+) = ([\d.]+)/g)].map(([, side, value]) => `${side}=${value}`)).toEqual(["left=14.0", "top=6.0", "right=14.0", "bottom=6.0"]);
		const field = block(tres, "StyleBoxTexture_LineEdit_normal");
		expect(field, "no inset pads by the slice, as a pack's frames expect").toContain("content_margin_left = 6.0");
		expect(field, "fill is off unless a frame says so").toContain("draw_center = false");
	});

	it("routes each frame by its skins, the art inlined as a DPITexture with its tint baked in", () => {
		const normal = /texture = SubResource\("(DPITexture_\d+)"\)/.exec(block(tres, "StyleBoxTexture_Button_normal"))?.[1] ?? "";
		const hover = /texture = SubResource\("(DPITexture_\d+)"\)/.exec(block(tres, "StyleBoxTexture_Button_hover"))?.[1] ?? "";
		expect(block(tres, normal)).toContain(register["--accent"]!);
		expect(normal).not.toBe(hover);
		expect(tres).toContain('Button/styles/disabled = SubResource("StyleBoxTexture_Button_disabled")');
		expect(tres, "a style no frame skins keeps its token box").toContain('Button/styles/pressed = SubResource("StyleBoxFlat_Button_pressed")');
		expect(block(tres, "StyleBoxTexture_Button_focus")).toContain("draw_center = false");
		expect(tres, "a skin naming a type the theme lacks adds it").toContain('GameCard/styles/panel = SubResource("StyleBoxTexture_GameCard_panel")');
		expect(tres).not.toContain("not-a-skin");
		expect(tres, "a procedural frame is no style box").not.toMatch(/grouped.*StyleBoxTexture/);
	});

	it("packs a raster into a PortableCompressedTexture2D whose header names its size", () => {
		const data = /_data = PackedByteArray\("([^"]+)"\)/.exec(block(tres, "PortableCompressedTexture2D_1"))?.[1] ?? "";
		const view = new DataView(decodeBase64(data).buffer);
		expect([view.getUint16(0, true), view.getUint32(4, true), view.getUint32(12, true), view.getUint32(16, true), view.getUint32(20, true)]).toEqual([0, 5, 30, 20, 33]);
	});

	it("references a relative file under the res root and leaves a remote frame flat", () => {
		expect(tres).toContain('[ext_resource type="Texture2D" path="res://ui/frames/field.png" id="1_Texture2D"]');
		expect(tres).toContain('LineEdit/styles/normal = SubResource("StyleBoxTexture_LineEdit_normal")');
		expect(tres).toContain('PopupPanel/styles/panel = SubResource("StyleBoxFlat_PopupPanel_panel")');
	});

	it("draws a theme's face first and falls back to the system stack", () => {
		const sans = block(tres, "FontVariation_sans");
		expect(sans).toMatch(/base_font = SubResource\("FontFile_1"\)/);
		expect(sans).toContain('fallbacks = [SubResource("SystemFont_sans")]');
		expect(block(tres, "FontFile_1")).toBe(`data = PackedByteArray("${encodeBase64(FONT_BYTES)}")`);
		expect(tres).toContain('default_font = SubResource("FontVariation_sans")');
		expect(block(tres, "FontVariation_sansMedium"), "the closest weight wins, and one file is written once").toContain('base_font = SubResource("FontFile_1")');
		expect(tres.match(/type="FontFile" id=/g)).toHaveLength(1);
		const fileOnly = godotTheme(register, { fonts: [fonts[1]!], resRoot: "res://ui" }).fonts.sans?.face;
		expect(fileOnly, "a local() source is skipped for the file after it").toEqual({ family: "Oxanium", source: { kind: "file", path: "res://ui/fonts/Oxanium-Bold.ttf" }, variable: false });
	});

	it("sets a variable face's weight on its wght axis", () => {
		const variable = emit(register, "godot", { fonts: [{ family: "Oxanium", src: FONT_URI, weight: "200 800" }] });
		expect(block(variable, "FontVariation_sansMedium")).toMatch(/variation_opentype = \{\n2003265652: 500\n\}/);
	});

	it("falls back to SystemFonts and StyleBoxFlats when the theme brings no face or frame", () => {
		const plain = emit(register, "godot");
		expect(plain).not.toMatch(/FontFile|FontVariation|StyleBoxTexture|ext_resource/);
		expect(plain).toContain('default_font = SubResource("SystemFont_sans")');
		const unmatched = emit(register, "godot", { fonts: [{ family: "Nowhere", src: FONT_URI }], frames: { overlay: frames.overlay } });
		expect(unmatched).not.toMatch(/FontFile|StyleBoxTexture/);
	});
});

describe("frame skin", () => {
	const css = frameSkin(frames, { tokens: register, base: "https://themes.example/neon/theme.json" });

	it("draws each frame on the components its targets name, over their fill and border", () => {
		const button = /^(\.xtyle-button--solid){3} \{([^}]*)\}/m.exec(css)?.[2] ?? "";
		expect(button).toContain("background: none");
		expect(button).toContain("border-image-slice: 8 fill");
		expect(button).toContain("border-image-width: 8px 8px 8px 8px");
		expect(button).toContain("padding: 6px 14px 6px 14px");
		expect(decodeURIComponent(button)).toContain(register["--accent"]!);
		expect(css).toMatch(/^\.xtyle-button--solid\.xtyle-button--solid\.xtyle-button--solid:hover \{/m);
		expect(css).toMatch(/^\.xtyle-panel\.xtyle-panel\.xtyle-panel \{[^}]*border-image-repeat: repeat/m);
		expect(css).toMatch(/^\.xtyle-card\.xtyle-card\.xtyle-card \{[^}]*box-shadow: none/m);
		expect(css, "a procedural frame writes no CSS").not.toMatch(/^\.xtyle-dialog/m);
	});

	it("draws a frame on any wearer naming it, its states from the frames they name or lay over it", () => {
		expect(css).toMatch(/^:host\(\[frame="button"\]\) \.xtyle-button\.xtyle-button\.xtyle-button \{[^}]*border-image-source/m);
		expect(css).toMatch(/^xtyle-panel\[frame="panel"\] \.xtyle-panel\.xtyle-panel\.xtyle-panel \{/m);
		const hover = /^:host\(\[frame="button"\]\) \.xtyle-button\.xtyle-button\.xtyle-button:hover \{([^}]*)\}/m.exec(css)?.[1] ?? "";
		expect(decodeURIComponent(hover)).toContain(register["--accent-hover"]!);
		const pressed = /^:host\(\[frame="button"\]\) \.xtyle-button\.xtyle-button\.xtyle-button:active \{([^}]*)\}/m.exec(css)?.[1] ?? "";
		expect(decodeURIComponent(pressed)).toContain(register["--accent-active"]!);
		expect(css).not.toMatch(/\[frame="grouped"\]/);
	});

	it("resolves a relative source against the theme's base", () => {
		expect(css).toContain('url("https://themes.example/neon/frames/field.png")');
	});

	it("rides along in the theme file", () => {
		const file = buildThemeFile({ meta: { name: "neon" }, recipe: { algorithm: "xtyle-default" }, register, frames });
		expect(file.frames?.button?.slice).toBe(8);
		expect(parseThemeFile(serializeThemeFile(file))?.frames).toEqual(frames);
		expect(buildThemeFile({ meta: { name: "plain" }, recipe: { algorithm: "xtyle-default" }, register, frames: {} })).not.toHaveProperty("frames");
	});
});

describe("theme assets", () => {
	it("tells inline SVG, inline bytes, files and remote sources apart", () => {
		expect(readThemeAsset(BEVEL).kind).toBe("svg");
		expect(readThemeAsset(`data:image/svg+xml,${encodeURIComponent(BEVEL)}`)).toEqual({ kind: "svg", svg: BEVEL });
		expect(readThemeAsset(FONT_URI)).toEqual({ kind: "bytes", mime: "font/ttf", bytes: FONT_BYTES });
		expect(readThemeAsset("fonts/a.ttf")).toEqual({ kind: "file", path: "fonts/a.ttf" });
		expect(readThemeAsset("https://x.test/a.ttf").kind).toBe("remote");
		expect(rasterInfo(png(7, 9))).toEqual({ format: "png", width: 7, height: 9 });
	});

	it("recolors every painted SVG fill to the tint and leaves opacity alone", () => {
		const tinted = tintSvg(BEVEL, "#123456");
		expect(tinted).toContain('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="#123456" color="#123456">');
		expect(tinted).toContain('fill="#123456" fill-opacity="0.25"');
		expect(tintSvg('<svg><path fill="none" stroke="red"/></svg>', "#000000")).toBe('<svg fill="#000000" color="#000000"><path fill="none" stroke="#000000"/></svg>');
	});
});

describe("inlined theme files", () => {
	const dir = mkdtempSync(join(tmpdir(), "xtyle-frames-"));
	afterAll(() => rmSync(dir, { recursive: true, force: true }));
	mkdirSync(join(dir, "fonts"));
	mkdirSync(join(dir, "frames"));
	writeFileSync(join(dir, "fonts", "Oxanium.ttf"), FONT_BYTES);
	writeFileSync(join(dir, "frames", "bevel.svg"), BEVEL);
	writeFileSync(join(dir, "frames", "panel.png"), png(4, 4));
	const theme = {
		fonts: [{ family: "Oxanium", src: "fonts/Oxanium.ttf" }],
		frames: {
			button: { src: "frames/bevel.svg", slice: 8, skins: ["Button/normal"] },
			panel: { src: "frames/panel.png", slice: 1, skins: ["Panel/panel"], states: { hover: { src: "frames/missing.png" }, focus: "button" } },
		} satisfies ThemeFrames,
	};

	it("reads relative files in beside the theme file, SVG as markup", () => {
		const inlined = inlineThemeAssets(theme, join(dir, "theme.json"));
		expect(inlined.fonts?.[0]?.src).toBe(FONT_URI);
		expect(inlined.frames?.button?.src).toBe(BEVEL);
		expect(inlined.frames?.panel?.src).toMatch(/^data:image\/png;base64,/);
		expect((inlined.frames?.panel?.states?.hover as { src?: string } | undefined)?.src, "a missing file keeps its path").toBe("frames/missing.png");
		expect(inlined.frames?.panel?.states?.focus, "a state naming another frame is kept as a name").toBe("button");
	});

	it("leaves binaries as paths when the target references them, and still reads SVG in for its tint", () => {
		const referenced = inlineThemeAssets(theme, join(dir, "theme.json"), { binaries: false });
		expect(referenced.fonts?.[0]?.src).toBe("fonts/Oxanium.ttf");
		expect(referenced.frames?.button?.src).toBe(BEVEL);
	});

	const here = dirname(fileURLToPath(import.meta.url));
	const cli = resolve(here, "../dist/cli.js");
	it.runIf(existsSync(cli))("derives a theme file to godot with its faces and frames inline, or referenced under --res-root", () => {
		const file = join(dir, "theme.json");
		writeFileSync(file, JSON.stringify({ format: "xtyle-theme", version: 1, meta: { name: "t" }, recipe: { algorithm: "xtyle-default", overrides: { "--font-sans": "Oxanium, sans-serif" } }, tokens: {}, ...theme }));
		const inline = execFileSync("node", [cli, "derive", "--theme", file, "--format", "godot"], { encoding: "utf8" });
		expect(inline).toContain(`data = PackedByteArray("${encodeBase64(FONT_BYTES)}")`);
		expect(inline).toContain('Button/styles/normal = SubResource("StyleBoxTexture_Button_normal")');
		expect(inline).not.toContain("ext_resource");
		const referenced = execFileSync("node", [cli, "derive", "--theme", file, "--format", "godot", "--res-root", "res://theme"], { encoding: "utf8" });
		expect(referenced).toContain('[ext_resource type="FontFile" path="res://theme/fonts/Oxanium.ttf"');
		expect(referenced).toContain('[ext_resource type="Texture2D" path="res://theme/frames/panel.png"');
		const carried = JSON.parse(execFileSync("node", [cli, "derive", "--theme", file, "--format", "theme"], { encoding: "utf8" }));
		expect(carried.frames.button.src).toBe("frames/bevel.svg");
		expect(carried.fonts[0].family).toBe("Oxanium");
	});
});
