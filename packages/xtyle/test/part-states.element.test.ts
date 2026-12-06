// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../src/elements/index.js";
import { whenAllDrawn } from "../src/elements/fragment-host.js";

afterEach(() => {
	document.body.innerHTML = "";
});

async function mount(markup: string): Promise<HTMLElement> {
	document.body.innerHTML = markup;
	await whenAllDrawn();
	return document.body.firstElementChild as HTMLElement;
}

const parts = (host: HTMLElement, name: string): string[] =>
	[...(host.shadowRoot ?? host).querySelectorAll("[part]")]
		.map((node) => node.getAttribute("part") ?? "")
		.filter((list) => list.split(" ")[0] === name);

describe("a stateful part says its state in its part list", () => {
	it("marks the checked and unchecked rows of a toggle list apart", async () => {
		const list = await mount(`<xtyle-list label="Settings"></xtyle-list>`);
		(list as unknown as { items: unknown }).items = [
			{ value: "music", label: "Music", checked: true },
			{ value: "sfx", label: "Sound effects", checked: false },
		];
		await whenAllDrawn();
		expect(parts(list, "check")).toEqual(["check checked", "check"]);
		expect(parts(list, "item")).toEqual(["item checked", "item"]);
	});

	it("follows the chosen segment as the selection moves", async () => {
		const segmented = await mount(`<xtyle-segmented label="Difficulty" options="Easy:easy,Normal:normal" value="easy"></xtyle-segmented>`);
		expect(parts(segmented, "option")).toEqual(["option checked", "option"]);
		segmented.setAttribute("value", "normal");
		await whenAllDrawn();
		expect(parts(segmented, "option")).toEqual(["option", "option checked"]);
	});

	it("marks the selected tab and its panel", async () => {
		const tabs = await mount(`<xtyle-tabs label="Pages" items='[{"label":"One","value":"a"},{"label":"Two","value":"b"}]' value="b"></xtyle-tabs>`);
		expect(parts(tabs, "tab")).toEqual(["tab", "tab selected"]);
		expect(parts(tabs, "panel")).toEqual(["panel", "panel selected"]);
	});

	it("marks a checkbox's box as it toggles", async () => {
		const box = await mount(`<xtyle-checkbox checked label="Ready"></xtyle-checkbox>`);
		expect(parts(box, "box")).toEqual(["box checked"]);
		box.removeAttribute("checked");
		await whenAllDrawn();
		expect(parts(box, "box")).toEqual(["box"]);
	});

	it("marks a pressed button", async () => {
		const button = await mount(`<xtyle-button pressed="true">Bold</xtyle-button>`);
		expect(parts(button, "button")).toEqual(["button pressed"]);
	});
});
