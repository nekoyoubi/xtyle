// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../src/elements/list.js";
import { whenAllDrawn } from "../src/elements/fragment-host.js";
import { normalizeItems } from "../src/markup/list.js";

afterEach(() => {
	document.body.innerHTML = "";
});

async function list(items: unknown): Promise<HTMLElement> {
	const el = document.createElement("xtyle-list");
	el.setAttribute("label", "Settings");
	(el as unknown as { items: unknown }).items = items;
	document.body.append(el);
	await whenAllDrawn();
	return el;
}

const root = (el: HTMLElement): ParentNode => el.shadowRoot ?? el;

describe("a list mixing toggle rows with plain rows", () => {
	it("marks itself so every row reserves the check's space", async () => {
		const el = await list([
			{ value: "music", label: "Music", checked: true },
			{ value: "size", label: "Window size", trail: "1920" },
		]);
		expect(root(el).querySelector(".xtyle-list")?.classList.contains("xtyle-list--toggles")).toBe(true);
	});

	it("leaves a list with no toggles alone", async () => {
		const el = await list([{ value: "size", label: "Window size", trail: "1920" }]);
		expect(root(el).querySelector(".xtyle-list")?.classList.contains("xtyle-list--toggles")).toBe(false);
	});
});

describe("a trailing field with its own tone", () => {
	it("inks only that field, over the row's trailTone", async () => {
		const el = await list([{ value: "eat", label: "Eat a ration", trail: [{ text: "+0 vigour", tone: "warn" }, "×1"] }]);
		const trails = [...root(el).querySelectorAll(".xtyle-list__trail")];
		expect(trails.map((node) => node.textContent)).toEqual(["+0 vigour", "×1"]);
		expect(trails[0]?.classList.contains("xtyle-list__trail--warn")).toBe(true);
		expect(trails[1]?.className).toBe("xtyle-list__trail");
	});

	it("lets the row's trailTone cover the fields that name none", async () => {
		const el = await list([{ value: "buy", label: "Buy", trailTone: "danger", trail: ["40 gold", { text: "owned 2", tone: "success" }] }]);
		const trails = [...root(el).querySelectorAll(".xtyle-list__trail")];
		expect(trails[0]?.classList.contains("xtyle-list__trail--danger")).toBe(true);
		expect(trails[1]?.classList.contains("xtyle-list__trail--success")).toBe(true);
	});

	it("drops an empty field and an unknown tone as it normalizes", () => {
		const [item] = normalizeItems([{ value: "a", label: "A", trail: [{ text: "" }, { text: "1", tone: "nope" as never }, ""] }]);
		expect(item?.trail).toEqual(["1"]);
	});
});
