import { afterEach, describe, expect, it } from "vitest";
import {
	cssPaint,
	drawFrame,
	frameBox,
	frameInsets,
	frameParamAttribute,
	frameSvg,
	getFrameKind,
	listFrameKinds,
	offsetPolygon,
	registerFrameKind,
	resolveFrameParams,
	spanAt,
	titledGeometry,
	unregisterFrameKind,
	unregisterFrameKinds,
	type FrameKindDefinition,
	type FrameNinePatchLayer,
	type FramePathLayer,
} from "../src/frames/index.js";
import { loadFrameKinds, normalizeFrameDrawing, unloadFrameKinds, type FrameKindManifest } from "../src/elements/frame-kinds.js";

const blank = (name: string, marker: string): FrameKindDefinition => ({
	name,
	params: [{ name: "line", type: "color", default: "accent" }],
	draw: () => ({ layers: [{ type: "path", d: marker }], padding: [0, 0, 0, 0], bleed: 0 }),
});

afterEach(() => {
	unregisterFrameKinds("theme-a");
	unregisterFrameKinds("theme-b");
	unregisterFrameKind("sparkle");
});

describe("the frame kind registry", () => {
	it("ships slice, titled, plate and brackets, built-ins first", () => {
		expect(listFrameKinds().map((kind) => kind.name).slice(0, 4)).toEqual(["slice", "titled", "plate", "brackets"]);
	});

	it("is last-wins on the name, and an owner's registration restores what it displaced", () => {
		registerFrameKind(blank("titled", "M0 0"), { owner: "theme-a" });
		expect(drawFrame("titled", frameBox(10, 10))?.drawing.layers[0]).toMatchObject({ d: "M0 0" });
		registerFrameKind(blank("titled", "M1 1"), { owner: "theme-b" });
		expect(drawFrame("titled", frameBox(10, 10))?.drawing.layers[0]).toMatchObject({ d: "M1 1" });
		expect(unregisterFrameKinds("theme-b")).toEqual(["titled"]);
		expect(drawFrame("titled", frameBox(10, 10))?.drawing.layers[0]).toMatchObject({ d: "M0 0" });
		unregisterFrameKinds("theme-a");
		expect(getFrameKind("titled")?.description).toMatch(/tab nested in a notch/);
	});

	it("adds a new name, and an unowned unregister drops it outright", () => {
		registerFrameKind(blank("sparkle", "M2 2"));
		expect(listFrameKinds().at(-1)?.name).toBe("sparkle");
		expect(unregisterFrameKind("sparkle")).toBe(true);
		expect(getFrameKind("sparkle")).toBeUndefined();
		expect(drawFrame("sparkle", frameBox(1, 1))).toBeNull();
	});
});

describe("frame parameters", () => {
	const kind = getFrameKind("titled")!;

	it("take camelCase, kebab-case and snake_case keys, clamp numbers, and fall back to defaults", () => {
		const { params, issues } = resolveFrameParams(kind.params, { tabHeight: 30, "line-width": "3", glow_strength: 4, chamfer: -2, tabStyle: "striped" });
		expect(params.tabHeight).toBe(30);
		expect(params.lineWidth).toBe(3);
		expect(params.glowStrength).toBe(1);
		expect(params.chamfer).toBe(0);
		expect(params.tabStyle).toBe("striped");
		expect(params.gap).toBe(6);
		expect(issues).toEqual([]);
	});

	it("resolve a token to var() and keep a CSS color, reading a bare word as a token", () => {
		const { params } = resolveFrameParams(kind.params, { line: "#5efdf7", fill: "--bg-1", tab: "accent-2" });
		expect(params.line).toBe("#5efdf7");
		expect(params.fill).toBe("var(--bg-1)");
		expect(params.tab).toBe("var(--accent-2)");
		expect(params.tabText).toBe("var(--accent-fg)");
		expect(cssPaint("color-mix(in srgb, red 50%, blue)")).toBe("color-mix(in srgb, red 50%, blue)");
		expect(cssPaint("transparent")).toBe("transparent");
	});

	it("take a resolver, so a target without the cascade resolves tokens to colors", () => {
		const { params } = resolveFrameParams(kind.params, { line: "accent" }, (value) => (value === "accent" ? "#ff3d9a" : "#000000"));
		expect(params.line).toBe("#ff3d9a");
	});

	it("report a value they could not read and draw the default instead", () => {
		const { params, issues } = resolveFrameParams(kind.params, { tabStyle: "zigzag", scanlines: "lots" });
		expect(params.tabStyle).toBe("solid");
		expect(params.scanlines).toBe(3);
		expect(issues.map((issue) => issue.param)).toEqual(["scanlines", "tabStyle"]);
	});

	it("name their attributes in kebab-case", () => {
		expect(frameParamAttribute("tabHeight")).toBe("tab-height");
		expect(frameParamAttribute("glowStrength")).toBe("glow-strength");
	});
});

