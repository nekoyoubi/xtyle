// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it } from "vitest";
// INFO: side-effect import; registers <xtyle-rating> on the happy-dom registry
import "../src/elements/rating.js";
import { loadFill } from "../src/elements/fragment-host.js";
import { manifest, fragmentSources } from "../src/elements/fragments/rating/source.generated.js";

type RatingEl = HTMLElement & { value: number; max: number };

/** Warm the shared fill so every element render below applies the star row's ops synchronously. */
beforeAll(async () => {
	await loadFill(manifest, fragmentSources);
});

function make(attrs: Record<string, string> = {}): RatingEl {
	const el = document.createElement("xtyle-rating") as RatingEl;
	for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
	document.body.appendChild(el);
	return el;
}

/** Give the element a real box so `valueAt` can map a pointer x to a value (happy-dom has no layout). */
function withBox(el: HTMLElement, width = 100): void {
	el.getBoundingClientRect = () =>
		({ left: 0, top: 0, right: width, bottom: 20, width, height: 20, x: 0, y: 0, toJSON() {} }) as DOMRect;
	// INFO: happy-dom doesn't implement pointer capture; stub so the handlers don't throw
	el.setPointerCapture = () => {};
	el.releasePointerCapture = () => {};
}

function press(el: HTMLElement, key: string): KeyboardEvent {
	const ev = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
	el.dispatchEvent(ev);
	return ev;
}

function pointer(el: HTMLElement, type: string, clientX: number): void {
	el.dispatchEvent(new MouseEvent(type, { clientX, bubbles: true }));
}

function events(el: HTMLElement): { input: number[]; change: number[] } {
	const log = { input: [] as number[], change: [] as number[] };
	el.addEventListener("input", (e) => log.input.push((e as CustomEvent).detail.value));
	el.addEventListener("change", (e) => log.change.push((e as CustomEvent).detail.value));
	return log;
}

afterEach(() => {
	document.body.innerHTML = "";
});

const states = (el: HTMLElement): string[] =>
	[...el.querySelectorAll<HTMLElement>("[data-unit]")].map((unit) => unit.dataset.state ?? "");

describe("<xtyle-rating> rendering", () => {
	it("draws one unit per step, each carrying its state", () => {
		const el = make({ value: "3", max: "5" });
		expect(el.querySelectorAll("[data-unit]")).toHaveLength(5);
		expect(states(el)).toEqual(["filled", "filled", "filled", "empty", "empty"]);
	});

	it("fills a fractional unit partway and clips the filled glyph to it", () => {
		const el = make({ value: "2.5", max: "4" });
		expect(states(el)).toEqual(["filled", "filled", "partial", "empty"]);
		expect((el.querySelector('[part="unit-fill"]') as HTMLElement).style.width).toBe("50%");
	});

	it("carries the root class, the interactive modifier, and size modifiers", () => {
		expect(make().classList.contains("xtyle-rating")).toBe(true);
		expect(make().classList.contains("xtyle-rating--interactive")).toBe(true);
		expect(make({ readonly: "" }).classList.contains("xtyle-rating--interactive")).toBe(false);
		expect(make({ size: "sm" }).classList.contains("xtyle-rating--sm")).toBe(true);
		expect(make({ size: "lg" }).classList.contains("xtyle-rating--lg")).toBe(true);
	});

	it("keeps a consumer's own class alongside its own", () => {
		const el = make({ class: "promo", value: "3" });
		expect(el.classList.contains("promo")).toBe(true);
		expect(el.classList.contains("xtyle-rating")).toBe(true);
	});

	it("re-renders when the value attribute reflects through the setter", () => {
		const el = make({ value: "2", max: "5" });
		el.value = 4;
		expect(el.getAttribute("value")).toBe("4");
		expect(states(el)).toEqual(["filled", "filled", "filled", "filled", "empty"]);
	});

	it("redraws the row when max changes, so the unit count follows", () => {
		const el = make({ value: "2", max: "5" });
		el.max = 3;
		expect(states(el)).toEqual(["filled", "filled", "empty"]);
	});
});

