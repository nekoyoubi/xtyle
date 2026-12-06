// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { resolveFormatProfile, sanitizeFragment } from "@xriptjs/sanitize";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import "../src/elements/kbd.js";
import { loadFill } from "../src/elements/fragment-host.js";
import { renderFragmentLight } from "../src/elements/fragment-ssr.js";
import { manifest, fragmentSources } from "../src/elements/fragments/kbd/source.generated.js";
import { KBD_GLYPHS } from "../src/vocab.js";

beforeAll(async () => {
	await loadFill(manifest, fragmentSources);
});
afterEach(() => {
	document.body.innerHTML = "";
});

function make(attrs: Record<string, string>, text = "Esc"): HTMLElement {
	const el = document.createElement("xtyle-kbd");
	for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
	el.textContent = text;
	document.body.appendChild(el);
	return el;
}

const glyphOf = (el: HTMLElement): SVGElement | null => (el.shadowRoot ?? el).querySelector('[part="glyph"]');

describe("<xtyle-kbd device glyph>", () => {
	it("draws the key cap text on a keyboard, glyph or not", () => {
		expect(glyphOf(make({}))).toBeNull();
		expect(glyphOf(make({ glyph: "face-south" }))).toBeNull();
	});

	it("names the button the device calls it", () => {
		expect(glyphOf(make({ device: "xbox", glyph: "face-south" }))?.getAttribute("aria-label")).toBe("A");
		expect(glyphOf(make({ device: "playstation", glyph: "face-south" }))?.getAttribute("aria-label")).toBe("Cross");
		expect(glyphOf(make({ device: "playstation", glyph: "bumper-right" }))?.getAttribute("aria-label")).toBe("R1");
		expect(glyphOf(make({ device: "generic", glyph: "dpad-left" }))?.getAttribute("aria-label")).toBe("D-pad left");
		expect(glyphOf(make({ device: "xbox", glyph: "stick-right-up" }))?.getAttribute("aria-label")).toBe("Right stick up");
	});

	it("swaps art when the device changes", () => {
		const el = make({ device: "xbox", glyph: "face-east" });
		expect(glyphOf(el)?.getAttribute("aria-label")).toBe("B");
		el.setAttribute("device", "playstation");
		expect(glyphOf(el)?.getAttribute("aria-label")).toBe("Circle");
	});

	it("draws every glyph on every pad device, and keeps every one through the fill sanitizer", async () => {
		const here = dirname(fileURLToPath(import.meta.url));
		const host = JSON.parse(readFileSync(resolve(here, "../src/elements/fragments/component-host.json"), "utf8"));
		const profile = resolveFormatProfile("application/x-xtyle+html", host.formats, host.vocabularies);
		for (const device of ["xbox", "playstation", "generic"]) {
			for (const glyph of KBD_GLYPHS) {
				const html = await renderFragmentLight("kbd", { device, glyph, size: "md" });
				expect(html, `${device} ${glyph}`).toContain('part="glyph"');
				const result = sanitizeFragment(html, profile!);
				expect(result.strippedElements, `${device} ${glyph}`).toEqual([]);
				expect(result.strippedAttributes, `${device} ${glyph}`).toEqual([]);
			}
		}
	});
});