describe("the frame primitives", () => {
	it("offset a polygon inward with mitered corners", () => {
		const inner = offsetPolygon(
			[
				[0, 0],
				[100, 0],
				[100, 50],
				[0, 50],
			],
			4,
		);
		expect(inner.map(([x, y]) => [Math.round(x), Math.round(y)])).toEqual([
			[4, 4],
			[96, 4],
			[96, 46],
			[4, 46],
		]);
	});

	it("find where a scanline crosses a polygon", () => {
		expect(
			spanAt(
				[
					[0, 10],
					[10, 0],
					[90, 0],
					[100, 10],
					[100, 50],
					[0, 50],
				],
				5,
			),
		).toEqual([5, 95]);
	});

	it("read CSS-style edges the way a pack writes them", () => {
		expect(frameInsets("8 20")).toEqual([8, 20, 8, 20]);
		expect(frameInsets(30)).toEqual([30, 30, 30, 30]);
		expect(frameInsets([1, 2, 3, 4])).toEqual([1, 2, 3, 4]);
		expect(frameInsets("33%")).toBeNull();
	});
});

describe("the titled kind draws the shared titled-frame geometry", () => {
	const w = 320;
	const h = 200;

	it("steps the outline up beside the tab and nests the tab against the step", () => {
		const shape = titledGeometry({ width: w, height: h, chamfer: 10, titleWidth: 72, strip: 26, gap: 6, nudge: 8, inset: 4 });
		const x1 = 72 + 6;
		const y1 = h - 26 - 6;
		expect(shape.outline).toEqual([
			[0, 10],
			[10, 0],
			[w - 10, 0],
			[w, 10],
			[w, h - 10],
			[w - 10, h],
			[x1 + (h - y1), h],
			[x1, y1],
			[0, y1],
		]);
		expect(shape.tab).toEqual([
			[0, h - 26],
			[80 - 5, h - 26],
			[80, h - 26 + 5],
			[80, h],
			[5, h],
			[0, h - 5],
		]);
		expect(shape.notch).toEqual([
			[84, y1 + (84 - x1) + 7],
			[84, h + 0.5],
			[x1 + (h + 0.5 - y1) - 7.5, h + 0.5],
		]);
	});

	it("keeps a square bottom-left and no tab without a title", () => {
		const shape = titledGeometry({ width: w, height: h, chamfer: 10, titleWidth: 0, strip: 26, gap: 6, nudge: 8, inset: 4 });
		expect(shape.outline.at(-1)).toEqual([0, h]);
		expect(shape.tab).toEqual([]);
	});

	it("draws the title in the tab, the actions in the footer, and pads the content clear of the step", () => {
		const drawn = drawFrame("titled", frameBox(w, h, { titleWidth: 60, actionsHeight: 30 }), { glowSize: 5, tabStyle: "striped" })!;
		const { drawing } = drawn;
		const title = 60 + 12;
		expect(drawing.title).toMatchObject({ x: 0, y: h - 30, width: title + 8, height: 30, color: "var(--accent-fg)", align: "center" });
		expect(drawing.footer).toEqual({ x: title + 6 + 30 + 12, y: h - 30, width: w - 10 - (title + 6 + 30 + 12), height: 30 });
		expect(drawing.padding).toEqual([12, 12, 30 + 6 + 12, 12]);
		expect(drawing.bleed).toBe(7);
		const paths = drawing.layers as FramePathLayer[];
		expect(paths.filter((layer) => layer.stroke === "var(--line-strong)" && (layer.width ?? 0) > 2)).toHaveLength(5);
		expect(paths.some((layer) => layer.fill === "var(--bg-2)" && layer.opacity === 0.88)).toBe(true);
		expect(paths.some((layer) => layer.stroke === "var(--line)" && layer.width === 1.5)).toBe(true);
		expect(paths.some((layer) => layer.stroke === "var(--accent)" && layer.opacity === 0.5)).toBe(true);
	});
});

