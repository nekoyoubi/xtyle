// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { resolveFormatProfile, sanitizeFragment } from "@xriptjs/sanitize";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import "../src/elements/hint-bar.js";
import "../src/elements/kbd.js";
import { loadFill } from "../src/elements/fragment-host.js";
import { renderFragmentLight } from "../src/elements/fragment-ssr.js";
import * as hintBarFill from "../src/elements/fragments/hint-bar/source.generated.js";
import * as kbdFill from "../src/elements/fragments/kbd/source.generated.js";
import { resolveHints, type HintBarHint } from "../src/markup/hint-bar.js";

type HintBarElement = HTMLElement & { hints: HintBarHint[]; device: string; interactive: boolean };

const crafting: HintBarHint[] = [
	{ id: "make", label: "Make", glyph: "face-south", keys: "Enter" },
	{ id: "make-all", label: "Make all", glyph: "face-west", keys: "Shift", available: false },
	{ label: "Choose", keys: ["↑", "↓"] },
	{ action: "back", label: "Back", glyph: "face-east", keys: "Esc" },
];

beforeAll(async () => {
	await loadFill(hintBarFill.manifest, hintBarFill.fragmentSources);
	await loadFill(kbdFill.manifest, kbdFill.fragmentSources);
});

afterEach(() => {
	document.body.innerHTML = "";
});

function make(attrs: Record<string, string> = {}, hints: HintBarHint[] | null = crafting): HintBarElement {
	const el = document.createElement("xtyle-hint-bar") as HintBarElement;
	for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
	if (hints) el.setAttribute("hints", JSON.stringify(hints));
	document.body.appendChild(el);
	return el;
}

const scope = (el: HTMLElement): ParentNode => el.shadowRoot ?? el;
const bar = (el: HTMLElement): HTMLElement => scope(el).querySelector<HTMLElement>("[data-hint-bar]")!;
const entries = (el: HTMLElement): HTMLElement[] => Array.from(scope(el).querySelectorAll<HTMLElement>("[data-hint-index]"));
const caps = (entry: HTMLElement): HTMLElement[] => Array.from(entry.querySelectorAll<HTMLElement>("xtyle-kbd"));

describe("<xtyle-hint-bar> renders", () => {
	it("a legend by default: a labeled list of list items, none of them tab stops", () => {
		const el = make();
		expect(bar(el).getAttribute("role")).toBe("list");
		expect(bar(el).getAttribute("aria-label")).toBe("Controls");
		expect(bar(el).className).toBe("xtyle-hint-bar");
		const rows = entries(el);
		expect(rows).toHaveLength(4);
		for (const row of rows) {
			expect(row.tagName).toBe("SPAN");
			expect(row.getAttribute("role")).toBe("listitem");
		}
		expect(scope(el).querySelector("button")).toBeNull();
	});

	it("each label beside its caps, keys on a keyboard, one cap per key", () => {
		const [first, , choose] = entries(make());
		expect(first!.querySelector('[part="label"]')?.textContent).toBe("Make");
		expect(caps(first!).map((cap) => cap.textContent)).toEqual(["Enter"]);
		expect(caps(first!)[0]!.hasAttribute("glyph")).toBe(false);
		expect(caps(choose!).map((cap) => cap.textContent)).toEqual(["↑", "↓"]);
	});

	it("the glyph on a pad device, and swaps when the device changes", () => {
		const el = make({ device: "xbox" });
		const first = caps(entries(el)[0]!);
		expect(first).toHaveLength(1);
		expect(first[0]!.getAttribute("device")).toBe("xbox");
		expect(first[0]!.getAttribute("glyph")).toBe("face-south");
		expect(caps(entries(el)[2]!).map((cap) => cap.textContent)).toEqual(["↑", "↓"]);
		el.device = "keyboard";
		expect(caps(entries(el)[0]!).map((cap) => cap.textContent)).toEqual(["Enter"]);
	});

	it("a hint's own device over the bar's, and a glyph with no keys in the generic art on a keyboard", () => {
		const el = make({}, [
			{ label: "Jump", glyph: "face-south", device: "playstation" },
			{ label: "Map", glyph: "select" },
		]);
		const [jump, map] = entries(el);
		expect(caps(jump!)[0]!.getAttribute("device")).toBe("playstation");
		expect(caps(map!)[0]!.getAttribute("device")).toBe("generic");
		expect(caps(map!)[0]!.getAttribute("glyph")).toBe("select");
	});

	it("caps that take the bar's size and tone", () => {
		const el = make({ size: "lg", tone: "accent" });
		const cap = caps(entries(el)[0]!)[0]!;
		expect(cap.getAttribute("size")).toBe("lg");
		expect(cap.getAttribute("tone")).toBe("accent");
		expect(bar(el).classList.contains("xtyle-hint-bar--lg")).toBe(true);
	});

	it("justify as a class on the strip", () => {
		const el = make({ justify: "between" });
		expect(bar(el).classList.contains("xtyle-hint-bar--justify-between")).toBe(true);
	});

	it("from the property as well as the attribute", () => {
		const el = make({}, null);
		expect(entries(el)).toHaveLength(0);
		el.hints = [{ label: "Pause", keys: "P" }];
		expect(entries(el).map((row) => row.textContent)).toEqual(["PPause"]);
	});
});

