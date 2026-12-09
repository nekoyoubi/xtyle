import { afterEach, describe, expect, it } from "vitest";
import {
	ICON_EXAMPLES,
	composeIcon,
	iconComposition,
	iconExamples,
	iconLayerTransform,
	iconViewBox,
	parseIconName,
	registerIconExampleFills,
	registerIconExamples,
	resetIconExamples,
	PALETTES,
} from "../src/index.js";

describe("the icon library is open", () => {
	afterEach(() => resetIconExamples());

	it("adds a contributed mark after the built-ins and replaces one of the same name in place", () => {
		const first = ICON_EXAMPLES[0]!;
		registerIconExamples([
			{ name: "Lantern--circle-c3--flame-s50-cf", title: "A lantern", palette: "skittles", tags: ["light"] },
			{ ...first, title: "Retitled" },
		]);
		const library = iconExamples();
		expect(library).toHaveLength(ICON_EXAMPLES.length + 1);
		expect(library[0]!.title).toBe("Retitled");
		expect(library.at(-1)!.title).toBe("A lantern");
	});

	it("takes marks a mod declares as data", () => {
		const added = registerIconExampleFills({ fills: { "xtyle.icon-examples": [{ examples: [{ name: "Gem--gem-c4", title: "A gem", palette: "skittles", tags: ["gem"] }] }] } });
		expect(added).toBe(1);
		expect(iconExamples().some((example) => example.name === "Gem--gem-c4")).toBe(true);
	});
});

const PLACEHOLDER = 'stroke-dasharray="3 2"';

describe("ICON_EXAMPLES", () => {
	it("is a library worth opening, every name distinct", () => {
		expect(ICON_EXAMPLES.length).toBeGreaterThanOrEqual(60);
		expect(new Set(ICON_EXAMPLES.map((ex) => ex.name)).size).toBe(ICON_EXAMPLES.length);
	});

	it.each(ICON_EXAMPLES.map((ex) => [ex.name, ex] as const))("%s parses and draws every layer", (_, ex) => {
		const parsed = parseIconName(ex.name);
		expect(parsed).not.toBeNull();
		expect(composeIcon(iconComposition(ex.name))).not.toContain(PLACEHOLDER);
		expect(PALETTES).toContain(ex.palette);
		expect(ex.title.trim()).not.toBe("");
		expect(ex.tags.length).toBeGreaterThan(0);
	});
});

describe("iconLayerTransform", () => {
	it("carries the whole-mark finish and then the layer's own placement", () => {
		const composition = iconComposition("t--circle--poly-pts0,0,100,50,0,100-s50-r90---s80");
		const transform = iconLayerTransform(composition, 1);
		expect(transform.indexOf("scale(0.8)")).toBeLessThan(transform.indexOf("rotate(90"));
		expect(transform).toContain("scale(0.5)");
		expect(iconLayerTransform(composition, 0)).toBe("translate(12 12) scale(0.8) translate(-12 -12)");
	});

	it("answers empty for a layer the composition does not have", () => {
		expect(iconLayerTransform(iconComposition("t--circle"), 4)).toBe("");
	});

	it("reports the padded viewBox an expand finish renders in", () => {
		expect(iconViewBox(iconComposition("t--circle"))).toBe("0 0 24 24");
		expect(iconViewBox(iconComposition("t--circle---e10"))).toBe("-2.4 -2.4 28.8 28.8");
		expect(composeIcon(iconComposition("t--circle---e10"))).toContain('viewBox="-2.4 -2.4 28.8 28.8"');
	});
});
