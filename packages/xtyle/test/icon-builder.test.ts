import { describe, expect, it } from "vitest";
import {
	composeIcon,
	composeIconThemed,
	parseIconName,
	resolveIconMark,
	iconFontImports,
	resolveFontSpec,
	colorSlot,
	ICON_PRIMITIVES,
	ICON_PRIMITIVE_NAMES,
	hasPrimitive,
	resolvePrimitiveName,
	primitiveSince,
	primitiveTags,
	compositionBox,
	measureBody,
	measurePath,
	derive,
	PALETTES,
	type Palette,
} from "../src/index.js";
import { xtyleDefault } from "../src/batteries.js";

const register = derive(xtyleDefault, {
	constraints: { "--bg-0": "#0b0d12", "--fg-0": "#e6e9ef", "--accent": "#6ea8fe" },
});

describe("icon-builder", () => {
	it("seeds heraldic fields, frames, ordinaries, and the functional glyphs as charges", () => {
		expect(hasPrimitive("shape-shield")).toBe(true);
		expect(hasPrimitive("shape-diamond")).toBe(true);
		expect(hasPrimitive("frame-ring")).toBe(true);
		expect(hasPrimitive("bar-row")).toBe(true);
		expect(hasPrimitive("bar-cross")).toBe(true);
		expect(hasPrimitive("symbol-check")).toBe(true);
		expect(hasPrimitive("symbol-star")).toBe(true);
		expect(hasPrimitive("symbol-crescent")).toBe(true);
		expect(hasPrimitive("symbol-bolt")).toBe(true);
		expect(hasPrimitive("symbol-nonexistent")).toBe(false);
		expect(ICON_PRIMITIVE_NAMES.length).toBeGreaterThan(30);
	});

	it("carries a divider and a triangle, reachable by keyword", () => {
		expect(hasPrimitive("divider-rule")).toBe(true);
		expect(hasPrimitive("shape-triangle")).toBe(true);
		expect(parseIconName("x--divider")!.composition.layers[0].primitive).toBe("divider-rule");
		expect(parseIconName("x--triangle-c3")!.composition.layers[0].primitive).toBe("shape-triangle");
		expect(composeIcon(parseIconName("x--divider-r90")!.composition)).toContain("rotate(90 12 12)");
	});

	it("carries plain-language tags and a since version on every primitive, addressable by keyword", () => {
		for (const name of ICON_PRIMITIVE_NAMES) {
			expect(ICON_PRIMITIVES[name].since).toBeTruthy();
			expect((ICON_PRIMITIVES[name].tags ?? []).length).toBeGreaterThan(0);
		}
		expect(resolvePrimitiveName("star")).toBe("symbol-star");
		expect(resolvePrimitiveName("square1")).toBe("shape-square-1");
		expect(primitiveSince("star")).toBe("0.4.0");
		expect(primitiveTags("star")).toContain("favorite");
		expect(primitiveTags("play")).toContain("media");
		expect(primitiveTags("close")).toContain("cancel");
		expect(primitiveSince("symbol-nonexistent")).toBeUndefined();
		expect(primitiveTags("symbol-nonexistent")).toEqual([]);
	});

	it("ships the draw-with primitives: filled curves and open pen-strokes, reachable by keyword", () => {
		for (const [kw, lib] of [["half", "shape-half"], ["quarter", "shape-quarter"], ["wedge", "shape-wedge"], ["oval", "shape-oval"], ["pill", "shape-pill"], ["drop", "shape-drop"], ["pentagon", "shape-pentagon"]] as const) {
			expect(hasPrimitive(lib), lib).toBe(true);
			expect(resolvePrimitiveName(kw), kw).toBe(lib);
			expect(primitiveSince(kw), kw).toBe("0.6.0");
		}
		for (const [kw, lib] of [["line", "stroke-line"], ["arc", "stroke-arc"], ["corner", "stroke-corner"], ["vee", "stroke-vee"]] as const) {
			expect(hasPrimitive(lib), lib).toBe(true);
			expect(resolvePrimitiveName(kw), kw).toBe(lib);
			expect(primitiveSince(kw), kw).toBe("0.6.0");
		}
	});

	it("colors a pen-stroke through the layer fill: the stroke resolves to the fill, the shape stays unfilled", () => {
		const svg = composeIcon(parseIconName("x--line-c3-r45")!.composition, { register, scheme: "accents" });
		expect(svg).toContain("rotate(45 12 12)");
		expect(svg).toMatch(/color="#[0-9a-fA-F]{3,8}"/);
		expect(svg).toContain('stroke="currentColor"');
		expect(svg).toContain('fill="none"');
	});

	it("resolves the five series slots to five distinct colors, so a sequential/sampled scheme no longer collapses", () => {
		const fillsFor = (scheme: "thermal" | "skittles" | "accents") => {
			const layers = [0, 1, 2, 3, 4].map((i) => ({ primitive: "shape-square", fill: `series:${i}` }));
			const svg = composeIconThemed({ layers }, { register, scheme });
			return [...svg.matchAll(/fill="(#[0-9a-fA-F]{6})"/g)].map((m) => m[1]);
		};
		expect(new Set(fillsFor("thermal")).size).toBe(5);
		expect(new Set(fillsFor("skittles")).size).toBe(5);
		expect(new Set(fillsFor("accents")).size).toBe(5);
	});

	it("knocks a glyph out as a solid silhouette, the same as a bare primitive", () => {
		const glyph = composeIcon({ layers: [{ primitive: "shape-shield" }, { primitive: "symbol-stop", knockout: true }] });
		expect(glyph).toContain("<mask");
		expect(glyph).toMatch(/<g [^>]*fill="#000" color="#000"[^>]*>/);
		const bare = composeIcon({ layers: [{ primitive: "shape-shield" }, { primitive: "shape-square", knockout: true }] });
		expect(bare).toMatch(/<g [^>]*fill="#000" color="#000"[^>]*>/);
	});

	it("composes a valid layered svg back to front", () => {
		const svg = composeIcon({
			layers: [{ primitive: "shape-shield" }, { primitive: "symbol-check" }],
		});
		expect(svg.startsWith("<svg")).toBe(true);
		expect(svg).toContain('viewBox="0 0 24 24"');
		expect(svg.indexOf(ICON_PRIMITIVES["shape-shield"].body)).toBeLessThan(
			svg.indexOf(ICON_PRIMITIVES["symbol-check"].body),
		);
	});

	it("is decorative by default and named when labelled", () => {
		expect(composeIcon({ layers: [{ primitive: "shape-circle" }] })).toContain('aria-hidden="true"');
		const named = composeIcon({ layers: [{ primitive: "shape-circle" }], label: "Guild crest" });
		expect(named).toContain('role="img"');
		expect(named).toContain('aria-label="Guild crest"');
		expect(named).toContain("<title>Guild crest</title>");
	});

	it("applies transforms about the grid center", () => {
		const svg = composeIcon({ layers: [{ primitive: "symbol-close", rotate: 45, scale: 0.5, x: 2 }] });
		expect(svg).toContain("translate(2 0)");
		expect(svg).toContain("rotate(45 12 12)");
		expect(svg).toContain("translate(12 12) scale(0.5) translate(-12 -12)");
	});

	it("resolves a literal color and currentColor as-is", () => {
		const svg = composeIcon({ layers: [{ primitive: "shape-circle", fill: "#ff0000" }] });
		expect(svg).toContain('fill="#ff0000"');
		expect(composeIcon({ layers: [{ primitive: "shape-circle" }] })).toContain('fill="currentColor"');
	});

	it("emits a css var for a token with no register, and bakes it with one", () => {
		const live = composeIcon({ layers: [{ primitive: "shape-circle", fill: "--accent" }] });
		expect(live).toContain('fill="var(--accent)"');

		const baked = composeIcon({ layers: [{ primitive: "shape-circle", fill: "--accent" }] }, { register });
		expect(baked).toContain(`fill="${register["--accent"]}"`);
		expect(baked).not.toContain("var(--accent)");
	});

	it("resolves a series slot off the register", () => {
		const svg = composeIcon(
			{ layers: [{ primitive: "shape-circle", fill: "series:0" }, { primitive: "symbol-dot", fill: "series:2" }] },
			{ register, scheme: "accents" },
		);
		expect(svg).not.toContain("series:");
		expect(svg.match(/fill="#[0-9a-fA-F]{3,8}"/g)?.length).toBeGreaterThanOrEqual(2);
	});

	it("renders a visible placeholder for an unknown primitive", () => {
		const svg = composeIcon({ layers: [{ primitive: "no-such-primitive" }] });
		expect(svg).toContain("stroke-dasharray");
	});

	it("escapes a hostile label", () => {
		const svg = composeIcon({ layers: [{ primitive: "shape-circle" }], label: 'a" onload="x' });
		expect(svg).not.toContain('onload="x"');
		expect(svg).toContain("&quot;");
	});

	it("outlines a layer with a stroke and color", () => {
		const svg = composeIcon({ layers: [{ primitive: "shape-square", fill: "--bg-0", outline: { size: 2, color: "--accent" } }] });
		expect(svg).toContain('stroke="var(--accent)"');
		expect(svg).toContain('stroke-width="1.25"');
	});

	it("outlines a knockout as a stroke that resolves inherit to the icon color, not a fill or a shade", () => {
		const bare = composeIcon({ layers: [{ primitive: "shape-shield" }, { primitive: "shape-square", knockout: true, outline: { size: 2, color: "currentColor" } }] });
		expect(bare).toMatch(/<g [^>]*fill="none" stroke="currentColor" stroke-width="1.25"[^>]*>/);
		expect(bare).not.toContain('color="none"');
		const glyph = composeIcon({ layers: [{ primitive: "shape-shield" }, { primitive: "symbol-stop", knockout: true, outline: { size: 1, color: "currentColor" } }] });
		expect(glyph).toContain('width="12" height="12" rx="2" fill="none"');
	});

	it("keeps an outline's semantic thickness constant regardless of the shape's scale", () => {
		// INFO: stroke-width divides by scale so a size-2 rim draws the same 1.25 on-screen (s50 -> 2.5, s200 -> 0.625; both * scale = 1.25)
		const small = composeIcon({ layers: [{ primitive: "shape-square", scale: 0.5, outline: { size: 2, color: "--accent" } }] });
		expect(small).toContain('stroke-width="2.5"');
		const large = composeIcon({ layers: [{ primitive: "shape-square", scale: 2, outline: { size: 2, color: "--accent" } }] });
		expect(large).toContain('stroke-width="0.625"');
		const knock = composeIcon({ layers: [{ primitive: "shape-shield" }, { primitive: "shape-square", knockout: true, scale: 0.5, flipH: true, outline: { size: 2, color: "currentColor" } }] });
		expect(knock).toContain('stroke-width="2.5"');
	});

	it("flips a layer via a negative scale about the center", () => {
		const svg = composeIcon({ layers: [{ primitive: "symbol-bolt", flipH: true }] });
		expect(svg).toContain("scale(-1 1)");
	});

	it("knocks a shape out through a mask and keeps a later layer on top", () => {
		const svg = composeIcon({
			layers: [
				{ primitive: "shape-square", fill: "#123456" },
				{ primitive: "symbol-dot", knockout: true, scale: 0.2 },
				{ primitive: "symbol-star", fill: "#abcdef" },
			],
		});
		expect(svg).toContain("<mask");
		expect(svg).toMatch(/mask="url\(#xk-[a-z0-9]+-0\)"/);
		expect(svg.indexOf("</mask>")).toBeLessThan(svg.indexOf("#abcdef"));
		expect(svg.indexOf('mask="url(#xk')).toBeLessThan(svg.indexOf("#abcdef"));
	});

	it("clips the accumulated art to a shape on an inverted knockout (`-i-ko`)", () => {
		const svg = composeIcon({
			layers: [
				{ primitive: "shape-square", fill: "#123456" },
				{ primitive: "shape-circle", knockout: true, invert: true },
			],
		});
		expect(svg).toContain("<mask");
		expect(svg).toMatch(/mask="url\(#xk-[a-z0-9]+-\d+\)"/);
		expect(svg).toContain('<rect width="24" height="24" fill="#000"/>');
		expect(svg).toContain('fill="#fff"');
	});

	it("paints the complement of a shape on a plain invert (`-i`)", () => {
		const svg = composeIcon({ layers: [{ primitive: "shape-circle", fill: "#123456", invert: true }] });
		expect(svg).toMatch(/mask="url\(#xi-[a-z0-9]+-\d+\)"/);
		expect(svg).toContain('<rect width="24" height="24" fill="#123456"');
	});

	it("rounds a square through indexed variants, not a corner radius on the shape", () => {
		expect(composeIcon({ layers: [{ primitive: "shape-square" }] })).not.toContain("rx=");
		expect(composeIcon({ layers: [{ primitive: "shape-square-1" }] })).toContain('rx="2"');
		expect(composeIcon({ layers: [{ primitive: "shape-square-3" }] })).toContain('rx="6"');
	});

	it("keeps token fills live but bakes series slots in composeIconThemed", () => {
		const svg = composeIconThemed(
			{ layers: [{ primitive: "shape-square", fill: "--bg-0" }, { primitive: "symbol-star", fill: "series:0" }] },
			{ register, scheme: "accents" },
		);
		expect(svg).toContain('fill="var(--bg-0)"');
		expect(svg).not.toContain("series:0");
		expect(svg).toMatch(/fill="#[0-9a-fA-F]{3,8}"/);
	});

	it("wraps a palette nibble as a deferred slot spec the ladder resolves at compose time", () => {
		expect(colorSlot(0)).toBe("slot:0");
		expect(colorSlot(1)).toBe("slot:1");
		expect(colorSlot(11)).toBe("slot:11");
		expect(colorSlot(15)).toBe("slot:15");
		const bake = (slot: number) =>
			composeIconThemed({ layers: [{ primitive: "shape-square", fill: colorSlot(slot) }] }, { register, scheme: "accents" });
		expect(bake(1)).toMatch(/fill="#[0-9a-fA-F]{3,8}"/);
		expect(bake(1)).not.toContain("slot:");
		expect(bake(11)).toContain('fill="var(--bg-0)"');
		expect(bake(15)).toContain('fill="var(--fg-0)"');
	});
});