describe("an unavailable hint", () => {
	it("stays in place, dimmed, and is announced unavailable", () => {
		const rows = entries(make());
		expect(rows.map((row) => row.querySelector('[part="label"]')?.textContent)).toEqual(["Make", "Make all", "Choose", "Back"]);
		const unavailable = rows[1]!;
		expect(unavailable.classList.contains("xtyle-hint-bar__hint--unavailable")).toBe(true);
		expect(unavailable.getAttribute("part")).toBe("hint disabled");
		expect(unavailable.querySelector('[part="state"]')?.textContent).toBe(", unavailable");
		expect(rows[0]!.getAttribute("part")).toBe("hint");
		expect(rows[0]!.querySelector('[part="state"]')?.textContent).toBe("");
	});

	it("announces in the bar's language", () => {
		const rows = entries(make({ "unavailable-label": "indisponible" }));
		expect(rows[1]!.querySelector('[part="state"]')?.textContent).toBe(", indisponible");
	});

	it("flips without rebuilding the bar, so nothing reflows and focus survives", () => {
		const el = make({ interactive: "" });
		const before = entries(el);
		const next = crafting.map((hint, index) => (index === 1 ? { ...hint, available: true } : index === 0 ? { ...hint, available: false } : hint));
		el.hints = next;
		const after = entries(el);
		expect(after[0]).toBe(before[0]);
		expect(after[1]).toBe(before[1]);
		expect(after[0]!.getAttribute("aria-disabled")).toBe("true");
		expect(after[0]!.getAttribute("part")).toBe("hint disabled");
		expect(after[1]!.getAttribute("aria-disabled")).toBe("false");
		expect(after[1]!.classList.contains("xtyle-hint-bar__hint--unavailable")).toBe(false);
		expect(after[1]!.querySelector('[part="state"]')?.textContent).toBe("");
	});
});

describe("activating a hint", () => {
	it("raises hint with { id, index, label } from an interactive bar", () => {
		const el = make({ interactive: "" });
		expect(bar(el).getAttribute("role")).toBe("group");
		const heard: unknown[] = [];
		el.addEventListener("hint", (event) => heard.push((event as CustomEvent).detail));
		const rows = entries(el);
		expect(rows.every((row) => row.tagName === "BUTTON" && row.getAttribute("type") === "button")).toBe(true);
		rows[0]!.click();
		rows[2]!.click();
		rows[3]!.click();
		expect(heard).toEqual([
			{ id: "make", index: 0, label: "Make" },
			{ id: null, index: 2, label: "Choose" },
			{ id: "back", index: 3, label: "Back" },
		]);
	});

	it("raises nothing for an unavailable entry, which stays focusable", () => {
		const el = make({ interactive: "" });
		let heard = 0;
		el.addEventListener("hint", () => heard++);
		const unavailable = entries(el)[1]!;
		expect(unavailable.getAttribute("aria-disabled")).toBe("true");
		expect(unavailable.hasAttribute("disabled")).toBe(false);
		unavailable.click();
		expect(heard).toBe(0);
	});

	it("raises nothing from a legend", () => {
		const el = make();
		let heard = 0;
		el.addEventListener("hint", () => heard++);
		entries(el)[0]!.click();
		expect(heard).toBe(0);
	});

	it("keeps the index of the given list when a malformed entry is dropped", () => {
		const el = make({ interactive: "" }, [{ nope: true } as unknown as HintBarHint, { label: "Back", id: "back" }]);
		const heard: Array<{ index: number }> = [];
		el.addEventListener("hint", (event) => heard.push((event as CustomEvent).detail));
		expect(entries(el)).toHaveLength(1);
		entries(el)[0]!.click();
		expect(heard[0]?.index).toBe(1);
	});
});

describe("the server render", () => {
	const bindings = {
		hints: resolveHints(crafting, "xbox"),
		size: "md",
		tone: null,
		justify: "end",
		interactive: false,
		label: "Controls",
		unavailableLabel: "unavailable",
	};

	it("matches what the element paints", async () => {
		const html = await renderFragmentLight("hint-bar", bindings);
		const host = document.createElement("div");
		host.innerHTML = html;
		const el = make({ device: "xbox", justify: "end" });
		const normalize = (node: Element) => node.outerHTML.replace(/ data-xtyle-drawn=""/g, "").replace(/\s+/g, " ");
		expect(normalize(host.querySelector("[data-hint-bar]")!)).toBe(normalize(bar(el)));
	});

	it("keeps every cap through the fill sanitizer", async () => {
		const here = dirname(fileURLToPath(import.meta.url));
		const host = JSON.parse(readFileSync(resolve(here, "../src/elements/fragments/component-host.json"), "utf8"));
		const profile = resolveFormatProfile("application/x-xtyle+html", host.formats, host.vocabularies);
		for (const interactive of [false, true]) {
			const html = await renderFragmentLight("hint-bar", { ...bindings, interactive, tone: "accent" });
			const result = sanitizeFragment(html, profile!);
			expect(result.strippedElements, `interactive ${interactive}`).toEqual([]);
			expect(result.strippedAttributes, `interactive ${interactive}`).toEqual([]);
		}
	});
});