describe("<xtyle-rating> unit states", () => {
	it("marks open units after the filled ones and locked units at the end", () => {
		const el = make({ value: "2", max: "6", open: "1", locked: "2", readonly: "" });
		expect(states(el)).toEqual(["filled", "filled", "open", "empty", "locked", "locked"]);
		expect(el.querySelector('[data-state="open"] [part="mark"]')?.textContent).toBe("+");
	});

	it("draws an open unit with its own icon and no mark when one is given", () => {
		const el = make({ value: "1", max: "3", open: "1", "open-icon": "shape-circle", readonly: "" });
		const open = el.querySelector('[data-state="open"]')!;
		expect(open.querySelector('[part="mark"]')).toBeNull();
		expect(open.classList.contains("xtyle-rating__unit--own")).toBe(true);
	});

	it("previews a pending gain and a pending loss without moving the value", () => {
		expect(states(make({ value: "2", max: "5", pending: "2", readonly: "" }))).toEqual(["filled", "filled", "gain", "gain", "empty"]);
		const losing = make({ value: "3", max: "5", pending: "-1", readonly: "" });
		expect(states(losing)).toEqual(["filled", "filled", "loss", "empty", "empty"]);
		expect((losing as RatingEl).value).toBe(3);
	});

	it("paints each unit in its tier's tone, the last tone carrying on", () => {
		const el = make({ value: "4", max: "4", tones: "success, success, warn", readonly: "" });
		const fills = [...el.querySelectorAll<HTMLElement>("[data-unit]")].map((unit) => unit.style.getPropertyValue("--xtyle-rating-unit-fill"));
		expect(fills).toEqual(["var(--success)", "var(--success)", "var(--warn)", "var(--warn)"]);
	});

	it("takes a gap as a space step, a length, or a negative step for nesting slants", () => {
		expect(make({ gap: "2" }).style.getPropertyValue("--xtyle-rating-gap")).toBe("var(--space-2)");
		expect(make({ gap: "-1" }).style.getPropertyValue("--xtyle-rating-gap")).toBe("calc(var(--space-1) * -1)");
		expect(make({ gap: "0.4em" }).style.getPropertyValue("--xtyle-rating-gap")).toBe("0.4em");
		expect(make({ icon: "slant" }).style.getPropertyValue("--xtyle-rating-gap")).toBe("-0.3em");
		expect(make().style.getPropertyValue("--xtyle-rating-gap")).toBe("");
	});

	it("lays the units out in a ring", () => {
		const el = make({ value: "2", max: "4", layout: "ring" });
		expect(el.classList.contains("xtyle-rating--ring")).toBe(true);
		expect((el.querySelector('[data-index="3"]') as HTMLElement).style.getPropertyValue("--xtyle-rating-n")).toBe("4");
	});

	it("says how many are available in its value text", () => {
		expect(make({ value: "2", max: "5", open: "1" }).getAttribute("aria-valuetext")).toBe("2 out of 5, 1 available");
	});
});

describe("<xtyle-rating> fill boundary", () => {
	it("draws every unit inside the fill's scaffold, so a mod owns the whole row", () => {
		const el = make({ value: "3", max: "5" });
		const scaffold = el.querySelector("[data-root][data-rating]")!;
		expect(scaffold).not.toBeNull();
		expect(scaffold.querySelectorAll("[data-unit]")).toHaveLength(5);
		expect(el.querySelectorAll("svg")).toHaveLength(5);
		expect(scaffold.querySelectorAll("svg")).toHaveLength(5);
	});

	it("keeps the hidden input out of the fill — it is plumbing, not chrome", () => {
		const el = make({ value: "3", max: "5", name: "rating" });
		const input = el.querySelector('input[type="hidden"]')!;
		expect(input.parentElement).toBe(el);
		expect(el.querySelector("[data-rating]")!.querySelector("input")).toBeNull();
	});
});

describe("<xtyle-rating> accessibility", () => {
	it("is a slider with full value semantics when interactive", () => {
		const el = make({ value: "3", max: "5" });
		expect(el.getAttribute("role")).toBe("slider");
		expect(el.getAttribute("tabindex")).toBe("0");
		expect(el.getAttribute("aria-valuemin")).toBe("0");
		expect(el.getAttribute("aria-valuemax")).toBe("5");
		expect(el.getAttribute("aria-valuenow")).toBe("3");
		expect(el.getAttribute("aria-valuetext")).toBe("3 out of 5");
		expect(el.getAttribute("aria-label")).toBe("3 out of 5");
	});

	it("is a labelled image with no slider semantics when readonly", () => {
		const el = make({ value: "3", max: "5", readonly: "" });
		expect(el.getAttribute("role")).toBe("img");
		expect(el.hasAttribute("tabindex")).toBe(false);
		expect(el.hasAttribute("aria-valuenow")).toBe(false);
		expect(el.getAttribute("aria-label")).toBe("3 out of 5");
	});

	it("prefers an explicit label attribute over the default", () => {
		expect(make({ value: "4", max: "5", label: "Quality" }).getAttribute("aria-label")).toBe("Quality");
	});
});

