// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import "../src/elements/button.js";
import { loadFill } from "../src/elements/fragment-host.js";
import { manifest, fragmentSources } from "../src/elements/fragments/button/source.generated.js";
import { componentsCss } from "../src/css/index.js";
import { buttonHostCss } from "../src/markup/index.js";

type ButtonElement = HTMLElement & { wrap: boolean };

beforeAll(async () => {
	await loadFill(manifest, fragmentSources);
});
afterEach(() => {
	document.body.innerHTML = "";
});

const inner = (host: HTMLElement): HTMLElement =>
	(host.shadowRoot ?? host).querySelector('[part~="button"]') as HTMLElement;

describe("<xtyle-button wrap>", () => {
	it("marks the control so a long label wraps, and follows the property", () => {
		document.body.innerHTML = "<xtyle-button>A label long enough to need a second line</xtyle-button>";
		const el = document.querySelector("xtyle-button") as ButtonElement;
		expect(inner(el).classList.contains("xtyle-button--wrap")).toBe(false);
		el.wrap = true;
		expect(el.hasAttribute("wrap")).toBe(true);
		expect(inner(el).classList.contains("xtyle-button--wrap")).toBe(true);
		el.wrap = false;
		expect(inner(el).classList.contains("xtyle-button--wrap")).toBe(false);
	});

	it("lets the control and its host shrink to the column", () => {
		expect(componentsCss).toMatch(/\.xtyle-button--wrap\s*\{[^}]*white-space:\s*normal/);
		expect(buttonHostCss).toContain(":host([wrap]) { max-width: 100%; min-width: 0; }");
	});
});
