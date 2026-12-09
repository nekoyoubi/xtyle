// @vitest-environment happy-dom
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import "../src/elements/frame.js";
import "../src/elements/nine-patch.js";
import { loadFill } from "../src/elements/fragment-host.js";
import { renderFragmentLight } from "../src/elements/fragment-ssr.js";
import * as frameFill from "../src/elements/fragments/frame/source.generated.js";
import * as ninePatchFill from "../src/elements/fragments/nine-patch/source.generated.js";
import { frameBindings } from "../src/markup/frame.js";
import { BUILT_IN_FRAME_KINDS, frameParamAttribute, registerFrameKind, unregisterFrameKind, type FrameDrawing } from "../src/frames/index.js";

type FrameElement = HTMLElement & { params: Record<string, unknown> | null; drawing: FrameDrawing | null; whenDrawn(): Promise<void> };

const sizes: Array<[string, number, number]> = [
	["xtyle-frame", 320, 200],
	["[data-frame-title-text]", 60, 14],
	["[data-frame-actions-row]", 120, 30],
];

function sized(node: HTMLElement): [number, number] {
	for (const [selector, width, height] of sizes) if (node.matches(selector)) return [width, height];
	return [0, 0];
}

const widthDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");
const heightDescriptor = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");

beforeAll(async () => {
	await loadFill(frameFill.manifest, frameFill.fragmentSources);
	await loadFill(ninePatchFill.manifest, ninePatchFill.fragmentSources);
});

afterEach(() => {
	document.body.innerHTML = "";
	if (widthDescriptor) Object.defineProperty(HTMLElement.prototype, "offsetWidth", widthDescriptor);
	if (heightDescriptor) Object.defineProperty(HTMLElement.prototype, "offsetHeight", heightDescriptor);
});

afterAll(() => {
	unregisterFrameKind("stamp");
});

function measureLayout(): void {
	Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get(this: HTMLElement) { return sized(this)[0]; } });
	Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get(this: HTMLElement) { return sized(this)[1]; } });
}

function make(attrs: Record<string, string> = {}, inner = "<p>All systems normal.</p>"): FrameElement {
	const el = document.createElement("xtyle-frame") as FrameElement;
	for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
	el.innerHTML = inner;
	document.body.appendChild(el);
	return el;
}

const scope = (el: HTMLElement): ParentNode => el.shadowRoot ?? el;
const q = (el: HTMLElement, selector: string): HTMLElement | null => scope(el).querySelector<HTMLElement>(selector);

async function settle(el: FrameElement): Promise<void> {
	await el.whenDrawn();
	for (let at = 0; at < 3; at++) await new Promise((done) => requestAnimationFrame(() => done(null)));
}

describe("<xtyle-frame> before it is measured", () => {
	it("holds the kind's shape with its CSS fallback and pads the content as the measured frame will", async () => {
		const el = make({ heading: "Status", "heading-style": "tab", corners: "cut", size: "10" });
		await settle(el);
		const root = q(el, ".xtyle-frame")!;
		expect(root.className).toContain("xtyle-frame--unmeasured");
		expect(root.getAttribute("data-kind")).toBe("shape");
		expect(root.getAttribute("role")).toBe("group");
		expect(q(el, ".xtyle-frame__fallback")?.getAttribute("style")).toContain("clip-path: polygon(0 10px, 10px 0");
		expect(q(el, ".xtyle-frame__content")?.getAttribute("style")).toBe("padding: 26px 17px 17px 17px");
		expect(q(el, ".xtyle-frame__title-text")?.textContent).toBe("Status");
		expect(el.drawing).toBeNull();
	});

	it("draws nothing of its own for a kind nobody registered, and says so once", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const el = make({ kind: "nonesuch" });
		await settle(el);
		el.setAttribute("heading", "Again");
		await settle(el);
		expect(q(el, ".xtyle-frame__layer")?.innerHTML).toBe("");
		expect(warn.mock.calls.filter(([message]) => String(message).includes("nonesuch"))).toHaveLength(1);
		warn.mockRestore();
	});

	it("stays quiet about a kind the page registers after the frame upgrades", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const el = make({ kind: "latecomer" });
		await el.whenDrawn();
		registerFrameKind({ name: "latecomer", params: [], draw: () => ({ layers: [], padding: [0, 0, 0, 0], bleed: 0 }) });
		await settle(el);
		await new Promise((resolve) => setTimeout(resolve));
		expect(warn.mock.calls.filter(([message]) => String(message).includes("latecomer"))).toHaveLength(0);
		unregisterFrameKind("latecomer");
		warn.mockRestore();
	});
});