describe("<xtyle-rating> keyboard", () => {
	it("increments and decrements by one step, updating value and aria", () => {
		const el = make({ value: "2", max: "5" });
		const log = events(el);
		const ev = press(el, "ArrowRight");
		expect(el.value).toBe(3);
		expect(el.getAttribute("aria-valuenow")).toBe("3");
		expect(ev.defaultPrevented).toBe(true);
		expect(log.input).toEqual([3]);
		expect(log.change).toEqual([3]);
		press(el, "ArrowLeft");
		expect(el.value).toBe(2);
	});

	it("treats ArrowUp/ArrowDown as ArrowRight/ArrowLeft", () => {
		const el = make({ value: "2", max: "5" });
		press(el, "ArrowUp");
		expect(el.value).toBe(3);
		press(el, "ArrowDown");
		expect(el.value).toBe(2);
	});

	it("jumps to the bounds with Home and End", () => {
		const el = make({ value: "2", max: "5" });
		press(el, "End");
		expect(el.value).toBe(5);
		press(el, "Home");
		expect(el.value).toBe(0);
	});

	it("clamps at the bounds instead of overshooting", () => {
		const hi = make({ value: "5", max: "5" });
		press(hi, "ArrowRight");
		expect(hi.value).toBe(5);
		const lo = make({ value: "0", max: "5" });
		press(lo, "ArrowLeft");
		expect(lo.value).toBe(0);
	});

	it("steps by a half when allowhalf is set", () => {
		const el = make({ value: "2", max: "5", allowhalf: "" });
		press(el, "ArrowRight");
		expect(el.value).toBe(2.5);
	});

	it("ignores keys entirely when readonly", () => {
		const el = make({ value: "2", max: "5", readonly: "" });
		const ev = press(el, "ArrowRight");
		expect(el.value).toBe(2);
		expect(ev.defaultPrevented).toBe(false);
	});
});

describe("<xtyle-rating> pointer", () => {
	it("snaps a click up to the whole unit it lands in (ceil, not round)", () => {
		const el = make({ value: "0", max: "5" });
		withBox(el, 100);
		const log = events(el);
		pointer(el, "pointerdown", 50); // ratio 0.5 → raw 2.5 → ceil → 3
		expect(el.value).toBe(3);
		expect(log.input).toEqual([3]);
		expect(log.change).toEqual([3]);
	});

	it("counts the whole first icon from its left edge", () => {
		const el = make({ value: "0", max: "5" });
		withBox(el, 100);
		pointer(el, "pointerdown", 1); // ratio 0.01 → raw 0.05 → ceil → 1
		expect(el.value).toBe(1);
	});

	it("does not commit a value on a readonly control", () => {
		const el = make({ value: "2", max: "5", readonly: "" });
		withBox(el, 100);
		pointer(el, "pointerdown", 80);
		expect(el.value).toBe(2);
	});
});

describe("<xtyle-rating> hidden input", () => {
	it("mirrors the value into a named hidden input for form submission", () => {
		const el = make({ value: "3", max: "5", name: "rating" });
		const input = el.querySelector('input[type="hidden"]') as HTMLInputElement;
		expect(input).not.toBeNull();
		expect(input.name).toBe("rating");
		expect(input.value).toBe("3");
		press(el, "ArrowRight");
		expect((el.querySelector('input[type="hidden"]') as HTMLInputElement).value).toBe("4");
	});

	it("carries no hidden input without a name, or when readonly", () => {
		expect(make({ value: "3", max: "5" }).querySelector('input[type="hidden"]')).toBeNull();
		expect(make({ value: "3", max: "5", name: "r", readonly: "" }).querySelector('input[type="hidden"]')).toBeNull();
	});

	it("posts the current value through a real form", () => {
		const form = document.createElement("form");
		document.body.appendChild(form);
		const el = document.createElement("xtyle-rating") as RatingEl;
		el.setAttribute("name", "score");
		el.setAttribute("value", "3");
		form.appendChild(el);

		expect(new FormData(form).get("score")).toBe("3");
		press(el, "ArrowRight");
		expect(new FormData(form).get("score")).toBe("4");
	});
});

describe("rating — adopting a server-rendered row", () => {
	/** The Astro binding ships the row already painted, against the default register. */
	function ssrRating(attrs: Record<string, string>, trackFill: string): RatingEl {
		const el = document.createElement("xtyle-rating") as RatingEl;
		for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
		el.innerHTML =
			`<span class="xtyle-rating__row xtyle-rating__row--row" part="rows" data-root data-rating>` +
			`<span class="xtyle-rating__unit xtyle-rating__unit--empty" part="unit empty" data-unit data-index="0" data-state="empty">` +
			`<svg><g fill="${trackFill}"></g></svg></span>` +
			`</span>`;
		document.body.appendChild(el);
		return el;
	}

	it("keeps the server's markup rather than emptying it", () => {
		const el = ssrRating({ value: "3", max: "5", readonly: "" }, "#282a2c");
		expect(el.querySelector("[data-rating]")).not.toBeNull();
		expect(el.querySelectorAll("svg").length).toBeGreaterThan(0);
	});

	// INFO: the update hook only moves the clip, so an SSR-baked scaffold must rebuild once or stale track colors persist under a live theme
	it("rebuilds the row against the live register instead of trusting the baked colors", () => {
		const el = ssrRating({ value: "3", max: "5", readonly: "" }, "#ff00ff");
		expect(el.innerHTML).not.toContain("#ff00ff");
	});

	it("draws the adopted value's units", () => {
		const el = ssrRating({ value: "3", max: "5", readonly: "" }, "#282a2c");
		expect(states(el)).toEqual(["filled", "filled", "filled", "empty", "empty"]);
	});
});
