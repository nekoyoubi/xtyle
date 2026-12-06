// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import "../src/elements/tabs.js";
import { loadFill } from "../src/elements/fragment-host.js";
import { manifest, fragmentSources } from "../src/elements/fragments/tabs/source.generated.js";

type TabsElement = HTMLElement & { items: Array<{ value: string; label: string; disabled?: boolean }> };

beforeAll(async () => {
	await loadFill(manifest, fragmentSources);
});
afterEach(() => {
	document.body.innerHTML = "";
});

function mount(items: Array<{ value: string; label: string }>): TabsElement {
	const el = document.createElement("xtyle-tabs") as TabsElement;
	el.setAttribute("label", "Shop");
	el.setAttribute("tablist", "");
	el.setAttribute("items", JSON.stringify(items));
	document.body.appendChild(el);
	return el;
}

const labels = (el: HTMLElement): string[] =>
	Array.from((el.shadowRoot ?? el).querySelectorAll('[role="tab"]')).map((tab) => tab.textContent?.trim() ?? "");

describe("<xtyle-tabs> items", () => {
	it("repaints a tab whose label alone changed", () => {
		const el = mount([
			{ value: "buy", label: "Buy (4)" },
			{ value: "sell", label: "Sell (1)" },
		]);
		expect(labels(el)).toEqual(["Buy (4)", "Sell (1)"]);
		el.setAttribute(
			"items",
			JSON.stringify([
				{ value: "buy", label: "Buy (4)" },
				{ value: "sell", label: "Sell (2)" },
			]),
		);
		expect(labels(el)).toEqual(["Buy (4)", "Sell (2)"]);
	});

	it("takes the list as a property and writes it to the attribute", () => {
		const el = mount([{ value: "buy", label: "Buy" }]);
		el.items = [
			{ value: "buy", label: "Buy" },
			{ value: "sell", label: "Sell" },
		];
		expect(JSON.parse(el.getAttribute("items") ?? "[]")).toHaveLength(2);
		expect(labels(el)).toEqual(["Buy", "Sell"]);
	});
});