describe("---pc palette overrides (hex, nibble, token)", () => {
	const pal = (name: string) => parseIconName(name)?.composition.palette ?? {};

	it("reads a literal hex into a per-slot or whole-palette override", () => {
		expect(pal("x--shape-square---pc1-ff0000")).toEqual({ "1": "#ff0000" });
		expect(pal("x--shape-square---pc-abc")).toEqual({ "*": "#abc" });
	});

	it("reads a single nibble as that slot's canonical, theme-reactive color", () => {
		expect(pal("x--shape-square---pc1-3")).toEqual({ "1": "series:2" });
		expect(pal("x--shape-square---pc2-b")).toEqual({ "2": "--bg-0" });
		expect(pal("x--shape-square---pc-a")).toEqual({ "*": "currentColor" });
	});

	it("resolves the `e` empty nibble to the neutral track color, as a layer color or a pc value", () => {
		expect(pal("x--shape-square---pc-e")).toEqual({ "*": "--neutral-bg" });
		const svg = composeIcon(parseIconName("x--shape-square-ce")?.composition ?? { layers: [] }, { register: {} });
		expect(svg).toContain("var(--neutral-bg)");
	});

	it("reads a token name as a live --token, with fg/bg aliases", () => {
		expect(pal("x--shape-square---pc1-accent")).toEqual({ "1": "--accent" });
		expect(pal("x--shape-square---pc3-success")).toEqual({ "3": "--success" });
		expect(pal("x--shape-square---pc-fg")).toEqual({ "*": "--fg-0" });
		expect(pal("x--shape-square---pc-bg")).toEqual({ "*": "--bg-0" });
	});

	it("does not eat an adjacent finish flag: a `--`-separated token override then a drop shadow coexist", () => {
		const c = parseIconName("x--shape-square---pc1-accent--d2p8s3t80")?.composition;
		expect(c?.palette).toEqual({ "1": "--accent" });
		expect(c?.dropShadow).toBeDefined();
	});

	it("reads a hyphenated token name: the `--`-delimited finish lets a value carry a single hyphen", () => {
		expect(pal("x--shape-square---pc-neutral-bg")).toEqual({ "*": "--neutral-bg" });
		expect(pal("x--shape-square---pc3-accent-2")).toEqual({ "3": "--accent-2" });
		const c = parseIconName("x--shape-square---pc-neutral-bg--d2p8s3t80")?.composition;
		expect(c?.palette).toEqual({ "*": "--neutral-bg" });
		expect(c?.dropShadow).toBeDefined();
	});

	it("resolves a per-slot token override to a live custom property at compose time", () => {
		const svg = composeIcon({ layers: [{ primitive: "shape-square", fill: colorSlot(1) }], palette: { "1": "--accent" } });
		expect(svg).toContain("var(--accent)");
	});

	it("resolves a token silhouette on the implicit ink, not only on slots", () => {
		const svg = composeIcon({ layers: [{ primitive: "symbol-star" }], palette: { "*": "--accent" } });
		expect(svg).toContain("var(--accent)");
		expect(svg).not.toMatch(/"--accent"/);
	});

	it("bakes a nibble-derived series slot to a concrete hex under composeIconThemed", () => {
		const svg = composeIconThemed(
			{ layers: [{ primitive: "shape-square", fill: colorSlot(1) }], palette: { "1": "series:0" } },
			{ register, scheme: "accents" },
		);
		expect(svg).toMatch(/fill="#[0-9a-fA-F]{3,8}"/);
		expect(svg).not.toContain("series:0");
	});
});

