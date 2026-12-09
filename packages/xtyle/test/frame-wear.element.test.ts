// @vitest-environment happy-dom
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import "../src/elements/panel.js";
import "../src/elements/card.js";
import "../src/elements/dialog.js";
import "../src/elements/button.js";
import "../src/elements/frame.js";
import { loadFill } from "../src/elements/fragment-host.js";
import * as panelFill from "../src/elements/fragments/panel/source.generated.js";
import * as cardFill from "../src/elements/fragments/card/source.generated.js";
import * as dialogFill from "../src/elements/fragments/dialog/source.generated.js";
import * as buttonFill from "../src/elements/fragments/button/source.generated.js";
import * as frameFill from "../src/elements/fragments/frame/source.generated.js";
import { registerFrames, unregisterFrames } from "../src/frames/theme.js";

const sizes: Array<[string, number, number]> = [
	[".xtyle-panel", 360, 220],
	[".xtyle-card", 280, 160],
	[".xtyle-button", 120, 36],
	["xtyle-frame", 300, 180],
	["[data-panel-title-text]", 64, 14],
	["[data-dialog-title-text]", 50, 14],
];

function sized(node: HTMLElement): [number, number] {
	for (const [selector, width, height] of sizes) if (node.matches(selector)) return [width, height];
	return [0, 0];
}

const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");
const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");

beforeAll(async () => {
	const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
	if (!proto.attachInternals) {
		proto.attachInternals = function attachInternals() {
			return { setFormValue() {}, setValidity() {}, form: null, willValidate: true } as unknown as ElementInternals;
		};
	}
	for (const fill of [panelFill, cardFill, dialogFill, buttonFill, frameFill]) await loadFill(fill.manifest, fill.fragmentSources);
	Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get(this: HTMLElement) { return sized(this)[0]; } });
	Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get(this: HTMLElement) { return sized(this)[1]; } });
	registerFrames(
		{
			grouped: { kind: "shape", headingStyle: "legend", targets: ["card"] },
			plain: { kind: "shape", corners: "cut", size: 6 },
			key: { kind: "shape", corners: "cut", size: 4, line: "line", states: { hover: "key_hover", pressed: { line: "accent-active" } } },
			key_hover: { kind: "shape", corners: "cut", size: 4, line: "accent" },
			heavy: { kind: "shape", corners: "cut", size: 12, lineWidth: 4, lineStyle: "double", states: { hover: { lineWidth: 5 } } },
			roomy: { kind: "shape", padding: 14 },
			art: { src: "<svg xmlns='http://www.w3.org/2000/svg' width='9' height='9'></svg>", slice: 3 },
		},
		{ owner: "wear-test" },
	);
});

afterEach(() => {
	document.body.innerHTML = "";
});

afterAll(() => {
	unregisterFrames("wear-test");
	if (widthDescriptor) Object.defineProperty(HTMLElement.prototype, "offsetWidth", widthDescriptor);
	if (heightDescriptor) Object.defineProperty(HTMLElement.prototype, "offsetHeight", heightDescriptor);
});


const scope = (el: HTMLElement): ParentNode => el.shadowRoot ?? el;

async function mount(html: string): Promise<HTMLElement> {
	const holder = document.createElement("div");
	holder.innerHTML = html;
	const el = holder.firstElementChild as HTMLElement & { whenDrawn(): Promise<void> };
	document.body.append(el);
	await el.whenDrawn();
	for (let at = 0; at < 3; at++) await new Promise((done) => requestAnimationFrame(() => done(null)));
	return el;
}

describe("a panel wearing a procedural frame by name", () => {
	it("draws the frame behind its content, pads clear of it, and sets the heading in the line", async () => {
		const panel = await mount(`<xtyle-panel frame="grouped" heading="Crafting"><p>Stew</p></xtyle-panel>`);
		const surface = scope(panel).querySelector<HTMLElement>(".xtyle-panel")!;
		expect(surface.className).toContain("xtyle-panel--framed");
		expect(surface.className).toContain("xtyle-panel--frame-titled");
		expect(surface.getAttribute("style")).toBe("--_frame-top: 23.5px; --_frame-right: 17px; --_frame-bottom: 17px; --_frame-left: 17px");
		const layer = scope(panel).querySelector(".xtyle-panel__frame");
		expect(layer?.getAttribute("aria-hidden")).toBe("true");
		expect(layer?.querySelector("svg")?.getAttribute("viewBox")).toBe("0 0 360 220");
		const title = scope(panel).querySelector<HTMLElement>(".xtyle-panel__title")!;
		expect(title.textContent).toBe("Crafting");
		expect(title.getAttribute("style")).toContain("left: 16px; top: 0px; width: 80px; height: 14px");
	});

	it("draws nothing of its own for a sliced frame, which the skin draws", async () => {
		const panel = await mount(`<xtyle-panel frame="art" heading="Plain"></xtyle-panel>`);
		expect(scope(panel).querySelector(".xtyle-panel__frame")).toBeNull();
		expect(scope(panel).querySelector(".xtyle-panel")!.className).not.toContain("framed");
	});

	it("lets the collapsible variant wear none", async () => {
		const panel = await mount(`<xtyle-panel frame="grouped" heading="Fold" variant="collapsible"></xtyle-panel>`);
		expect(scope(panel).querySelector(".xtyle-panel__frame")).toBeNull();
	});
});

