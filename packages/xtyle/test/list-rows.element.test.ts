// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import "../src/elements/list.js";
import "../src/elements/rating.js";
import { loadFill } from "../src/elements/fragment-host.js";
import { manifest, fragmentSources } from "../src/elements/fragments/list/source.generated.js";
import { manifest as ratingManifest, fragmentSources as ratingSources } from "../src/elements/fragments/rating/source.generated.js";

type ListEl = HTMLElement & { items: unknown };

beforeAll(async () => {
	await loadFill(manifest, fragmentSources);
	await loadFill(ratingManifest, ratingSources);
});
afterEach(() => {
	document.body.innerHTML = "";
});

function make(items: unknown[], attrs: Record<string, string> = {}): ListEl {
	const el = document.createElement("xtyle-list") as ListEl;
	el.setAttribute("label", "Upgrades");
	for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
	el.items = items;
	document.body.appendChild(el);
	return el;
}

const row = (el: ListEl, value: string): HTMLElement =>
	(el.shadowRoot as ShadowRoot).querySelector<HTMLElement>(`.xtyle-list__item[data-value="${value}"]`) as HTMLElement;

describe("list rows", () => {
	it("insets an indented row by steps, and leaves a flat row alone", () => {
		const el = make([
			{ value: "a", label: "Forge" },
			{ value: "b", label: "Tempered edge", indent: 1 },
			{ value: "c", label: "Masterwork", indent: 2 },
		]);
		expect(row(el, "a").style.getPropertyValue("--xtyle-list-indent")).toBe("");
		expect(row(el, "b").style.getPropertyValue("--xtyle-list-indent")).toBe("1");
		expect(row(el, "c").style.getPropertyValue("--xtyle-list-indent")).toBe("2");
	});

	it("keeps an unavailable row focusable, announces it, and never selects it", () => {
		const el = make(
			[
				{ value: "a", label: "Iron sword" },
				{ value: "b", label: "Steel sword", unavailable: true },
			],
			{ interaction: "selectable", selection: "single" },
		);
		const heard: string[] = [];
		el.addEventListener("change", () => heard.push("change"));
		el.addEventListener("select", () => heard.push("select"));
		const unavailable = row(el, "b");
		expect(unavailable.getAttribute("aria-disabled")).toBe("true");
		expect(unavailable.dataset.unavailable).toBe("true");
		expect(unavailable.textContent).toContain(", unavailable");
		unavailable.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, cancelable: true }));
		expect(heard).toEqual([]);
		expect(row(el, "b").getAttribute("tabindex")).toBe("0");
		row(el, "b").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, composed: true, cancelable: true }));
		expect(row(el, "a").getAttribute("tabindex")).toBe("0");
	});

	it("passes a lead's palette to its icon", () => {
		const el = make([{ value: "a", label: "Ada", lead: { name: "face--shape-circle-c1", colors: "skittles" } }]);
		const icon = row(el, "a").querySelector("xtyle-icon") as HTMLElement;
		expect(icon.getAttribute("name")).toBe("face--shape-circle-c1");
		expect(icon.getAttribute("colors")).toBe("skittles");
	});

	it("draws a row's units through a read-only rating and reads them with the row", () => {
		const el = make([{ value: "a", label: "Swordsmanship", rating: { value: 2, max: 5, open: 1, icon: "slant" } }]);
		const rating = row(el, "a").querySelector("xtyle-rating") as HTMLElement;
		expect(rating.hasAttribute("readonly")).toBe(true);
		expect(rating.getAttribute("max")).toBe("5");
		expect(rating.getAttribute("open")).toBe("1");
		expect(rating.getAttribute("icon")).toBe("slant");
		expect(row(el, "a").textContent).toContain(", 2 out of 5, 1 available");
	});
});
