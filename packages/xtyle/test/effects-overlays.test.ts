import { describe, expect, it } from "vitest";
import { effectsCss, fxStyle, getEffect, registerEffect, unknownSpecs } from "../src/index.js";

const ruleFor = (css: string, selector: string, declarations: string): boolean =>
	css.split("\n").some((rule) => rule.includes(selector) && rule.endsWith(`{${declarations}}`));

describe("glare as a glint", () => {
	it("takes width, repeat, and rest", () => {
		expect(unknownSpecs("glare?width:6%,repeat:infinite,rest:3")).toEqual([]);
		expect(fxStyle("glare?width:6,repeat:infinite,rest:3")).toEqual({
			"--fx-glare-width": "6%",
			"--fx-glare-repeat": "infinite",
			"--fx-glare-rest": "3",
		});
	});

	it("narrows the band around its midpoint and defaults to the old 30% band", () => {
		const glare = getEffect("glare");
		expect(glare?.baseAfter).toContain("transparent calc(50% - var(--fx-glare-width, 15%))");
		expect(glare?.baseAfter).toContain("transparent calc(50% + var(--fx-glare-width, 15%))");
	});

	it("takes a wash amount, defaulting to the old 55%", () => {
		expect(fxStyle("glare?amount:20")).toEqual({ "--fx-glare-amount": "20%" });
		expect(getEffect("glare")?.baseAfter).toContain("color-mix(in oklab, var(--fx-glare-color, var(--fx-color, currentColor)) calc(var(--fx-glare-amount, 55%) * var(--fx-intensity, 1)), transparent)");
	});

	it("repeats by iteration count, once by default", () => {
		expect(getEffect("glare")?.activeAfter).toMatch(/var\(--fx-glare-repeat, 1\)$/);
	});

	it("rests by travelling further off the box, so a zero rest is the old sweep", () => {
		expect(getEffect("glare")?.extra).toContain("translateX(calc(120% + 240% * var(--fx-glare-rest, 0)))");
	});
});

describe("holo", () => {
	it("paints on ::before so it stacks under glare's ::after", () => {
		const holo = getEffect("holo");
		expect(holo?.baseAfter).toBeUndefined();
		expect(holo?.activeBefore).toContain("--fx-ambient-blend:color-dodge");
		const css = effectsCss();
		expect(ruleFor(css, '[data-fx~="holo"]::before', holo?.baseBefore ?? "")).toBe(true);
		expect(ruleFor(css, '[data-fx~="holo"]::before', holo?.activeBefore ?? "")).toBe(true);
	});

	it("draws its foil from the theme's named hues, scaled by intensity", () => {
		const active = getEffect("holo")?.activeBefore ?? "";
		for (const hue of ["red", "yellow", "green", "cyan", "blue", "purple", "pink"]) expect(active).toContain(`var(--${hue})`);
		expect(active).toContain("var(--fx-intensity, 1)");
	});

	it("takes a palette of its own, cycling a short list through every slot and ending on the first", () => {
		expect(unknownSpecs("holo?colors:[accent,info,bg-2]")).toEqual([]);
		const style = fxStyle("holo?colors:[accent,info,bg-2]");
		expect(Object.keys(style)).toHaveLength(7);
		expect(style["--fx-holo-color-1"]).toBe("var(--accent)");
		expect(style["--fx-holo-color-4"]).toBe("var(--accent)");
		expect(style["--fx-holo-color-7"]).toBe("var(--accent)");
		expect((getEffect("holo")?.activeBefore ?? "").split("var(--fx-holo-color-1, var(--red))")).toHaveLength(3);
	});

	it("holds its ::before still under reduced motion", () => {
		const reduced = effectsCss().split("@media (prefers-reduced-motion:reduce)")[1] ?? "";
		expect(reduced).toContain('[data-fx~="holo"]::before');
	});
});

describe("glimmer", () => {
	it("shares the ::before surface with holo, so the two stack", () => {
		const glimmer = getEffect("glimmer");
		const holo = getEffect("holo");
		expect(glimmer?.baseBefore).toBe(holo?.baseBefore);
		expect(glimmer?.baseBefore).toContain("background-image:var(--fx-glimmer-layer");
		expect(glimmer?.baseBefore).toContain("var(--fx-holo-layer, none)");
		expect(glimmer?.baseBefore).toContain("animation:var(--fx-glimmer-animation, none),var(--fx-holo-animation, none)");
	});

	it("takes size, rate, color, amount, and seed", () => {
		expect(unknownSpecs("glimmer?size:4,rate:3,color:yellow,amount:70,seed:40")).toEqual([]);
		expect(fxStyle("glimmer?size:4,rate:3,seed:40")).toEqual({
			"--fx-glimmer-size": "4px",
			"--fx-glimmer-duration": "3s",
			"--fx-glimmer-seed": "40deg",
		});
	});

	it("fades with intensity and holds a first frame under reduced motion", () => {
		expect(getEffect("glimmer")?.activeBefore).toContain("var(--fx-intensity, 1)");
		const reduced = effectsCss().split("@media (prefers-reduced-motion:reduce)")[1] ?? "";
		expect(reduced).toContain('[data-fx~="glimmer"]::before');
	});
});

describe("fade", () => {
	it("follows its condition both ways at full strength, whatever the intensity", () => {
		const fade = getEffect("fade");
		expect(fade?.base).toBe("opacity:0;transition:opacity var(--fx-fade-duration, 1s) linear");
		expect(fade?.active).toBe("opacity:1");
		expect(fade?.scalesWithIntensity).toBe(false);
		expect(fxStyle("fade@open?rate:0.4")).toEqual({ "--fx-fade-duration": "0.4s" });
	});
});

describe("the ::before channel", () => {
	it("is open to a registered effect, not only the built-ins", () => {
		registerEffect({ name: "test-underlay", tags: ["test"], baseBefore: "content:\"\"", activeBefore: "opacity:1" });
		const css = effectsCss();
		expect(ruleFor(css, '[data-fx~="test-underlay"]::before', 'content:""')).toBe(true);
		expect(ruleFor(css, '[data-fx~="test-underlay@hover"]:hover::before', "opacity:1")).toBe(true);
	});
});
