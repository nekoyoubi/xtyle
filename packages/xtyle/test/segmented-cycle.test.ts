// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import "../src/elements/segmented.js";
import "../src/elements/kbd.js";
import { loadFill } from "../src/elements/fragment-host.js";
import { manifest, fragmentSources } from "../src/elements/fragments/segmented/source.generated.js";

type Seg = HTMLElement & { value: string };

beforeAll(async () => {
	await loadFill(manifest, fragmentSources);
});
afterEach(() => {
	document.body.innerHTML = "";
});

const MATERIALS = JSON.stringify([
	{ value: "iron", label: "Iron", tone: "gray" },
	{ value: "copper", label: "Copper", tone: "orange" },
	{ value: "silver", label: "Silver", tone: "white", disabled: true },
	{ value: "gold", label: "Gold", tone: "yellow" },
]);

function make(attrs: Record<string, string> = {}): Seg {
	const el = document.createElement("xtyle-segmented") as Seg;
	el.setAttribute("label", "Material");
	el.setAttribute("variant", "cycle");
	el.setAttribute("options", MATERIALS);
	for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
	document.body.appendChild(el);
	return el;
}

const root = (el: HTMLElement): ParentNode => el.shadowRoot ?? el;
const step = (el: HTMLElement, which: "prev" | "next"): void =>
	(root(el).querySelector(`.xtyle-segmented__step--${which}`) as HTMLButtonElement).click();

describe("<xtyle-segmented variant=cycle>", () => {
	it("steps through the enabled options and wraps", () => {
		const el = make({ value: "copper" });
		const heard: string[] = [];
		el.addEventListener("change", (e) => heard.push((e as CustomEvent).detail.value));
		step(el, "next");
		expect(el.value).toBe("gold");
		step(el, "next");
		expect(el.value).toBe("iron");
		step(el, "prev");
		expect(el.value).toBe("gold");
		expect(heard).toEqual(["gold", "iron", "gold"]);
	});

	it("draws a dot per option in its own tone, marking the chosen one", () => {
		const el = make({ value: "gold" });
		const dots = [...root(el).querySelectorAll<HTMLElement>(".xtyle-segmented__dot")];
		expect(dots).toHaveLength(4);
		expect(dots[3]!.style.getPropertyValue("--xtyle-segmented-dot")).toBe("var(--yellow)");
		expect(dots.map((d) => d.dataset.on === "true")).toEqual([false, false, false, true]);
	});

	it("keeps a named radiogroup for the chosen option", () => {
		const el = make({ value: "iron" });
		const group = root(el).querySelector('[role="radiogroup"]') as HTMLElement;
		expect(group.querySelector('[aria-checked="true"]')?.getAttribute("data-value")).toBe("iron");
	});

	it("draws the steps as pad glyphs when given a device", () => {
		const el = make({ device: "xbox", "prev-glyph": "bumper-left", "next-glyph": "bumper-right" });
		const kbds = [...root(el).querySelectorAll(".xtyle-segmented__step xtyle-kbd")];
		expect(kbds.map((k) => k.getAttribute("glyph"))).toEqual(["bumper-left", "bumper-right"]);
	});
});