describe("<xtyle-frame> once measured", () => {
	it("draws the shape kind for the box: the art, the tab heading, the footer, and the padding", async () => {
		measureLayout();
		const el = make({ heading: "Settings", "heading-style": "tab" }, `<p>Volume</p><button slot="actions">Save</button>`);
		await settle(el);
		expect(q(el, ".xtyle-frame")!.className).toContain("xtyle-frame--measured");
		const svg = q(el, ".xtyle-frame__layer svg");
		expect(svg?.getAttribute("viewBox")).toBe("0 0 320 200");
		expect(el.drawing?.title).toMatchObject({ x: 0, y: 0, width: 76, height: 22 });
		expect(q(el, ".xtyle-frame__title")?.getAttribute("style")).toContain("left: 0px; top: 0px; width: 76px; height: 22px");
		expect(q(el, ".xtyle-frame__actions")?.hasAttribute("hidden")).toBe(false);
		expect(q(el, ".xtyle-frame__actions")?.getAttribute("style")).toBe("left: 17px; top: 153px; width: 286px; height: 30px");
		expect(q(el, ".xtyle-frame__content")?.getAttribute("style")).toBe("padding: 39px 17px 59px 17px");
	});

	it("reads parameters from params and from their own attributes, the attribute winning", async () => {
		measureLayout();
		const el = make({ corners: "cut square", params: JSON.stringify({ size: 20, corners: "round", line: "accent-2" }) });
		await settle(el);
		const outline = el.drawing?.layers.find((layer) => layer.type === "path" && layer.fill);
		expect(outline).toMatchObject({ d: "M0.5 20.5 L20.5 0.5 L319.5 0.5 L319.5 179.5 L299.5 199.5 L0.5 199.5 Z" });
		expect(q(el, ".xtyle-frame__layer svg")?.innerHTML).toContain("stroke:var(--accent-2)");
		el.params = { size: 8 };
		await settle(el);
		expect(el.drawing?.layers.find((layer) => layer.type === "path" && layer.fill)).toMatchObject({ d: "M0.5 8.5 L8.5 0.5 L319.5 0.5 L319.5 191.5 L311.5 199.5 L0.5 199.5 Z" });
	});

	it("leads the content with the heading when the frame sets it nowhere else", async () => {
		const el = make({ heading: "Notes" });
		await settle(el);
		const content = q(el, ".xtyle-frame__content")!;
		expect(content.querySelector(".xtyle-frame__title")?.textContent).toBe("Notes");
	});

	it("draws sliced art through a nine-patch", async () => {
		measureLayout();
		const el = make({ kind: "slice", src: "<svg xmlns='http://www.w3.org/2000/svg' width='8' height='8'></svg>", slice: "3", fill: "", tint: "accent" });
		await settle(el);
		const patch = q(el, "xtyle-nine-patch.xtyle-frame__patch");
		expect(patch?.getAttribute("slice")).toBe("3");
		expect(patch?.hasAttribute("fill")).toBe(true);
		expect(patch?.getAttribute("tint")).toBe("var(--accent)");
		expect(patch?.getAttribute("src")?.startsWith("data:image/svg+xml,")).toBe(true);
	});

	it("redraws when a kind it names is registered after it rendered", async () => {
		vi.spyOn(console, "warn").mockImplementation(() => {});
		measureLayout();
		const el = make({ kind: "stamp" });
		await settle(el);
		expect(el.drawing?.layers ?? []).toHaveLength(0);
		registerFrameKind({ name: "stamp", params: [], draw: (box) => ({ layers: [{ type: "path", d: `M0 0 H${box.width}`, stroke: "var(--accent)", width: 1 }], padding: [4, 4, 4, 4], bleed: 0 }) });
		await settle(el);
		expect(el.drawing?.layers[0]).toMatchObject({ d: "M0 0 H320" });
		vi.restoreAllMocks();
	});
});

describe("<xtyle-frame> attributes", () => {
	it("observes the attribute of every parameter a built-in kind declares", () => {
		const observed = (customElements.get("xtyle-frame") as unknown as { observedAttributes: string[] }).observedAttributes;
		const declared = BUILT_IN_FRAME_KINDS.flatMap((kind) => kind.params.map((param) => frameParamAttribute(param.name)));
		expect([...new Set(declared)].filter((attribute) => !observed.includes(attribute))).toEqual([]);
	});
});

describe("<xtyle-frame> on a server render", () => {
	it("renders the same unmeasured markup the element paints, scoped to its own id", async () => {
		const bindings = frameBindings({ uid: "xtyle-frame-ssr", kind: "shape", params: { edge: "corners", length: 10 }, heading: null, label: "Scope", hasActions: false, box: null });
		const html = await renderFragmentLight("frame", bindings as unknown as Record<string, unknown>);
		expect(html).toContain('data-frame="xtyle-frame-ssr"');
		expect(html).toContain('aria-label="Scope"');
		expect(html).toContain("linear-gradient(var(--line), var(--line)) left top / var(--border-thin, 1px) 10px no-repeat");
		expect(html).toContain('data-frame-art="xtyle-frame-ssr"');
		expect(html).toContain("<slot></slot>");
	});
});