describe("a card wearing the frame its theme targets at it", () => {
	it("draws the targeted frame with no title, and drops it when the theme does", async () => {
		const card = await mount(`<xtyle-card><p>Loot</p></xtyle-card>`);
		const surface = scope(card).querySelector<HTMLElement>(".xtyle-card")!;
		expect(surface.className).toContain("xtyle-card--framed");
		expect(scope(card).querySelector(".xtyle-card__frame svg")).not.toBeNull();
		registerFrames({ grouped: { kind: "shape", targets: [] } }, { owner: "wear-test-swap" });
		await new Promise((done) => setTimeout(done, 0));
		expect(scope(card).querySelector(".xtyle-card__frame")).toBeNull();
		unregisterFrames("wear-test-swap");
		await new Promise((done) => setTimeout(done, 0));
		expect(scope(card).querySelector(".xtyle-card__frame")).not.toBeNull();
	});
});

describe("a button wearing a frame with states", () => {
	it("draws a layer per state the frame names, beside its base", async () => {
		const button = await mount(`<xtyle-button frame="key" variant="ghost">Make</xtyle-button>`);
		const native = scope(button).querySelector<HTMLElement>(".xtyle-button")!;
		expect(native.className).toContain("xtyle-button--framed");
		expect(native.className).toContain("xtyle-button--frame-hover");
		expect(native.className).toContain("xtyle-button--frame-pressed");
		const layers = [...scope(button).querySelectorAll<HTMLElement>(".xtyle-button__frame")].map((layer) => layer.getAttribute("data-frame-state"));
		expect(layers).toEqual(["base", "hover", "pressed"]);
		const pressed = scope(button).querySelector('.xtyle-button__frame[data-frame-state="pressed"] svg');
		expect(pressed?.innerHTML).toContain("var(--accent-active)");
	});
});

describe("a button padded for the frame it wears", () => {
	const insets = (button: HTMLElement): string | null => scope(button).querySelector<HTMLElement>(".xtyle-button")!.getAttribute("style");

	it("asks for the frame's reach in its heaviest state, not the kind's panel padding", async () => {
		expect(insets(await mount(`<xtyle-button frame="key" variant="ghost">Make</xtyle-button>`))).toBe("--_frame-top: 1px; --_frame-right: 1px; --_frame-bottom: 1px; --_frame-left: 1px");
		expect(insets(await mount(`<xtyle-button frame="heavy" variant="ghost">Make</xtyle-button>`))).toBe("--_frame-top: 15px; --_frame-right: 15px; --_frame-bottom: 15px; --_frame-left: 15px");
	});

	it("asks for the padding a frame sets for itself", async () => {
		expect(insets(await mount(`<xtyle-button frame="roomy">Make</xtyle-button>`))).toBe("--_frame-top: 15px; --_frame-right: 15px; --_frame-bottom: 15px; --_frame-left: 15px");
	});

	it("draws the frame and asks for nothing under frame-padding=none, and pads again when it is lifted", async () => {
		const button = await mount(`<xtyle-button frame="heavy" frame-padding="none" variant="ghost">Make</xtyle-button>`);
		expect(scope(button).querySelector(".xtyle-button__frame svg")).not.toBeNull();
		expect(insets(button)).toBeNull();
		button.removeAttribute("frame-padding");
		expect(insets(button)).toContain("--_frame-top: 15px");
	});

	it("asks for nothing without a procedural frame", async () => {
		expect(insets(await mount(`<xtyle-button variant="ghost">Make</xtyle-button>`))).toBeNull();
		expect(insets(await mount(`<xtyle-button frame="art" variant="ghost">Make</xtyle-button>`))).toBeNull();
	});
});

describe("the other wearers under frame-padding=none", () => {
	it("draw the frame, drop the frame's padding, and mark the surface so its parts keep their own", async () => {
		for (const [tag, surface, body] of [
			["xtyle-panel", ".xtyle-panel", `heading="Notes"`],
			["xtyle-card", ".xtyle-card", ""],
			["xtyle-dialog", ".xtyle-dialog", `heading="Settings"`],
		] as const) {
			const el = await mount(`<${tag} frame="plain" ${body} frame-padding="none"><p>Hi</p></${tag}>`);
			const node = scope(el).querySelector<HTMLElement>(surface)!;
			expect(node.className, tag).toContain(`${surface.slice(1)}--frame-unpadded`);
			expect(node.getAttribute("style"), tag).toBeNull();
			el.setAttribute("frame-padding", "auto");
			expect(node.getAttribute("style"), tag).toContain("--_frame-left: 17px");
		}
	});
});

describe("a dialog wearing a frame that sets its heading in the line", () => {
	it("sets its heading there", async () => {
		const dialog = await mount(`<xtyle-dialog frame="grouped" heading="Settings"><p>Volume</p></xtyle-dialog>`);
		expect(scope(dialog).querySelector(".xtyle-dialog")!.className).toContain("xtyle-dialog--frame-titled");
		expect(scope(dialog).querySelector("[data-dialog-title-text]")?.textContent).toBe("Settings");
	});
});

describe("a frame wearing a theme frame by name", () => {
	it("takes its kind and parameters, which its own attributes lay over", async () => {
		const frame = (await mount(`<xtyle-frame name="plain" line="accent-2"><p>Hi</p></xtyle-frame>`)) as HTMLElement & { drawing: { layers: Array<{ d?: string; stroke?: string }> } | null };
		const outline = frame.drawing?.layers.find((layer) => layer.d?.startsWith("M0.5 6.5"));
		expect(outline).toBeDefined();
		expect(frame.drawing?.layers.some((layer) => layer.stroke === "var(--accent-2)")).toBe(true);
	});
});
