// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import "../src/elements/index.js";
import { XtyleElement } from "../src/elements/base.js";
import { loadFill } from "../src/elements/fragment-host.js";
import * as fieldFill from "../src/elements/fragments/field/source.generated.js";
import * as segmentedFill from "../src/elements/fragments/segmented/source.generated.js";
import * as buttonFill from "../src/elements/fragments/button/source.generated.js";
import * as revealFill from "../src/elements/fragments/reveal/source.generated.js";

const here = dirname(fileURLToPath(import.meta.url));
const astroSrc = join(here, "..", "..", "astro", "src");

const DELEGATING = [
	"xtyle-button",
	"xtyle-card-link",
	"xtyle-checkbox",
	"xtyle-color-picker",
	"xtyle-combobox",
	"xtyle-command-palette",
	"xtyle-date-picker",
	"xtyle-field",
	"xtyle-keyboard",
	"xtyle-link",
	"xtyle-menu",
	"xtyle-number-input",
	"xtyle-radio",
	"xtyle-radio-group",
	"xtyle-redact",
	"xtyle-reveal",
	"xtyle-segmented",
	"xtyle-select",
	"xtyle-slider",
	"xtyle-split-button",
	"xtyle-swatch",
	"xtyle-switch",
	"xtyle-tabs",
	"xtyle-textarea",
	"xtyle-theme-card",
	"xtyle-tree",
];

const NOT_DELEGATING = ["xtyle-list", "xtyle-checkbox-group", "xtyle-accordion", "xtyle-alert", "xtyle-card", "xtyle-rating"];

const declared = (tag: string): boolean =>
	(customElements.get(tag) as unknown as typeof XtyleElement | undefined)?.delegatesFocus ?? false;

beforeAll(async () => {
	await Promise.all([
		loadFill(fieldFill.manifest, fieldFill.fragmentSources),
		loadFill(segmentedFill.manifest, segmentedFill.fragmentSources),
		loadFill(buttonFill.manifest, buttonFill.fragmentSources),
		loadFill(revealFill.manifest, revealFill.fragmentSources),
	]);
});

afterEach(() => {
	vi.restoreAllMocks();
	document.body.innerHTML = "";
});

describe("delegatesFocus declaration", () => {
	it("is declared by every element whose host stands in for a focusable control", () => {
		expect(DELEGATING.filter((tag) => !declared(tag))).toEqual([]);
	});

	it("stays off for containers whose host is not one control", () => {
		expect(NOT_DELEGATING.filter((tag) => declared(tag))).toEqual([]);
	});

	it("is what the shadow root is attached with", () => {
		const seen: Array<[string, ShadowRootInit]> = [];
		const attach = HTMLElement.prototype.attachShadow;
		vi.spyOn(HTMLElement.prototype, "attachShadow").mockImplementation(function (this: HTMLElement, init: ShadowRootInit) {
			seen.push([this.localName, init]);
			return attach.call(this, init);
		});
		document.createElement("xtyle-field");
		document.createElement("xtyle-alert");
		expect(seen).toEqual([
			["xtyle-field", { mode: "open", delegatesFocus: true }],
			["xtyle-alert", { mode: "open", delegatesFocus: false }],
		]);
	});

	it("is matched by every server-rendered declarative shadow root", () => {
		const mismatched = readdirSync(astroSrc)
			.filter((file) => file.endsWith(".astro"))
			.flatMap((file) => {
				const source = readFileSync(join(astroSrc, file), "utf8");
				if (!source.includes("shadowrootmode")) return [];
				const tag = source.match(/<(xtyle-[a-z-]+)/)?.[1];
				if (!tag) return [];
				return declared(tag) === source.includes("shadowrootdelegatesfocus") ? [] : [file];
			});
		expect(mismatched).toEqual([]);
	});
});

describe("focus() on a delegating host", () => {
	it("puts focus in a field's input", () => {
		const field = document.createElement("xtyle-field");
		field.setAttribute("label", "Command");
		document.body.append(field);
		field.focus();
		expect(field.shadowRoot!.activeElement).toBe(field.shadowRoot!.querySelector("input"));
	});

	it("lands on a roving group's tab stop, not its first item", () => {
		const group = document.createElement("xtyle-segmented");
		group.setAttribute("label", "View");
		group.setAttribute("options", "Day,Week,Month");
		group.setAttribute("value", "Month");
		document.body.append(group);
		group.focus();
		expect(group.shadowRoot!.activeElement?.getAttribute("data-value")).toBe("Month");
	});

	it("lands on a reveal's lid, never a control in a closed belly", () => {
		const reveal = document.createElement("xtyle-reveal");
		reveal.setAttribute("label", "Row");
		reveal.innerHTML = `<div slot="start"><button>Archive</button></div><span>face</span>`;
		document.body.append(reveal);
		reveal.focus();
		expect(reveal.shadowRoot!.activeElement?.getAttribute("part")).toBe("lid");
	});

	it("still reaches a control kept out of the tab order", () => {
		const button = document.createElement("xtyle-button");
		button.setAttribute("focusable", "false");
		button.textContent = "Resume";
		document.body.append(button);
		const control = button.shadowRoot!.querySelector("button")!;
		expect(control.getAttribute("tabindex")).toBe("-1");
		button.focus();
		expect(button.shadowRoot!.activeElement).toBe(control);
	});
});