describe("the other built-in kinds", () => {
	it("plate cuts the corners it names", () => {
		const drawn = drawFrame("plate", frameBox(100, 60), { corners: "tr bl", chamfer: 8, scanlines: 0, glowSize: 0 })!;
		const outline = (drawn.drawing.layers.find((layer) => layer.type === "path" && layer.fill) as FramePathLayer).d;
		expect(outline).toBe("M0 0 L92 0 L100 8 L100 60 L8 60 L0 52 Z");
		expect(drawn.kind.fallback?.(drawn.params)).toContain("clip-path: polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 8px 100%, 0 calc(100% - 8px))");
	});

	it("brackets draws four arms and no fill by default", () => {
		const drawn = drawFrame("brackets", frameBox(100, 60), { length: 10 })!;
		const line = drawn.drawing.layers.at(-1) as FramePathLayer;
		expect(line.stroke).toBe("var(--accent)");
		expect(line.d.match(/M/g)).toHaveLength(4);
		expect(drawn.drawing.layers.some((layer) => layer.type === "path" && layer.fill)).toBe(false);
	});

	it("slice turns raw SVG into a data URI and pads with the inset, else the slice", () => {
		const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8"/></svg>`;
		const inset = drawFrame("slice", frameBox(100, 60), { src: svg, slice: "30", outset: "14", inset: "8 20", fill: true, repeat: "stretch repeat" })!;
		const layer = inset.drawing.layers[0] as FrameNinePatchLayer;
		expect(layer).toMatchObject({ type: "nine-patch", slice: "30", outset: "14", repeat: "stretch repeat", fill: true, tint: null });
		expect(layer.src.startsWith("data:image/svg+xml,")).toBe(true);
		expect(inset.drawing.padding).toEqual([8, 20, 8, 20]);
		expect(inset.drawing.bleed).toBe(14);
		expect(drawFrame("slice", frameBox(10, 10), { src: "a.png", slice: 6 })!.drawing.padding).toEqual([6, 6, 6, 6]);
		expect((drawFrame("slice", frameBox(10, 10), { src: "a.png", tint: "accent" })!.drawing.layers[0] as FrameNinePatchLayer).tint).toBe("var(--accent)");
	});
});

describe("frameSvg", () => {
	it("writes the path layers with their paints as styles, offset by the bleed", () => {
		const { drawing } = drawFrame("titled", frameBox(200, 120, { titleWidth: 40 }), { glowSize: 4 })!;
		const svg = frameSvg(drawing, 200, 120);
		expect(svg).toMatch(/^<svg class="xtyle-frame__art" aria-hidden="true"/);
		expect(svg).toContain(`viewBox="-6 -6 212 132"`);
		expect(svg).toContain("stroke:var(--line-strong)");
		expect(svg).not.toMatch(/NaN|undefined/);
		expect(frameSvg(drawing, 0, 0)).toBe("");
	});
});

describe("a mod adds a frame kind", () => {
	const manifest: FrameKindManifest = {
		$schema: "https://xript.dev/schema/mod-manifest/v0.11.json",
		xript: "0.11",
		name: "test-frame-kinds",
		version: "0.0.1",
		title: "Test frame kinds",
		capabilities: ["xtyle.frame-kinds"],
		entry: { script: "mod.js", format: "script" },
		fills: {
			"xtyle.frame-kinds": [
				{
					name: "ticket",
					draw: "drawTicket",
					description: "A ticket stub.",
					params: [
						{ name: "line", type: "color", default: "accent" },
						{ name: "notch", type: "number", default: 6, min: 0 },
					],
				},
			],
		},
	};
	const script = `xript.exports.register("drawTicket", function (box, params) {
		return { layers: [{ type: "path", d: "M0 0 H" + box.width + " V" + box.height + " H0 Z", stroke: params.line, width: params.notch }, { type: "bogus" }], padding: [1, 2, 3, 4], bleed: 2 };
	});`;

	it("registers a kind whose drawing runs in the sandbox, owned by the mod", async () => {
		expect(await loadFrameKinds(manifest, { "mod.js": script })).toEqual(["ticket"]);
		const drawn = drawFrame("ticket", frameBox(40, 20), { notch: 3 })!;
		expect(drawn.drawing).toEqual({ layers: [{ type: "path", d: "M0 0 H40 V20 H0 Z", stroke: "var(--accent)", width: 3 }], padding: [1, 2, 3, 4], title: null, footer: null, bleed: 2 });
		expect(unloadFrameKinds("test-frame-kinds")).toEqual(["ticket"]);
		expect(getFrameKind("ticket")).toBeUndefined();
	});

	it("holds an untrusted drawing to the shape a frame renders", () => {
		expect(normalizeFrameDrawing({ layers: "nope", padding: [1, -3, "x"], bleed: Number.NaN })).toEqual({ layers: [], padding: [1, 0, 0, 0], title: null, footer: null, bleed: 0 });
	});
});
