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
	return document.body.querySelector("[data-subject]") as HTMLElement;
}

const inside = (host: HTMLElement, selector: string): Element => (host.shadowRoot ?? host).querySelector(selector) as Element;

describe("a description on the host reaches the control", () => {
	it("reads a describedby across the shadow root as text", async () => {
		const host = await mount(`<span id="why">Step lightly.</span><xtyle-button data-subject aria-label="Footwork" aria-describedby="why">Go</xtyle-button>`);
		expect(inside(host, "button").getAttribute("aria-description")).toBe("Step lightly.");
	});

	it("carries an aria-description straight across", async () => {
		const host = await mount(`<xtyle-switch data-subject label="Music" aria-description="Plays in the menus"></xtyle-switch>`);
		expect(inside(host, '[role="switch"]').getAttribute("aria-description")).toBe("Plays in the menus");
	});

	it("keeps a field's own hint while adding the host's description", async () => {
		const host = await mount(`<span id="ext">Shown on your profile.</span><xtyle-field data-subject label="Name" description="Up to 20 letters" aria-describedby="ext"></xtyle-field>`);
		const input = inside(host, '[part="input"]');
		expect(input.getAttribute("aria-description")).toBe("Shown on your profile.");
		expect(input.getAttribute("aria-describedby") ?? "").not.toBe("");
	});

	it("takes the description back off when the host drops it", async () => {
		const host = await mount(`<xtyle-switch data-subject label="Music" aria-description="Plays in the menus"></xtyle-switch>`);
		host.removeAttribute("aria-description");
		await whenAllDrawn();
		expect(inside(host, '[role="switch"]').hasAttribute("aria-description")).toBe(false);
	});
});

describe("an unavailable button", () => {
	it("reads as disabled and stays focusable", async () => {
		const host = await mount(`<xtyle-button data-subject unavailable>Shop</xtyle-button>`);
		const button = inside(host, "button") as HTMLButtonElement;
		expect(button.getAttribute("aria-disabled")).toBe("true");
		expect(button.disabled).toBe(false);
		expect(button.getAttribute("part")).toBe("button disabled");
	});

	it("takes aria-disabled on the host to mean the same", async () => {
		const host = await mount(`<xtyle-button data-subject aria-disabled="true">Shop</xtyle-button>`);
		expect(inside(host, "button").getAttribute("aria-disabled")).toBe("true");
	});

	it("still fires a click but never submits its form", async () => {
		document.body.innerHTML = `<form id="f"><xtyle-button data-subject type="submit" unavailable>Buy</xtyle-button></form>`;
		await whenAllDrawn();
		const form = document.getElementById("f") as HTMLFormElement;
		let submitted = 0;
		let clicked = 0;
		form.addEventListener("submit", (event) => {
			event.preventDefault();
			submitted++;
		});
		const host = document.querySelector("[data-subject]") as HTMLElement;
		host.addEventListener("click", () => clicked++);
		(inside(host, "button") as HTMLButtonElement).click();
		await Promise.resolve();
		expect(clicked).toBe(1);
		expect(submitted).toBe(0);
	});
});

describe("a meter's value text", () => {
	it("speaks the reading rather than the number", async () => {
		const host = await mount(`<xtyle-progress data-subject meter value="8" max="20" label="Health" reading="8/20"></xtyle-progress>`);
		expect(inside(host, '[part="bar"]').getAttribute("aria-valuetext")).toBe("8/20");
	});

	it("lets the host's own aria-valuetext win", async () => {
		const host = await mount(`<xtyle-progress data-subject value="40" label="Health" aria-valuetext="40 of 100"></xtyle-progress>`);
		expect(inside(host, '[part="bar"]').getAttribute("aria-valuetext")).toBe("40 of 100");
	});
});

