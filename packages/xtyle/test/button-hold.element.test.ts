// @vitest-environment happy-dom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import "../src/elements/button.js";
import { loadFill } from "../src/elements/fragment-host.js";
import { manifest, fragmentSources } from "../src/elements/fragments/button/source.generated.js";

type HoldButton = HTMLElement & { hold: number; push(): void; release(): void };

let now = 0;
let frames: FrameRequestCallback[] = [];

beforeAll(async () => {
	await loadFill(manifest, fragmentSources);
});
beforeEach(() => {
	now = 0;
	frames = [];
	vi.spyOn(performance, "now").mockImplementation(() => now);
	vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => frames.push(cb));
	vi.stubGlobal("cancelAnimationFrame", () => {
		frames = [];
	});
});
afterEach(() => {
	document.body.innerHTML = "";
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

function advance(to: number): void {
	now = to;
	const pending = frames;
	frames = [];
	for (const cb of pending) cb(now);
}

function make(): { el: HoldButton; heard: string[] } {
	document.body.innerHTML = '<xtyle-button hold="500">Sell</xtyle-button>';
	const el = document.querySelector("xtyle-button") as HoldButton;
	const heard: string[] = [];
	for (const type of ["click", "holdstart", "holdcancel"]) el.addEventListener(type, () => heard.push(type));
	return { el, heard };
}

const control = (el: HTMLElement): HTMLElement => (el.shadowRoot ?? el).querySelector('[part~="button"]') as HTMLElement;

describe("<xtyle-button hold>", () => {
	it("swallows a plain press", () => {
		const { el, heard } = make();
		control(el).click();
		expect(heard).toEqual([]);
	});

	it("fires once held for the whole time, filling as it goes", () => {
		const { el, heard } = make();
		el.push();
		advance(250);
		expect(el.style.getPropertyValue("--xtyle-button-hold-progress")).toBe("0.5");
		advance(500);
		expect(heard).toEqual(["holdstart", "click"]);
		expect(el.style.getPropertyValue("--xtyle-button-hold-progress")).toBe("");
	});

	it("completes on performance.now even when the frame clock runs behind it", () => {
		const { el, heard } = make();
		now = 1394;
		el.push();
		now = 1894;
		const pending = frames;
		frames = [];
		for (const cb of pending) cb(562);
		expect(heard).toEqual(["holdstart", "click"]);
	});

	it("cancels when let go early, and fires nothing", () => {
		const { el, heard } = make();
		el.push();
		advance(200);
		el.release();
		advance(600);
		expect(heard).toEqual(["holdstart", "holdcancel"]);
	});

	it("draws the hold fill only when hold is set", () => {
		const { el } = make();
		expect((el.shadowRoot ?? el).querySelector('[part="hold"]')).not.toBeNull();
		el.hold = 0;
		expect((el.shadowRoot ?? el).querySelector('[part="hold"]')).toBeNull();
	});
});
