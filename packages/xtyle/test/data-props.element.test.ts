// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import "../src/elements/table.js";
import "../src/elements/steps.js";
import "../src/elements/timeline.js";
import { loadFill } from "../src/elements/fragment-host.js";
import { manifest as stepsManifest, fragmentSources as stepsSources } from "../src/elements/fragments/steps/source.generated.js";
import { manifest as timelineManifest, fragmentSources as timelineSources } from "../src/elements/fragments/timeline/source.generated.js";

beforeAll(async () => {
	await loadFill(stepsManifest, stepsSources);
	await loadFill(timelineManifest, timelineSources);
});
afterEach(() => {
	document.body.innerHTML = "";
});

type DataEl<K extends string, V> = HTMLElement & Record<K, V>;

describe("<xtyle-table> from data", () => {
	function make(): DataEl<"columns" | "rows", unknown[]> {
		const el = document.createElement("xtyle-table") as DataEl<"columns" | "rows", unknown[]>;
		el.setAttribute("aria-label", "Loot");
		el.columns = [{ label: "Item", key: "item", sortable: true }, { label: "Weight", key: "kg", align: "end", sort: "ascending" }];
		el.rows = [{ cells: ["Axe", 7], tone: "warn", value: "axe" }, { item: "<Torch>", kg: 1 }, ["Rope", 2]];
		document.body.appendChild(el);
		return el;
	}

	it("builds an escaped table, with row values, tones, alignment, and sort state", () => {
		const el = make();
		const table = el.querySelector("table[data-generated]") as HTMLTableElement;
		expect(table).not.toBeNull();
		const headers = [...table.querySelectorAll("th")];
		expect(headers.map((th) => th.textContent?.trim())).toEqual(["Item", "Weight"]);
		expect(headers[1]!.getAttribute("aria-sort")).toBe("ascending");
		const rows = [...table.querySelectorAll("tbody tr")];
		expect(rows[0]!.dataset.value).toBe("axe");
		expect(rows[0]!.dataset.tone).toBe("warn");
		expect(rows[1]!.textContent).toContain("<Torch>");
		expect(rows[1]!.querySelector("td")!.innerHTML).toBe("&lt;Torch&gt;");
		expect(rows[2]!.querySelectorAll("td")[1]!.dataset.align).toBe("end");
	});

	it("raises sort from a sortable header, by click or key, asking for the other direction", () => {
		const el = make();
		const heard: unknown[] = [];
		el.addEventListener("sort", (e) => heard.push((e as CustomEvent).detail));
		const [item, weight] = [...el.querySelectorAll<HTMLElement>("th")];
		item!.click();
		weight!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
		expect(heard).toEqual([
			{ column: 0, key: "item", ascending: true },
			{ column: 1, key: "kg", ascending: false },
		]);
	});

	it("lets authored children win over data", () => {
		const el = document.createElement("xtyle-table") as DataEl<"columns" | "rows", unknown[]>;
		el.innerHTML = "<table aria-label='Authored'><tbody><tr><td>Mine</td></tr></tbody></table>";
		el.columns = ["Ignored"];
		el.rows = [["Ignored"]];
		document.body.appendChild(el);
		expect(el.querySelector("table[data-generated]")).toBeNull();
		expect(el.textContent).toContain("Mine");
	});
});

describe("<xtyle-steps> from data", () => {
	it("draws a step per entry", () => {
		const el = document.createElement("xtyle-steps") as DataEl<"steps", unknown[]>;
		el.steps = ["Cart", { label: "Shipping", description: "Two days" }, "Pay"];
		el.setAttribute("current", "1");
		document.body.appendChild(el);
		const text = el.textContent ?? "";
		expect(text).toContain("Cart");
		expect(text).toContain("Two days");
		expect(el.querySelectorAll('[aria-current="step"]').length).toBe(1);
	});
});

describe("<xtyle-timeline> from data", () => {
	it("draws an event per entry and carries a tone onto its item", () => {
		const el = document.createElement("xtyle-timeline") as DataEl<"events", unknown[]>;
		el.events = [{ title: "Found the map", time: "Day 1", tone: "success" }, "Lost the map"];
		document.body.appendChild(el);
		expect(el.textContent).toContain("Found the map");
		expect(el.textContent).toContain("Day 1");
		expect(el.querySelector('.xtyle-timeline__item[data-tone="success"]')).not.toBeNull();
	});
});
