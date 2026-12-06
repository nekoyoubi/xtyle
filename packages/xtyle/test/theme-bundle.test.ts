// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../src/elements/index.js";
import { applyTheme, removeTheme } from "../src/dom.js";
import { listSkins, registerSkin, skinStyleSheet, unregisterSkin } from "../src/css/skin.js";
import { fontSourceText, registerFonts, registeredFonts, unregisterFonts } from "../src/theme-fonts.js";
import { getEffect } from "../src/effects.js";

class FakeFontFace {
	status = "unloaded";
	constructor(
		public family: string,
		public source: string,
		public descriptors: Record<string, string>,
	) {}
	async load(): Promise<this> {
		if (this.source.includes("broken")) {
			this.status = "error";
			throw new Error("network");
		}
		this.status = "loaded";
		return this;
	}
}

function skinText(): string {
	const sheet = skinStyleSheet();
	return sheet ? [...sheet.cssRules].map((rule) => rule.cssText).join("\n") : "";
}

let fonts: Set<FakeFontFace>;

beforeEach(() => {
	fonts = new Set();
	vi.stubGlobal("FontFace", FakeFontFace);
	Object.defineProperty(document, "fonts", { configurable: true, value: fonts });
});

afterEach(() => {
	for (const { owner } of listSkins()) unregisterSkin(owner);
	removeTheme();
	removeTheme("other");
	unregisterFonts();
	vi.unstubAllGlobals();
	document.body.replaceChildren();
	document.documentElement.removeAttribute("style");
});

describe("registerSkin", () => {
	it("reaches inside a shadow-rendered component, after its own sheet", async () => {
		registerSkin(".xtyle-markdown__body strong { color: red; }");
		const el = document.createElement("xtyle-markdown");
		el.setAttribute("source", "**lead**");
		document.body.append(el);
		await Promise.resolve();
		const root = el.shadowRoot;
		expect(root).not.toBeNull();
		const adopted = root?.adoptedStyleSheets ?? [];
		expect(adopted.at(-1)).toBe(skinStyleSheet());
		expect(skinText()).toContain("color: red");
	});

	it("lands in the document too, last, so a light-DOM render picks the rule up and outranks the component sheet", () => {
		const other = new CSSStyleSheet();
		document.adoptedStyleSheets = [other];
		registerSkin(".x { color: red; }");
		expect(document.adoptedStyleSheets.at(-1)).toBe(skinStyleSheet());
		document.adoptedStyleSheets = [...document.adoptedStyleSheets, new CSSStyleSheet()];
		registerSkin(".y { color: blue; }", { owner: "b" });
		expect(document.adoptedStyleSheets.at(-1)).toBe(skinStyleSheet());
	});

	it("replaces an owner's CSS on a second registration and takes it out on unregister", () => {
		registerSkin(".a { color: red; }", { owner: "t" });
		registerSkin(".b { color: blue; }", { owner: "t" });
		expect(skinText()).not.toContain(".a");
		expect(skinText()).toContain(".b");
		unregisterSkin("t");
		expect(skinText()).toBe("");
		expect(document.adoptedStyleSheets.includes(skinStyleSheet() as CSSStyleSheet)).toBe(false);
	});

	it("updates a component already on the page, with no re-render", async () => {
		const el = document.createElement("xtyle-markdown");
		document.body.append(el);
		await Promise.resolve();
		registerSkin(".late { color: red; }");
		expect(el.shadowRoot?.adoptedStyleSheets.includes(skinStyleSheet() as CSSStyleSheet)).toBe(true);
		expect(skinText()).toContain(".late");
	});
});

describe("registerFonts", () => {
	it("resolves a relative src against the base and quotes what it writes", () => {
		expect(fontSourceText("fonts/pixel.woff2", "https://example.test/themes/pixel/theme.json")).toBe('url("https://example.test/themes/pixel/fonts/pixel.woff2")');
		expect(fontSourceText([{ local: "Pixel" }, { url: "/p.woff2", format: "woff2" }], "https://example.test/x/")).toBe(
			'local("Pixel"), url("https://example.test/p.woff2") format("woff2")',
		);
		expect(fontSourceText('a"b.woff2', "https://example.test/")).not.toContain('"b');
	});

	it("adds the faces with their metrics, waits for them, and reports one that failed without dropping the rest", async () => {
		const failures = await registerFonts(
			[
				{ family: "Pixel", src: "pixel.woff2", sizeAdjust: "200%", lineGapOverride: "0%" },
				{ family: "Broken", src: "broken.woff2" },
			],
			{ base: "https://example.test/" },
		);
		expect(failures.map((each) => each.family)).toEqual(["Broken"]);
		const kept = [...fonts];
		expect(kept.map((face) => face.family)).toEqual(["Pixel"]);
		expect(kept[0]?.descriptors).toMatchObject({ sizeAdjust: "200%", lineGapOverride: "0%" });
		expect(kept[0]?.status).toBe("loaded");
	});

	it("swaps an owner's faces only once the new ones have settled", async () => {
		await registerFonts([{ family: "Old", src: "old.woff2" }], { owner: "t" });
		const old = registeredFonts("t")[0];
		const pending = registerFonts([{ family: "New", src: "new.woff2" }], { owner: "t" });
		expect(fonts.has(old as unknown as FakeFontFace)).toBe(true);
		await pending;
		expect([...fonts].map((face) => face.family)).toEqual(["New"]);
		unregisterFonts("t");
		expect(fonts.size).toBe(0);
	});
});

describe("applyTheme", () => {
	it("loads the fonts before the tokens land, so nothing draws in a fallback", async () => {
		let tokensAtLoad = "unset";
		class Watching extends FakeFontFace {
			override async load(): Promise<this> {
				tokensAtLoad = document.documentElement.style.getPropertyValue("--font-sans");
				return super.load();
			}
		}
		vi.stubGlobal("FontFace", Watching);
		await applyTheme({ tokens: { "--font-sans": "Pixel" }, fonts: [{ family: "Pixel", src: "p.woff2" }] });
		expect(tokensAtLoad).toBe("");
		expect(document.documentElement.style.getPropertyValue("--font-sans")).toBe("Pixel");
	});

	it("replaces a theme under the same owner whole: tokens it dropped, its skin, its fonts, and its effects", async () => {
		await applyTheme({
			tokens: { "--accent": "red", "--only-a": "1" },
			skin: ".a { color: red; }",
			fonts: [{ family: "A", src: "a.woff2" }],
			effects: [{ name: "glow", active: "outline: 1px solid red" }, { name: "theme-a-only", active: "color: red" }],
		});
		expect(getEffect("glow")?.active).toBe("outline: 1px solid red");
		await applyTheme({ tokens: { "--accent": "blue" } });
		const style = document.documentElement.style;
		expect(style.getPropertyValue("--accent")).toBe("blue");
		expect(style.getPropertyValue("--only-a")).toBe("");
		expect(skinText()).toBe("");
		expect(fonts.size).toBe(0);
		expect(getEffect("theme-a-only")).toBeUndefined();
		expect(getEffect("glow")?.active).not.toBe("outline: 1px solid red");
	});

	it("keeps two owners apart, and removeTheme takes back only its own", async () => {
		await applyTheme({ skin: ".a { color: red; }" });
		await applyTheme({ skin: ".b { color: blue; }" }, { owner: "other" });
		removeTheme();
		expect(skinText()).not.toContain(".a");
		expect(skinText()).toContain(".b");
	});
});