describe("parseIconName", () => {
	it("returns null for a bare lookup name with no spec", () => {
		expect(parseIconName("search")).toBe(null);
		expect(parseIconName("chevron-right")).toBe(null);
	});

	it("parses label and objects, ignoring the now-empty `---` finish", () => {
		const parsed = parseIconName("dice-3--square-c3--dot-p7-s10--dot-s10--dot-p3-s10---rl");
		expect(parsed).not.toBe(null);
		expect(parsed?.label).toBe("dice-3");
		expect(parsed?.composition.label).toBeUndefined();
		expect(parsed?.composition.layers).toHaveLength(4);
		expect(parsed?.composition.layers[0]).toMatchObject({ primitive: "shape-square", fill: "slot:3" });
		expect(parsed?.composition.layers[2]).toMatchObject({ primitive: "shape-circle", scale: 0.1 });
		expect(parsed?.composition.layers[2].x ?? 0).toBe(0);
	});

	it("reads a `d…` drop shadow from the `---` finish and ignores lock flags there", () => {
		const shadow = parseIconName("crest--shield-c3---d2p8s3t80")?.composition.dropShadow;
		expect(shadow).toBeDefined();
		expect(shadow?.color).toBe("slot:2");
		expect(shadow?.dx).toBeCloseTo(0);
		expect(shadow?.dy).toBeCloseTo(3.3);
		expect(shadow?.blur).toBeCloseTo(2);
		expect(parseIconName("crest--shield-c3---l1*")?.composition.dropShadow).toBeUndefined();
		expect(parseIconName("crest--shield-c3---d2p8s3t80--l1*")?.composition.dropShadow).toBeDefined();
	});

	it("composes a drop shadow into an SVG filter and lets the mark overflow its box", () => {
		const svg = composeIcon(parseIconName("crest--shield-c3---d1p8s3t80")!.composition);
		expect(svg).toContain("<filter");
		expect(svg).toContain("feDropShadow");
		expect(svg).toContain("overflow:visible");
		const plain = composeIcon(parseIconName("crest--shield-c3")!.composition);
		expect(plain).not.toContain("feDropShadow");
		expect(plain).not.toContain("overflow:visible");
	});

	it("bakes a series shadow color in composeIconThemed", () => {
		const composition = parseIconName("crest--shield-c3---d3p8s3t80")!.composition;
		const svg = composeIconThemed(composition, { register, scheme: "accents" });
		expect(svg).toContain("feDropShadow");
		expect(svg).not.toContain("series:0");
	});

	it("expands the canvas with `---e{n}` while keeping the box at 1em", () => {
		expect(parseIconName("mark--square-c1---e12")!.composition.expand).toBe(12);
		const svg = composeIcon(parseIconName("mark--square-c1---e12")!.composition);
		// INFO: pad = 12% of 24 = 2.88, so viewBox becomes -2.88 -2.88 29.76 29.76 (24 + 2*2.88)
		expect(svg).toContain('viewBox="-2.88 -2.88 29.76 29.76"');
		expect(svg).toContain('width="1em" height="1em"');
		expect(composeIcon(parseIconName("mark--square-c1")!.composition)).toContain('viewBox="0 0 24 24"');
	});

	it("clamps `---e{n}` at 100", () => {
		expect(parseIconName("mark--square-c1---e250")!.composition.expand).toBe(100);
	});

	it("rings the whole mark with a `---o{1-3}[c]` outline via feMorphology, before any shadow", () => {
		const composition = parseIconName("mark--square-c1--dot-c2---o2cf")!.composition;
		expect(composition.outline).toEqual({ size: 2, color: "slot:15" });
		const svg = composeIcon(composition);
		expect(svg).toContain("feMorphology");
		expect(svg).toContain('operator="dilate"');
		expect(composition.layers.every((l) => l.outline == null)).toBe(true);
	});

	it("carries `outline` and `expand` through composeIconThemed, baking a series outline color", () => {
		const composition = parseIconName("mark--square-c1---o3c3--e10")!.composition;
		const svg = composeIconThemed(composition, { register, scheme: "accents" });
		expect(svg).toContain("feMorphology");
		expect(svg).toContain('viewBox="-2.4 -2.4 28.8 28.8"');
		expect(svg).not.toContain("series:0");
	});

	it("places p on a phone-keypad grid: 1 top-left, 5 center, 9 bottom-right", () => {
		const bl = parseObjectLayer("dot-p7");
		expect(bl.x).toBeCloseTo(-8);
		expect(bl.y).toBeCloseTo(8);
		const tr = parseObjectLayer("dot-p3");
		expect(tr.x).toBeCloseTo(8);
		expect(tr.y).toBeCloseTo(-8);
		const center = parseObjectLayer("dot-p5");
		expect(center.x ?? 0).toBe(0);
		expect(center.y ?? 0).toBe(0);
	});

	it("reads flags in any order and handles a signed offset", () => {
		const a = parseObjectLayer("square-s80-ko-r45");
		const b = parseObjectLayer("square-r45-ko-s80");
		expect(a).toEqual(b);
		expect(a).toMatchObject({ scale: 0.8, knockout: true, rotate: 45 });
		const offset = parseObjectLayer("dot-p5-x-25");
		expect(offset.x).toBeCloseTo(-6);
	});

	it("reaches a single-token functional glyph as a charge by its bare name", () => {
		expect(parseObjectLayer("check").primitive).toBe("symbol-check");
		expect(parseObjectLayer("search").primitive).toBe("symbol-search");
		expect(parseObjectLayer("warning-s50").primitive).toBe("symbol-warning");
		expect(parseObjectLayer("dot").primitive).toBe("shape-circle");
		const svg = composeIcon(parseIconName("badge--circle-c4--check-s55-c1")!.composition);
		expect(svg).not.toContain("stroke-dasharray");
	});

	it("parses the compound outline token without eating the standalone fill", () => {
		const layer = parseObjectLayer("square-c3-o1c2");
		expect(layer.fill).toBe("slot:3");
		expect(layer.outline).toEqual({ size: 1, color: "slot:2" });
	});

	it("reads flips and opacity", () => {
		const layer = parseObjectLayer("bolt-fh-fv-a50");
		expect(layer).toMatchObject({ flipH: true, flipV: true, opacity: 0.5 });
	});

	it("parses an indexed primitive variant and the invert flag", () => {
		expect(parseObjectLayer("square1").primitive).toBe("shape-square-1");
		expect(parseObjectLayer("square3-c3").primitive).toBe("shape-square-3");
		expect(parseObjectLayer("circle-i-ko")).toMatchObject({ primitive: "shape-circle", invert: true, knockout: true });
		expect(parseObjectLayer("heart-i").invert).toBe(true);
	});

	it("stays robust against malformed and hostile specs (no throw, valid svg, no NaN)", () => {
		const hostile = [
			"x--",
			"--",
			"x---rl",
			"x--square",
			"x--frobnicate-c3",
			"x--dot-p0-s20",
			"x--dot-p10-s20",
			"x--dot-p99",
			"x--square-s0",
			"x--square-s500",
			"x--square-s-50",
			"x--dot-x-50-y-100",
			"x--star-c99",
			"x--square-o5c3",
			"x--square-a200",
			"x--bolt-r720",
			"x--bolt-r-45",
			"x--bolt-fh-fv",
			"x--square-c3--square-s60-ko--square-s30-ko",
			"x--square-s80-ko-o2c3",
		];
		for (const spec of hostile) {
			const parsed = parseIconName(spec);
			expect(parsed, spec).not.toBe(null);
			const svg = composeIcon(parsed!.composition, { register, scheme: "accents" });
			expect(svg.startsWith("<svg"), spec).toBe(true);
			expect(/NaN|undefined|Infinity/.test(svg), spec).toBe(false);
			expect(/fill=""|stroke=""|="var\(undefined\)"/.test(svg), spec).toBe(false);
			expect((svg.match(/<g[\s>]/g) ?? []).length, spec).toBe((svg.match(/<\/g>/g) ?? []).length);
		}
	});

	it("round-trips a parsed spec through the renderer", () => {
		const parsed = parseIconName("badge--circle-c4--star-s55-c1");
		const svg = composeIcon(parsed!.composition);
		expect(svg.startsWith("<svg")).toBe(true);
		expect(svg).toContain('aria-hidden="true"');
	});

	it("typesets a `letter` glyph as centered <text> in the default (sans) font slot", () => {
		const layer = parseObjectLayer("letter-x");
		expect(layer.primitive).toBe("letter");
		expect(layer.glyph).toBe("x");
		expect(layer.font).toBeUndefined();
		const svg = composeIcon({ layers: [layer] });
		expect(svg).toContain("<text");
		expect(svg).toContain('text-anchor="middle"');
		expect(svg).toContain('font-family="var(--font-sans)"');
		expect(svg).toContain(">x</text>");
	});

	it("selects a font slot with `-f{n}` and preserves glyph case", () => {
		const layer = parseObjectLayer("letter-Q-f1");
		expect(layer.glyph).toBe("Q");
		expect(layer.font).toBe(1);
		expect(composeIcon({ layers: [layer] })).toContain('font-family="var(--font-display)"');
	});

	it("overrides a font slot from a `---f` finish: theme alias, literal family, and per-slot", () => {
		const bareSlot = resolveIconMark("--letter-N---f-sigmar")!.composition;
		expect(bareSlot.fonts).toEqual({ 0: "Sigmar" });
		expect(composeIcon(bareSlot)).toContain('font-family="Sigmar"');

		const multiWord = resolveIconMark("--letter-x-f1---f1-noto+sans+symbols")!.composition;
		expect(multiWord.fonts).toEqual({ 1: "Noto Sans Symbols" });
		expect(composeIcon(multiWord)).toContain('font-family="Noto Sans Symbols"');

		const themeToken = resolveIconMark("--letter-Q-f1---f1-display")!.composition;
		expect(themeToken.fonts).toEqual({ 1: "var(--font-display)" });
	});

	it("resolves a `---f` value: `+` to spaces, theme alias to a token, literal to a canonical family", () => {
		expect(resolveFontSpec("sigmar")).toBe("Sigmar");
		expect(resolveFontSpec("noto+sans+symbols")).toBe("Noto Sans Symbols");
		expect(resolveFontSpec("display")).toBe("var(--font-display)");
		expect(resolveFontSpec("IBM+Plex+Mono")).toBe("IBM Plex Mono");
	});

	it("threads a glyph through the fill and outline pipeline like a path primitive", () => {
		const svg = composeIconThemed(resolveIconMark("ex--letter-x-c3-o2")!.composition, { register });
		expect(svg).toContain("<text");
		expect(svg).toMatch(/<g[^>]*stroke="/);
		expect(svg).toContain('aria-hidden="true"');
		expect(svg).not.toContain('role="img"');
	});

	it("reports external font families to load and skips portable theme tokens", () => {
		const reqs = iconFontImports(resolveIconMark("--letter-N---f-sigmar")!.composition);
		expect(reqs).toHaveLength(1);
		expect(reqs[0]!.family).toBe("Sigmar");
		expect(reqs[0]!.googleImport).toContain("family=Sigmar");
		expect(reqs[0]!.googleLink).toContain("<link");
		expect(iconFontImports(resolveIconMark("--letter-Q-f1---f1-display")!.composition)).toEqual([]);
		expect(iconFontImports({ layers: [parseObjectLayer("letter-x")] })).toEqual([]);
	});

	it("registers `letter` in the primitive library for palette discovery", () => {
		expect(hasPrimitive("letter")).toBe(true);
		expect(primitiveSince("letter")).toBe("0.7.0");
	});
});

describe("---ps series palette", () => {
	const seriesFill = (name: string, scheme?: Palette): string =>
		/fill="(#[0-9a-fA-F]{3,8})"/.exec(composeIconThemed(parseIconName(name)!.composition, { register, scheme }))?.[1] ?? "";

	it("parses every shipped palette, so a palette added to PALETTES needs no parser change", () => {
		for (const scheme of PALETTES) {
			expect(parseIconName(`x--square-c1---ps-${scheme}`)?.composition.scheme, scheme).toBe(scheme);
		}
	});

	it("picks up the renamed palettes with no parser edit", () => {
		expect(parseIconName("x--square-c1---ps-severity")?.composition.scheme).toBe("severity");
		expect(parseIconName("x--square-c1---ps-intensity")?.composition.scheme).toBe("intensity");
		expect(seriesFill("x--square-c1---ps-severity", "accents")).toBe(seriesFill("x--square-c1", "severity"));
		expect(seriesFill("x--square-c1---ps-intensity", "accents")).toBe(seriesFill("x--square-c1", "intensity"));
	});

	it("still honors the retired names, resolving them to the renamed palettes", () => {
		expect(parseIconName("x--square-c1---ps-status")?.composition.scheme).toBe("severity");
		expect(parseIconName("x--square-c1---ps-accent")?.composition.scheme).toBe("intensity");
		expect(parseIconName("x--square-c1---ps-status")?.composition.scheme).not.toBe("statuses");
		expect(parseIconName("x--square-c1---ps-accent")?.composition.scheme).not.toBe("accents");
	});

	it("lets the name's scheme beat the host's", () => {
		const host = seriesFill("x--square-c1", "skittles");
		expect(host).not.toBe(seriesFill("x--square-c1", "accents"));
		expect(seriesFill("x--square-c1---ps-skittles", "accents")).toBe(host);
		const svg = composeIcon(parseIconName("x--square-c1---ps-skittles")!.composition, { register, scheme: "accents" });
		expect(svg).toContain(host);
	});

	it("inherits the host's scheme when the name pins none", () => {
		expect(parseIconName("x--square-c1")?.composition.scheme).toBeUndefined();
		expect(seriesFill("x--square-c1", "statuses")).toBe(seriesFill("x--square-c1---ps-statuses", "accents"));
	});

	it("drops an unknown scheme instead of throwing or painting garbage", () => {
		const parsed = parseIconName("x--square-c1---ps-crayons");
		expect(parsed?.composition.scheme).toBeUndefined();
		expect(seriesFill("x--square-c1---ps-crayons", "skittles")).toBe(seriesFill("x--square-c1", "skittles"));
		const svg = composeIcon(parsed!.composition, { register, scheme: "accents" });
		expect(svg.startsWith("<svg")).toBe(true);
		expect(/NaN|undefined/.test(svg)).toBe(false);
	});

	it("coexists with the other finish flags in one `---` tail", () => {
		const c = parseIconName("x--square-c1--letter-A-f1---d2p8s3t80--ps-statuses--pc9-accent--f1-display--l1*")?.composition;
		expect(c?.scheme).toBe("statuses");
		expect(c?.dropShadow).toBeDefined();
		expect(c?.palette).toEqual({ "9": "--accent" });
		expect(c?.fonts).toEqual({ 1: "var(--font-display)" });
		expect(parseIconName("x--square-c1---ps-thermal--d2p8s3t80")?.composition.scheme).toBe("thermal");
	});

	it("seeds the filled draw-with primitives: curves, volumes, polygons, and bursts", () => {
		const added = [
			"wave", "water", "swish", "blob", "lens", "leaf", "cloud", "mountain", "sun", "flame",
			"disc", "cylinder", "drum", "cone", "octagon", "trapezoid", "ramp", "arch", "squircle",
			"egg", "gem", "banner", "tag", "chevron", "arrow", "bubble", "star4", "star6", "star8",
			"sparkle", "burst", "seal",
		];
		for (const keyword of added) {
			const primitive = ICON_PRIMITIVES[resolvePrimitiveName(keyword)];
			expect(primitive, keyword).toBeDefined();
			expect(primitive.tags?.length, keyword).toBeGreaterThan(0);
			expect(parseObjectLayer(`${keyword}-c3`).primitive, keyword).toBe(resolvePrimitiveName(keyword));
		}
		expect(resolvePrimitiveName("drum")).toBe(resolvePrimitiveName("cylinder"));
		expect(resolvePrimitiveName("sparkle")).toBe(resolvePrimitiveName("star4"));
	});

	it("fills every new primitive rather than stroking it, so the batch is art and not line work", () => {
		for (const [name, primitive] of Object.entries(ICON_PRIMITIVES)) {
			if (primitive.since !== "0.10.0") continue;
			expect(primitive.body, name).not.toContain("stroke=");
			expect(primitive.body, name).not.toContain('fill="none"');
		}
	});

	it("layers `sx` / `sy` on top of the uniform `s` rather than competing with it", () => {
		expect(parseObjectLayer("circle-sx160-sy60")).toMatchObject({ scaleX: 1.6, scaleY: 0.6 });
		expect(parseObjectLayer("circle-s50-sx200")).toMatchObject({ scale: 0.5, scaleX: 2 });
		expect(composeIcon(parseIconName("x--circle-sx160-sy60")!.composition)).toContain("scale(1.6 0.6)");
		expect(composeIcon(parseIconName("x--circle-s50-sx200")!.composition)).toContain("scale(1 0.5)");
		expect(composeIcon(parseIconName("x--circle-s50-sx200-sy200")!.composition)).not.toContain("scale(");
		expect(composeIcon(parseIconName("x--circle-s50")!.composition)).toContain("scale(0.5)");
	});

	it("keeps a layer outline's drawn thickness between the axes of a stretched shape", () => {
		const uniform = /stroke-width="([\d.]+)"/.exec(composeIcon(parseIconName("x--circle-s50-o2")!.composition))![1];
		const stretched = /stroke-width="([\d.]+)"/.exec(composeIcon(parseIconName("x--circle-sx50-sy50-o2")!.composition))![1];
		expect(stretched).toBe(uniform);
		const skewed = Number(/stroke-width="([\d.]+)"/.exec(composeIcon(parseIconName("x--circle-sx200-sy50-o2")!.composition))![1]);
		expect(skewed).toBeCloseTo(1.25, 3);
		expect(/stroke-width="([\d.]+)"/.exec(composeIcon(parseIconName("x--circle-s50-sx200-sy200-o2")!.composition))![1]).toBe("1.25");
	});

	it("moves and scales the whole mark from the finish, wrapping the art as one piece", () => {
		const moved = parseIconName("x--square-c1---mx25--my-50")!.composition;
		expect(moved.transform).toEqual({ scaleX: 1, scaleY: 1, dx: 6, dy: -12 });
		expect(composeIcon(moved)).toContain("translate(6 -12)");
		const sized = parseIconName("x--square-c1---s70")!.composition;
		expect(sized.transform).toMatchObject({ scaleX: 0.7, scaleY: 0.7 });
		expect(composeIcon(sized)).toContain("translate(12 12) scale(0.7) translate(-12 -12)");
		const axis = parseIconName("x--square-c1---sx120--sy80")!.composition;
		expect(axis.transform).toMatchObject({ scaleX: 1.2, scaleY: 0.8 });
		const layered = parseIconName("x--square-c1---s50--sx200")!.composition;
		expect(layered.transform).toMatchObject({ scaleX: 1, scaleY: 0.5 });
		expect(parseIconName("x--square-c1")!.composition.transform).toBeUndefined();
	});

	it("re-centers a composite on its own measured box with `---center`", () => {
		const off = parseIconName("x--star-p1-s40")!.composition;
		const box = compositionBox(off)!;
		expect((box.minX + box.maxX) / 2).toBeLessThan(8);
		const centered = parseIconName("x--star-p1-s40---center")!.composition;
		expect(centered.center).toBe(true);
		const shift = markShift(composeIcon(centered));
		expect(shift[0]).toBeCloseTo(12 - (box.minX + box.maxX) / 2, 3);
		expect(shift[1]).toBeCloseTo(12 - (box.minY + box.maxY) / 2, 3);
		expect(composeIcon(parseIconName("x--circle---center")!.composition)).not.toContain("translate(");
	});

	it("measures the ink a composite actually leaves standing, not a union of its layer boxes", () => {
		const near = (spec: string, box: Record<string, number>) => {
			const measured = compositionBox(parseIconName(spec)!.composition)!;
			for (const [key, value] of Object.entries(box)) expect(measured[key as keyof typeof measured], `${spec} ${key}`).toBeCloseTo(value, 0);
		};
		near("x--circle", { minX: 1, minY: 1, maxX: 23, maxY: 23 });
		near("x--disc", { minX: 1, minY: 8, maxX: 23, maxY: 16 });
		near("x--circle--circle-x50-ko", { minX: 1, maxX: 18 });
		near("x--square--square-y50-ko", { minX: 1.5, minY: 1.5, maxX: 22.5, maxY: 13.5 });
		near("x--square--circle-s40-ko", { minX: 1.5, minY: 1.5, maxX: 22.5, maxY: 22.5 });
		near("x--square--circle-s50-i-ko", { minX: 6.5, minY: 6.5, maxX: 17.5, maxY: 17.5 });
		near("x--disc--circle-i", { minX: 0, minY: 0, maxX: 24, maxY: 24 });
		expect(compositionBox({ layers: [] })).toBeNull();
		expect(compositionBox(parseIconName("x--circle--square-s200-ko")!.composition)).toBeNull();
	});

	it("centers on the carved art, so a knockout moves where the mark sits", () => {
		const carved = "x--circle-c1--circle-x50-ko";
		const box = compositionBox(parseIconName(carved)!.composition)!;
		expect(box.maxX).toBeLessThan(23);
		expect(markShift(composeIcon(parseIconName(`${carved}---center`)!.composition))[0]).toBeCloseTo(12 - (box.minX + box.maxX) / 2, 3);
	});

	it("solves curve and arc extremes rather than bounding them by control points", () => {
		expect(measurePath("M0 12 C0 0 24 0 24 12")).toEqual({ minX: 0, minY: 3, maxX: 24, maxY: 12 });
		expect(measurePath("M2 12 A10 10 0 0 1 22 12")).toEqual({ minX: 2, minY: 2, maxX: 22, maxY: 12 });
		expect(measureBody(`<rect x="4" y="6" width="10" height="2"/><circle cx="20" cy="20" r="3"/>`)).toEqual({
			minX: 4,
			minY: 6,
			maxX: 23,
			maxY: 23,
		});
	});

	it("colors a whole mark's slots off the pinned scheme, not just the first", () => {
		const pinned = composeIconThemed(parseIconName("x--square-c1--dot-c5-s50--star-c9-s30---ps-thermal")!.composition, { register, scheme: "accents" });
		const host = composeIconThemed(parseIconName("x--square-c1--dot-c5-s50--star-c9-s30")!.composition, { register, scheme: "thermal" });
		expect([...pinned.matchAll(/fill="(#[0-9a-fA-F]{3,8})"/g)].map((m) => m[1])).toEqual(
			[...host.matchAll(/fill="(#[0-9a-fA-F]{3,8})"/g)].map((m) => m[1]),
		);
	});
});

/** The whole-mark translate a `---center` / `---m` finish emitted, read past the `<defs>` a knockout mask puts first. */
function markShift(svg: string): [number, number] {
	const body = svg.slice(Math.max(0, svg.indexOf("</defs>")));
	const m = /translate\((-?[\d.]+) (-?[\d.]+)\)/.exec(body)!;
	return [Number(m[1]), Number(m[2])];
}

function parseObjectLayer(objectSpec: string) {
	const parsed = parseIconName(`x--${objectSpec}`);
	return parsed!.composition.layers[0];
}
