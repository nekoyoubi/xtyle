import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
	boxVertices,
	breakOutline,
	cornerMarks,
	cornerOutline,
	cssPaint,
	drawFrame,
	frameBox,
	frameCornerNames,
	frameCornerStyles,
	frameInsets,
	getFrameCorner,
	registerFrameCorner,
	registerFrameCornerFills,
	unregisterFrameCorners,
	frameParamAttribute,
	frameSvg,
	getFrameKind,
	hatchPath,
	listFrameKinds,
	offsetPolygon,
	registerFrameKind,
	resolveFrameParams,
	SHAPE_PARAMS,
	spanAt,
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
	it("ships slice and shape, built-ins first", () => {
		expect(listFrameKinds().map((kind) => kind.name).slice(0, 2)).toEqual(["slice", "shape"]);
	});

	it("is last-wins on the name, and an owner's registration restores what it displaced", () => {
		registerFrameKind(blank("shape", "M0 0"), { owner: "theme-a" });
		expect(drawFrame("shape", frameBox(10, 10))?.drawing.layers[0]).toMatchObject({ d: "M0 0" });
		registerFrameKind(blank("shape", "M1 1"), { owner: "theme-b" });
		expect(drawFrame("shape", frameBox(10, 10))?.drawing.layers[0]).toMatchObject({ d: "M1 1" });
		expect(unregisterFrameKinds("theme-b")).toEqual(["shape"]);
		expect(drawFrame("shape", frameBox(10, 10))?.drawing.layers[0]).toMatchObject({ d: "M0 0" });
		unregisterFrameKinds("theme-a");
		expect(getFrameKind("shape")?.description).toMatch(/general-purpose frame/);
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
	const kind = getFrameKind("shape")!;

	it("take camelCase, kebab-case and snake_case keys, clamp numbers, and fall back to defaults", () => {
		const { params, issues } = resolveFrameParams(kind.params, { lineStyle: "dashed", "line-width": "3", pattern_alpha: 4, size: -2 });
		expect(params.lineStyle).toBe("dashed");
		expect(params.lineWidth).toBe(3);
		expect(params.patternAlpha).toBe(1);
		expect(params.size).toBe(0);
		expect(params.headingStyle).toBe("inside");
		expect(issues).toEqual([]);
	});

	it("resolve a color token to var() and keep a CSS color, reading a bare word as a token", () => {
		const { params } = resolveFrameParams(kind.params, { line: "#3d7aff", fill: "--bg-1", patternColor: "accent-2" });
		expect(params.line).toBe("#3d7aff");
		expect(params.fill).toBe("var(--bg-1)");
		expect(params.patternColor).toBe("var(--accent-2)");
		expect(params.headingColor).toBe("var(--fg-1)");
		expect(cssPaint("color-mix(in srgb, red 50%, blue)")).toBe("color-mix(in srgb, red 50%, blue)");
		expect(cssPaint("transparent")).toBe("transparent");
	});

	it("take a paint resolver, so a target without the cascade resolves tokens to colors", () => {
		const { params } = resolveFrameParams(kind.params, { line: "accent" }, (value) => (value === "accent" ? "#ff3d9a" : "#000000"));
		expect(params.line).toBe("#ff3d9a");
	});

	it("read a length as pixels, a rem, or a token, drawing a token at its fallback when nothing resolves it", () => {
		const unresolved = resolveFrameParams(kind.params, { padding: "0.5rem", gap: "6px" });
		expect(unresolved.params.size).toBe(8);
		expect(unresolved.params.lineWidth).toBe(1);
		expect(unresolved.params.padding).toBe(8);
		expect(unresolved.params.gap).toBe(6);
		expect(unresolved.css).toMatchObject({ size: "var(--radius-lg, 8px)", lineWidth: "var(--border-thin, 1px)", padding: "0.5rem", gap: "6px" });
		const lengths = (token: string): number | null => ({ "--radius-lg": 12, "--radius-md": 4, "--border-thin": 2 })[token] ?? null;
		const resolved = resolveFrameParams(kind.params, { size: "radius-md" }, cssPaint, lengths);
		expect(resolved.params.size).toBe(4);
		expect(resolved.params.lineWidth).toBe(2);
		expect(resolved.css.size).toBe("var(--radius-md, 8px)");
	});

	it("report a value they could not read and draw the default instead", () => {
		const { params, issues } = resolveFrameParams(kind.params, { lineStyle: "zigzag", padding: "lots of it" });
		expect(params.lineStyle).toBe("solid");
		expect(params.padding).toBe(16);
		expect(issues.map((issue) => issue.param)).toEqual(["lineStyle", "padding"]);
	});

	it("name their attributes in kebab-case", () => {
		expect(frameParamAttribute("headingStyle")).toBe("heading-style");
		expect(frameParamAttribute("patternSpacing")).toBe("pattern-spacing");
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

	it("find where a line crosses a polygon", () => {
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

	it("read corner styles the way border-radius fills its corners", () => {
		expect(frameCornerStyles("round")).toEqual(["round", "round", "round", "round"]);
		expect(frameCornerStyles("cut square")).toEqual(["cut", "square", "cut", "square"]);
		expect(frameCornerStyles("round cut notch")).toEqual(["round", "cut", "notch", "cut"]);
		expect(frameCornerStyles("wobbly")).toEqual(["square", "square", "square", "square"]);
	});

	it("draw each corner its own way, never past halfway along a side", () => {
		const box = (corners: string, size: number) => cornerOutline(boxVertices({ x: 0, y: 0, width: 40, height: 20 }, frameCornerStyles(corners), size));
		expect(box("square", 8)).toEqual([
			[0, 0],
			[40, 0],
			[40, 20],
			[0, 20],
		]);
		expect(box("cut square square square", 6).slice(0, 2)).toEqual([
			[0, 6],
			[6, 0],
		]);
		expect(box("notch square square square", 6).slice(0, 3)).toEqual([
			[0, 6],
			[6, 6],
			[6, 0],
		]);
		expect(box("cut square square square", 50).slice(0, 2)).toEqual([
			[0, 10],
			[10, 0],
		]);
		const round = box("round square square square", 8);
		expect(round[0]).toEqual([0, 8]);
		expect(round[6]!.map((value) => Math.round(value * 1000) / 1000)).toEqual([8, 0]);
	});

	it("mark only the convex corners, so a tab's joints draw no mark", () => {
		const tab = [
			{ at: [0, 0] as const, corner: "square" as const, size: 0 },
			{ at: [20, 0] as const, corner: "square" as const, size: 0 },
			{ at: [20, 10] as const, corner: "square" as const, size: 0 },
			{ at: [60, 10] as const, corner: "square" as const, size: 0 },
			{ at: [60, 40] as const, corner: "square" as const, size: 0 },
			{ at: [0, 40] as const, corner: "square" as const, size: 0 },
		];
		expect(cornerMarks(tab, 4)).toHaveLength(5);
	});

	it("break a closed outline where a heading sits in its line", () => {
		const outline = cornerOutline(boxVertices({ x: 0, y: 0, width: 100, height: 40 }, frameCornerStyles("square"), 0));
		expect(breakOutline(outline, [{ y: 0, from: 10, to: 40 }])).toEqual([
			[
				[40, 0],
				[100, 0],
				[100, 40],
				[0, 40],
				[0, 0],
				[10, 0],
			],
		]);
	});

	it("hatch a polygon at any angle", () => {
		const square = cornerOutline(boxVertices({ x: 0, y: 0, width: 20, height: 20 }, frameCornerStyles("square"), 0));
		expect(hatchPath(square, { every: 5 })).toBe("M0 3 L20 3 M0 8 L20 8 M0 13 L20 13 M0 18 L20 18");
		const down = hatchPath(square, { every: 10, angle: 90 });
		expect(down.match(/M/g)).toHaveLength(2);
		expect(down).not.toMatch(/NaN/);
	});

	it("read CSS-style edges the way a pack writes them", () => {
		expect(frameInsets("8 20")).toEqual([8, 20, 8, 20]);
		expect(frameInsets(30)).toEqual([30, 30, 30, 30]);
		expect(frameInsets([1, 2, 3, 4])).toEqual([1, 2, 3, 4]);
		expect(frameInsets("33%")).toBeNull();
	});
});

describe("the shape kind", () => {
	const strokes = (layers: readonly unknown[]) => (layers as FramePathLayer[]).filter((layer) => layer.stroke);

	it("wears the theme with nothing set: its line inside the box, its corners, line, fill and padding from tokens", () => {
		const drawn = drawFrame("shape", frameBox(100, 60))!;
		const [fill, line] = drawn.drawing.layers as FramePathLayer[];
		expect(fill).toMatchObject({ fill: "var(--bg-0)", opacity: 1 });
		expect(line).toMatchObject({ stroke: "var(--line)", width: 1 });
		expect(line!.d.startsWith("M0.5 8 L")).toBe(true);
		expect(drawn.drawing.padding).toEqual([17, 17, 17, 17]);
		expect(drawn.drawing.bleed).toBe(0);
		expect(drawn.drawing.title).toBeNull();
		expect(drawn.titled).toBe(false);
	});

	it("cuts the corners it names", () => {
		const drawn = drawFrame("shape", frameBox(100, 60), { corners: "cut", size: 8 })!;
		expect((drawn.drawing.layers[0] as FramePathLayer).d).toBe("M0.5 8.5 L8.5 0.5 L91.5 0.5 L99.5 8.5 L99.5 51.5 L91.5 59.5 L8.5 59.5 L0.5 51.5 Z");
	});

	it("draws its lengths at the theme's values when given a resolver", () => {
		const lengths = (token: string): number | null => ({ "--radius-lg": 4, "--border-thin": 2, "--space-4": 10 })[token] ?? null;
		const drawn = drawFrame("shape", frameBox(100, 60), { corners: "cut" }, cssPaint, lengths)!;
		expect((drawn.drawing.layers[0] as FramePathLayer).d.startsWith("M1 5 L5 1")).toBe(true);
		expect(drawn.drawing.padding).toEqual([12, 12, 12, 12]);
	});

	it("sets a legend heading in the line, breaking it as wide as the heading", () => {
		const drawn = drawFrame("shape", frameBox(200, 100, { titleWidth: 60, titleHeight: 20 }), { headingStyle: "legend" })!;
		expect(drawn.titled).toBe(true);
		expect(drawn.drawing.title).toMatchObject({ x: 16, y: 0, width: 76, height: 20, color: "var(--fg-1)", align: "center", padding: 8 });
		const line = strokes(drawn.drawing.layers)[0]!;
		expect(line.d.startsWith("M92 10")).toBe(true);
		expect(line.d).not.toContain("Z");
		expect(drawn.drawing.padding).toEqual([26.5, 17, 17, 17]);
	});

	it("sets the heading's actions in the line across from a legend, breaking it there too", () => {
		const box = frameBox(200, 100, { titleWidth: 60, titleHeight: 20, headActionsWidth: 40, headActionsHeight: 24 });
		const drawn = drawFrame("shape", box, { headingStyle: "legend" })!;
		expect(drawn.drawing.headActions).toEqual({ x: 136, y: 0, width: 40, height: 24 });
		expect(drawn.drawing.title).toMatchObject({ x: 16, y: 2, width: 76 });
		const line = strokes(drawn.drawing.layers)[0]!.d;
		expect(line).toContain("L128 12");
		expect(line).toContain("M184 12");
		const flipped = drawFrame("shape", box, { headingStyle: "legend", headingAlign: "end" })!;
		expect(flipped.drawing.headActions).toMatchObject({ x: 24 });
	});

	it("leaves the heading's actions in the header row when they would collide with it", () => {
		const drawn = drawFrame("shape", frameBox(120, 100, { titleWidth: 60, titleHeight: 20, headActionsWidth: 40, headActionsHeight: 24 }), { headingStyle: "legend" })!;
		expect(drawn.drawing.headActions).toBeNull();
		expect(drawFrame("shape", frameBox(200, 100, { titleWidth: 60, titleHeight: 20 }), { headingStyle: "legend" })!.drawing.headActions).toBeNull();
	});

	it("rests the heading's actions on the edge beside a tab", () => {
		const drawn = drawFrame("shape", frameBox(200, 100, { titleWidth: 60, titleHeight: 20, headActionsWidth: 40, headActionsHeight: 24 }), { headingStyle: "tab" })!;
		expect(drawn.drawing.headActions).toEqual({ x: 144, y: 2, width: 40, height: 24 });
	});

	it("raises a tab to hold the heading, on either edge", () => {
		const top = drawFrame("shape", frameBox(200, 100, { titleWidth: 60, titleHeight: 20 }), { headingStyle: "tab" })!;
		expect(top.drawing.title).toMatchObject({ x: 0, y: 0, width: 76, height: 28 });
		expect(top.drawing.padding).toEqual([45, 17, 17, 17]);
		const bottom = drawFrame("shape", frameBox(200, 100, { titleWidth: 60, titleHeight: 20 }), { headingStyle: "tab", headingEdge: "bottom", headingAlign: "end" })!;
		expect(bottom.drawing.title).toMatchObject({ x: 124, y: 72, width: 76, height: 28 });
		expect(bottom.drawing.padding).toEqual([17, 17, 45, 17]);
	});

	it("leads the content with the heading when it has none to set, or no heading at all", () => {
		const drawn = drawFrame("shape", frameBox(200, 100), { headingStyle: "tab" })!;
		expect(drawn.drawing.title).toBeNull();
		expect(drawn.drawing.padding).toEqual([17, 17, 17, 17]);
	});

	it("draws only the corners, or a dashed, dotted, or double line", () => {
		const corners = drawFrame("shape", frameBox(100, 60), { edge: "corners", fillAlpha: 0 })!;
		expect(corners.drawing.layers.some((layer) => layer.type === "path" && layer.fill)).toBe(false);
		expect(strokes(corners.drawing.layers)[0]!.d.match(/M/g)).toHaveLength(4);
		expect(strokes(drawFrame("shape", frameBox(100, 60), { lineStyle: "dashed" })!.drawing.layers)[0]!.dash).toEqual([3, 2]);
		expect(strokes(drawFrame("shape", frameBox(100, 60), { lineStyle: "dotted" })!.drawing.layers)[0]).toMatchObject({ dash: [0, 2], cap: "round" });
		const double = drawFrame("shape", frameBox(100, 60), { lineStyle: "double" })!;
		expect(strokes(double.drawing.layers)).toHaveLength(2);
		expect(double.drawing.padding).toEqual([19, 19, 19, 19]);
		expect(drawFrame("shape", frameBox(100, 60), { edge: "none" })!.drawing.layers.some((layer) => layer.type === "path" && layer.stroke)).toBe(false);
	});

	it("hatches its fill", () => {
		const grid = drawFrame("shape", frameBox(100, 60), { pattern: "grid", patternColor: "accent" })!;
		expect(strokes(grid.drawing.layers).filter((layer) => layer.stroke === "var(--accent)")).toHaveLength(2);
	});

	it("puts the actions under the content, inside its padding", () => {
		const drawn = drawFrame("shape", frameBox(200, 100, { actionsHeight: 30 }))!;
		expect(drawn.drawing.footer).toEqual({ x: 17, y: 53, width: 166, height: 30 });
		expect(drawn.drawing.padding).toEqual([17, 17, 59, 17]);
	});

	it("holds its shape before it is measured with radii and a clip path that follow the theme", () => {
		const drawn = drawFrame("shape", frameBox(0, 0), { corners: "cut square cut square", size: "radius-md" })!;
		const fallback = drawn.kind.fallback!(drawn.params, drawn.css);
		const s = "var(--radius-md, 8px)";
		expect(fallback).toContain("border-radius: 0 0 0 0");
		expect(fallback).toContain(`clip-path: polygon(0 ${s}, ${s} 0, 100% 0, 100% calc(100% - ${s}), calc(100% - ${s}) 100%, 0 100%)`);
		expect(fallback).toContain("box-shadow: inset 0 0 0 var(--border-thin, 1px) var(--line)");
		const round = drawFrame("shape", frameBox(0, 0))!;
		expect(round.kind.fallback!(round.params, round.css)).toContain("border-radius: var(--radius-lg, 8px) var(--radius-lg, 8px) var(--radius-lg, 8px) var(--radius-lg, 8px)");
	});
});

describe("the slice kind", () => {
	it("turns raw SVG into a data URI and pads with the inset, else the slice", () => {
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
	it("writes the path layers with their paints and dashes as styles", () => {
		const { drawing } = drawFrame("shape", frameBox(200, 120), { lineStyle: "dashed" })!;
		const svg = frameSvg(drawing, 200, 120);
		expect(svg).toMatch(/^<svg class="xtyle-frame__art" aria-hidden="true"/);
		expect(svg).toContain(`viewBox="0 0 200 120"`);
		expect(svg).toContain("stroke:var(--line)");
		expect(svg).toContain("stroke-dasharray:3 2");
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
		expect(drawn.drawing).toEqual({ layers: [{ type: "path", d: "M0 0 H40 V20 H0 Z", stroke: "var(--accent)", width: 3 }], padding: [1, 2, 3, 4], title: null, footer: null, headActions: null, bleed: 2 });
		expect(unloadFrameKinds("test-frame-kinds")).toEqual(["ticket"]);
		expect(getFrameKind("ticket")).toBeUndefined();
	});

	it("holds an untrusted drawing to the shape a frame renders, heading actions included", () => {
		expect(normalizeFrameDrawing({ layers: "nope", padding: [1, -3, "x"], bleed: Number.NaN })).toEqual({ layers: [], padding: [1, 0, 0, 0], title: null, footer: null, headActions: null, bleed: 0 });
		expect(normalizeFrameDrawing({ headActions: { x: 4, y: 2, width: 30, height: -1 } }).headActions).toEqual({ x: 4, y: 2, width: 30, height: 0 });
	});

	it("answers `titled` from a mod export for the parameters", async () => {
		const titledManifest: FrameKindManifest = {
			...manifest,
			name: "test-frame-titled",
			fills: { "xtyle.frame-kinds": [{ name: "badge", draw: "drawTicket", titled: "badgeTitled", params: [{ name: "heading", type: "boolean", default: false }] }] },
		};
		const titledScript = `${script}\nxript.exports.register("badgeTitled", function (params) { return params.heading === true; });`;
		await loadFrameKinds(titledManifest, { "mod.js": titledScript });
		expect(drawFrame("badge", frameBox(40, 20), { heading: true })!.titled).toBe(true);
		expect(drawFrame("badge", frameBox(40, 20), { heading: false })!.titled).toBe(false);
		unloadFrameKinds("test-frame-titled");
	});
});

describe("the theme schema", () => {
	it("lists every shape parameter, with the same choices for each enum", () => {
		const schemaPath = fileURLToPath(new URL("../../../apps/site/public/schema/theme.v1.json", import.meta.url));
		const properties = JSON.parse(readFileSync(schemaPath, "utf8")).$defs.frameParams.properties as Record<string, { enum?: string[] }>;
		const missing = SHAPE_PARAMS.filter((param) => !(param.name in properties)).map((param) => param.name);
		expect(missing).toEqual([]);
		const drifted = SHAPE_PARAMS.filter((param) => param.type === "enum" && JSON.stringify(properties[param.name]!.enum) !== JSON.stringify(param.options)).map((param) => param.name);
		expect(drifted).toEqual([]);
	});
});

describe("corner styles are a registry", () => {
	afterEach(() => {
		unregisterFrameCorners("test-corners");
	});

	it("draws a registered corner from its profile, and clips to it before measuring", () => {
		registerFrameCorner({ name: "bevel", profile: () => [[-1, 0], [-0.5, 0.5], [0, 1]] }, { owner: "test-corners" });
		expect(frameCornerNames()).toContain("bevel");
		const outline = cornerOutline(boxVertices({ x: 0, y: 0, width: 100, height: 40 }, frameCornerStyles("bevel square"), 10));
		expect(outline.slice(0, 3)).toEqual([
			[0, 10],
			[5, 5],
			[10, 0],
		]);
		const drawn = drawFrame("shape", frameBox(0, 0), { corners: "bevel square", size: 10 })!;
		expect(drawn.kind.fallback!(drawn.params, drawn.css)).toContain("clip-path: polygon(0 10px, calc(0.5 * 10px) calc(0.5 * 10px), 10px 0");
	});

	it("reads a word nothing registered as square, and restores a displaced built-in on unregister", () => {
		expect(frameCornerStyles("wobbly")).toEqual(["square", "square", "square", "square"]);
		registerFrameCorner({ name: "cut", profile: () => [[0, 0]] }, { owner: "test-corners" });
		expect(getFrameCorner("cut")!.profile(1)).toEqual([[0, 0]]);
		unregisterFrameCorners("test-corners");
		expect(getFrameCorner("cut")!.profile(1)).toHaveLength(2);
	});

	it("takes corners a mod declares as data", () => {
		expect(registerFrameCornerFills({ name: "test-corners", fills: { "xtyle.frame-corners": [{ name: "step", points: [[-1, 0], [-1, 0.5], [-0.5, 0.5], [-0.5, 1], [0, 1]] }, { name: "Bad Name", points: [] }] } })).toEqual(["step"]);
		expect(getFrameCorner("step")!.profile(4)).toHaveLength(5);
	});
});
