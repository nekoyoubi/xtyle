// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import "../src/elements/badge.js";
import { loadFill } from "../src/elements/fragment-host.js";
import { manifest, fragmentSources } from "../src/elements/fragments/badge/source.generated.js";

beforeAll(async () => {
	await loadFill(manifest, fragmentSources);
});

afterEach(() => {
	document.body.innerHTML = "";
});

function make(attrs: Record<string, string> = {}): HTMLElement {
	const el = document.createElement("xtyle-badge");
	for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
	el.textContent = "design";
	document.body.appendChild(el);
	return el;
}

const removeButton = (el: HTMLElement): HTMLButtonElement =>
	(el.shadowRoot ?? el).querySelector<HTMLButtonElement>(".xtyle-badge__remove") as HTMLButtonElement;

describe("<xtyle-badge removable>", () => {
	it("fires remove from the host when the dismiss button is pressed", () => {
		const el = make({ removable: "", "remove-label": "Remove tag" });
		const heard: Array<{ target: EventTarget | null; bubbles: boolean }> = [];
		el.addEventListener("remove", (event) => heard.push({ target: event.target, bubbles: event.bubbles }));
		removeButton(el).click();
		expect(heard).toEqual([{ target: el, bubbles: true }]);
	});

	it("fires nothing for a press elsewhere on the badge", () => {
		const el = make({ removable: "" });
		const heard: Event[] = [];
		el.addEventListener("remove", (event) => heard.push(event));
		((el.shadowRoot ?? el).querySelector(".xtyle-badge__label") as HTMLElement).click();
		expect(heard).toHaveLength(0);
	});
});
