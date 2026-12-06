// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import "../src/elements/keyboard.js";
import { loadFill } from "../src/elements/fragment-host.js";
import { renderFragmentLight } from "../src/elements/fragment-ssr.js";
import * as keyboardFill from "../src/elements/fragments/keyboard/source.generated.js";
import { parseKeyboardActions, parseKeyboardRows, resolveKeyboard, turnOver } from "../src/markup/keyboard.js";

type KeyboardElement = HTMLElement & {
	value: string;
	shift: boolean;
	rows: string[];
	actions: unknown;
	maxLength: number | null;
	minLength: number;
};

beforeAll(async () => {
	await loadFill(keyboardFill.manifest, keyboardFill.fragmentSources);
});

afterEach(() => {
	document.body.innerHTML = "";
});

function make(attrs: Record<string, string> = {}): KeyboardElement {
	const el = document.createElement("xtyle-keyboard") as KeyboardElement;
	for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
	document.body.appendChild(el);
	return el;
}

const scope = (el: HTMLElement): ParentNode => el.shadowRoot ?? el;
const readout = (el: HTMLElement): HTMLElement => scope(el).querySelector<HTMLElement>("[data-readout]")!;
const keys = (el: HTMLElement): HTMLButtonElement[] => Array.from(scope(el).querySelectorAll<HTMLButtonElement>("[data-key]"));
const keyByLabel = (el: HTMLElement, label: string): HTMLButtonElement => {
	const found = keys(el).find((key) => key.textContent === label);
	if (!found) throw new Error(`no key labelled ${label}`);
	return found;
};
const stops = (el: HTMLElement): string[] => keys(el).filter((key) => key.getAttribute("tabindex") === "0").map((key) => key.textContent ?? "");
const tap = (el: HTMLElement, label: string): void => keyByLabel(el, label).click();
const press = (target: HTMLElement, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
	const event = new KeyboardEvent("keydown", { key, bubbles: true, composed: true, cancelable: true, ...init });
	target.dispatchEvent(event);
	return event;
};

function listen(el: HTMLElement, ...types: string[]): Array<[string, unknown]> {
	const heard: Array<[string, unknown]> = [];
	for (const type of types) el.addEventListener(type, (event) => heard.push([type, (event as CustomEvent).detail]));
	return heard;
}

describe("<xtyle-keyboard> renders", () => {
	it("a readout over a labelled group of keys, A to Z and the digits above the default action row", () => {
		const el = make({ placeholder: "Enter a name" });
		const grid = scope(el).querySelector<HTMLElement>("[data-keys]")!;
		expect(grid.getAttribute("role")).toBe("group");
		expect(grid.getAttribute("aria-label")).toBe("Keyboard");
		expect(readout(el).getAttribute("role")).toBe("status");
		expect(readout(el).textContent).toBe("Enter a name");
		expect(readout(el).classList.contains("xtyle-keyboard__readout--empty")).toBe(true);
		const rows = Array.from(scope(el).querySelectorAll(".xtyle-keyboard__row"));
		expect(rows.map((row) => row.textContent)).toEqual(["ABCDEFGHIJ", "KLMNOPQRST", "UVWXYZ", "1234567890", "ShiftSpaceBackDone"]);
		expect(rows[4]!.classList.contains("xtyle-keyboard__row--actions")).toBe(true);
	});

	it("real buttons on one roving tab stop, starting at the first key", () => {
		const el = make();
		expect(keys(el).every((key) => key.tagName === "BUTTON" && key.type === "button")).toBe(true);
		expect(stops(el)).toEqual(["A"]);
	});

	it("each action key as its own part, so a theme can restyle it", () => {
		const el = make({ actions: "shift,space,clear,back,done,-" });
		const parts = keys(el)
			.filter((key) => key.classList.contains("xtyle-keyboard__key--action"))
			.map((key) => key.getAttribute("part"));
		expect(parts).toEqual(["shift", "space", "clear disabled", "back", "done", "action"]);
		expect(keyByLabel(el, "A").getAttribute("part")).toBe("key");
	});

	it("its own rows, from the attribute or the property", () => {
		const el = make({ rows: "ABC DE" });
		expect(keys(el).slice(0, 5).map((key) => key.textContent)).toEqual(["A", "B", "C", "D", "E"]);
		el.rows = ["xyz"];
		expect(keys(el)[0]!.textContent).toBe("x");
	});

	it("no action row for an empty actions list", () => {
		const el = make({ rows: "AB", actions: "" });
		expect(keys(el).map((key) => key.textContent)).toEqual(["A", "B"]);
	});
});

describe("typing", () => {
	it("types the activated key into the readout, reflects value, and raises input with { value }", () => {
		const el = make();
		const heard = listen(el, "input");
		tap(el, "A");
		tap(el, "C");
		tap(el, "Space");
		tap(el, "E");
		expect(el.value).toBe("AC E");
		expect(el.getAttribute("value")).toBe("AC E");
		expect(readout(el).textContent).toBe("AC E");
		expect(readout(el).classList.contains("xtyle-keyboard__readout--empty")).toBe(false);
		expect(heard.at(-1)).toEqual(["input", { value: "AC E" }]);
		expect(heard).toHaveLength(4);
	});

	it("moves the tab stop to the key it typed, keeping the same nodes", () => {
		const el = make();
		const before = keys(el);
		tap(el, "Q");
		expect(stops(el)).toEqual(["Q"]);
		expect(keys(el)[0]).toBe(before[0]);
	});

	it("types a character an action key carries", () => {
		const el = make({ actions: '["-", {"id": "tilde", "label": "Tilde", "text": "~"}]' });
		tap(el, "-");
		tap(el, "Tilde");
		expect(el.value).toBe("-~");
	});
});

describe("Shift", () => {
	it("turns every letter over, relabels the keys, and types what it shows", () => {
		const el = make();
		const shift = keyByLabel(el, "Shift");
		expect(shift.getAttribute("aria-pressed")).toBe("false");
		shift.click();
		expect(el.shift).toBe(true);
		expect(shift.getAttribute("aria-pressed")).toBe("true");
		expect(shift.getAttribute("part")).toBe("shift pressed");
		expect(keys(el).slice(0, 3).map((key) => key.textContent)).toEqual(["a", "b", "c"]);
		expect(keyByLabel(el, "1")).toBeTruthy();
		tap(el, "a");
		tap(el, "b");
		expect(el.value).toBe("ab");
	});

	it("stays on until pressed again", () => {
		const el = make({ shift: "" });
		tap(el, "x");
		tap(el, "y");
		expect(el.value).toBe("xy");
		tap(el, "Shift");
		tap(el, "Z");
		expect(el.value).toBe("xyZ");
	});

	it("leaves a character with no single other case alone", () => {
		expect(turnOver("é")).toBe("É");
		expect(turnOver("ß")).toBe("ß");
		expect(turnOver("7")).toBe("7");
	});
});

describe("Back", () => {
	it("erases one character at a time, then raises cancel once nothing is left", () => {
		const el = make({ value: "AB" });
		const heard = listen(el, "input", "cancel");
		tap(el, "Back");
		expect(el.value).toBe("A");
		tap(el, "Back");
		expect(el.value).toBe("");
		expect(el.hasAttribute("value")).toBe(false);
		tap(el, "Back");
		expect(heard).toEqual([
			["input", { value: "A" }],
			["input", { value: "" }],
			["cancel", undefined],
		]);
	});

	it("erases a whole astral character", () => {
		const el = make({ value: "A😀", rows: "A" });
		tap(el, "Back");
		expect(el.value).toBe("A");
	});
});

describe("Done", () => {
	it("stays unavailable below min-length, then raises done with { value }", () => {
		const el = make({ "min-length": "3" });
		const done = keyByLabel(el, "Done");
		const heard = listen(el, "done");
		expect(done.getAttribute("aria-disabled")).toBe("true");
		expect(done.getAttribute("part")).toBe("done disabled");
		tap(el, "A");
		tap(el, "C");
		done.click();
		expect(heard).toEqual([]);
		tap(el, "E");
		expect(done.getAttribute("aria-disabled")).toBe("false");
		done.click();
		expect(heard).toEqual([["done", { value: "ACE" }]]);
	});

	it("can be relabelled, and Clear empties the text", () => {
		const el = make({ value: "ACE", actions: '["clear", {"id": "done", "label": "OK"}]' });
		const heard = listen(el, "done", "input");
		tap(el, "OK");
		tap(el, "Clear");
		expect(el.value).toBe("");
		expect(keyByLabel(el, "Clear").getAttribute("aria-disabled")).toBe("true");
		expect(heard).toEqual([
			["done", { value: "ACE" }],
			["input", { value: "" }],
		]);
	});
});

describe("max-length", () => {
	it("types nothing once full, keeping the typing keys in place but unavailable", () => {
		const el = make({ "max-length": "3", value: "AC" });
		tap(el, "E");
		expect(el.value).toBe("ACE");
		const a = keyByLabel(el, "A");
		expect(a.getAttribute("aria-disabled")).toBe("true");
		expect(a.getAttribute("part")).toBe("key disabled");
		expect(keyByLabel(el, "Space").getAttribute("aria-disabled")).toBe("true");
		expect(keyByLabel(el, "Back").getAttribute("aria-disabled")).toBe("false");
		a.click();
		press(a, "z");
		expect(el.value).toBe("ACE");
	});

	it("cuts a multi-character key to the room left", () => {
		const el = make({ "max-length": "3", value: "AB", actions: '[{"id": "pair", "text": "XY"}]' });
		tap(el, "XY");
		expect(el.value).toBe("ABX");
	});
});

describe("grid navigation", () => {
	it("walks the grid with the arrow keys, moving focus and the single tab stop", () => {
		const el = make();
		const a = keyByLabel(el, "A");
		a.focus();
		press(a, "ArrowRight");
		expect(stops(el)).toEqual(["B"]);
		expect(el.shadowRoot?.activeElement).toBe(keyByLabel(el, "B"));
		press(keyByLabel(el, "B"), "ArrowDown");
		expect(stops(el)).toEqual(["L"]);
	});

	it("lands on the nearest key in a shorter, centered row", () => {
		const el = make();
		press(keyByLabel(el, "K"), "ArrowDown");
		expect(stops(el)).toEqual(["U"]);
		press(keyByLabel(el, "T"), "ArrowDown");
		expect(stops(el)).toEqual(["Z"]);
		press(keyByLabel(el, "1"), "ArrowDown");
		expect(stops(el)).toEqual(["Shift"]);
		press(keyByLabel(el, "0"), "ArrowDown");
		expect(stops(el)).toEqual(["Done"]);
		press(keyByLabel(el, "Back"), "ArrowUp");
		expect(stops(el)).toEqual(["7"]);
	});

	it("stops at the edges by default", () => {
		const el = make();
		press(keyByLabel(el, "A"), "End");
		expect(stops(el)).toEqual(["J"]);
		press(keyByLabel(el, "J"), "ArrowRight");
		expect(stops(el)).toEqual(["J"]);
		press(keyByLabel(el, "J"), "ArrowUp");
		expect(stops(el)).toEqual(["J"]);
		press(keyByLabel(el, "Done"), "ArrowDown");
		expect(stops(el)).toEqual(["J"]);
	});

	it("wraps round the row and the column with wrap", () => {
		const el = make({ wrap: "" });
		press(keyByLabel(el, "J"), "ArrowRight");
		expect(stops(el)).toEqual(["A"]);
		press(keyByLabel(el, "A"), "ArrowLeft");
		expect(stops(el)).toEqual(["J"]);
		press(keyByLabel(el, "A"), "ArrowUp");
		expect(stops(el)).toEqual(["Shift"]);
	});

	it("reaches the ends of a row with Home and End, and claims the arrow keys it handles", () => {
		const el = make();
		const event = press(keyByLabel(el, "M"), "End");
		expect(stops(el)).toEqual(["T"]);
		expect(event.defaultPrevented).toBe(true);
		press(keyByLabel(el, "T"), "Home");
		expect(stops(el)).toEqual(["K"]);
	});

	it("keeps unavailable keys reachable, so the cursor never jumps", () => {
		const el = make({ "max-length": "1", value: "A" });
		press(keyByLabel(el, "A"), "ArrowRight");
		expect(stops(el)).toEqual(["B"]);
	});

	it("takes every key out of the tab order with focusable=false or disabled", () => {
		expect(stops(make({ focusable: "false" }))).toEqual([]);
		const off = make({ disabled: "" });
		expect(stops(off)).toEqual([]);
		expect(keys(off).every((key) => key.disabled)).toBe(true);
	});
});

describe("a physical keyboard", () => {
	it("types any character the keyboard offers, in either case", () => {
		const el = make();
		const heard = listen(el, "input");
		const a = keyByLabel(el, "A");
		expect(press(a, "a").defaultPrevented).toBe(true);
		press(a, "Z");
		press(a, " ");
		press(a, "7");
		expect(el.value).toBe("aZ 7");
		expect(heard).toHaveLength(4);
	});

	it("ignores characters the keyboard doesn't offer, and shortcuts", () => {
		const el = make({ rows: "ABC", actions: "back,done" });
		const a = keyByLabel(el, "A");
		expect(press(a, "!").defaultPrevented).toBe(false);
		press(a, " ");
		press(a, "z");
		press(a, "c", { ctrlKey: true });
		press(a, "b", { metaKey: true });
		expect(el.value).toBe("");
	});

	it("erases with Backspace and Escape, then raises cancel", () => {
		const el = make({ value: "AB" });
		const heard = listen(el, "cancel");
		const a = keyByLabel(el, "A");
		expect(press(a, "Backspace").defaultPrevented).toBe(true);
		expect(press(a, "Escape").defaultPrevented).toBe(true);
		expect(el.value).toBe("");
		expect(press(a, "Escape").defaultPrevented).toBe(false);
		expect(heard).toEqual([["cancel", undefined]]);
	});

	it("does nothing while disabled", () => {
		const el = make({ disabled: "" });
		press(keyByLabel(el, "A"), "a");
		expect(el.value).toBe("");
	});
});

describe("driven by a game through press()", () => {
	type Driven = KeyboardElement & { press(key: string): boolean; cursor: boolean };

	it("enters ACE from arrows and Enter alone, with no DOM key events", () => {
		const el = make({ "max-length": "3" }) as Driven;
		const heard = listen(el, "input");
		keyByLabel(el, "A").focus();
		expect(el.press("Enter")).toBe(true);
		expect(el.press("ArrowRight")).toBe(true);
		expect(el.press("ArrowRight")).toBe(true);
		expect(el.press("Enter")).toBe(true);
		expect(el.press("ArrowRight")).toBe(true);
		expect(el.press("ArrowRight")).toBe(true);
		expect(el.press("Enter")).toBe(true);
		expect(el.value).toBe("ACE");
		expect(heard).toHaveLength(3);
		expect(stops(el)).toEqual(["E"]);
		expect(el.shadowRoot?.activeElement).toBe(keyByLabel(el, "E"));
	});

	it("walks the grid the way the arrow keys do, and answers false at a stopping edge", () => {
		const el = make() as Driven;
		expect(el.press("ArrowDown")).toBe(true);
		expect(stops(el)).toEqual(["K"]);
		expect(el.press("End")).toBe(true);
		expect(stops(el)).toEqual(["T"]);
		expect(el.press("ArrowRight")).toBe(false);
		expect(stops(el)).toEqual(["T"]);
		expect(el.press("PageDown")).toBe(false);
	});

	it("erases with Backspace, raises cancel on empty, and types a character the layout carries", () => {
		const el = make({ rows: "ABC", actions: "back,done" }) as Driven;
		const heard = listen(el, "cancel");
		expect(el.press("b")).toBe(true);
		expect(el.press("!")).toBe(false);
		expect(el.value).toBe("b");
		expect(el.press("Backspace")).toBe(true);
		expect(el.value).toBe("");
		expect(el.press("Escape")).toBe(true);
		expect(heard).toEqual([["cancel", undefined]]);
	});

	it("moves only the drawn cursor when focus is elsewhere, so a game keeps its own focus", () => {
		const outside = document.createElement("button");
		document.body.appendChild(outside);
		const el = make({ cursor: "", focusable: "false" }) as Driven;
		outside.focus();
		const cursorOn = (): string[] => keys(el).filter((key) => key.hasAttribute("data-cursor")).map((key) => key.textContent ?? "");
		expect(cursorOn()).toEqual(["A"]);
		expect(el.press("ArrowRight")).toBe(true);
		expect(cursorOn()).toEqual(["B"]);
		expect(document.activeElement).toBe(outside);
		expect(el.press("Enter")).toBe(true);
		expect(el.value).toBe("B");
		el.cursor = false;
		expect(cursorOn()).toEqual([]);
	});

	it("answers false on an unavailable key and while disabled", () => {
		const full = make({ "max-length": "1", value: "A" }) as Driven;
		expect(full.press("Enter")).toBe(false);
		expect(full.value).toBe("A");
		const off = make({ disabled: "" }) as Driven;
		expect(off.press("ArrowRight")).toBe(false);
		expect(off.press("Enter")).toBe(false);
		expect(off.value).toBe("");
	});
});

describe("a key of the consumer's own", () => {
	it("raises action with { id, value } and types nothing", () => {
		const el = make({ value: "AC", actions: '[{"id": "random", "label": "?"}]' });
		const heard = listen(el, "action", "input");
		tap(el, "?");
		expect(heard).toEqual([["action", { id: "random", value: "AC" }]]);
		expect(el.value).toBe("AC");
	});
});

describe("in a form", () => {
	it("reports its text as the form value", () => {
		const proto = HTMLElement.prototype as unknown as { attachInternals?: () => unknown };
		const original = proto.attachInternals;
		const posted: unknown[] = [];
		proto.attachInternals = () => ({ setFormValue: (value: unknown) => posted.push(value), setValidity() {}, states: new Set() });
		try {
			const el = make({ name: "player" });
			tap(el, "A");
			expect(posted.at(-1)).toBe("A");
		} finally {
			proto.attachInternals = original;
		}
	});
});

describe("resolution", () => {
	it("reads rows and actions from either form", () => {
		expect(parseKeyboardRows('["A B", "CD"]')).toEqual(["A B", "CD"]);
		expect(parseKeyboardRows("")).toEqual(["ABCDEFGHIJ", "KLMNOPQRST", "UVWXYZ", "1234567890"]);
		expect(parseKeyboardActions(null).map((a) => a.id)).toEqual(["shift", "space", "back", "done"]);
		expect(parseKeyboardActions("back, -")).toEqual([{ id: "back" }, { id: "-", text: "-" }]);
		expect(parseKeyboardActions([{ id: "done", label: "OK" }, 3, ""])).toEqual([{ id: "done", label: "OK" }]);
	});

	it("centers short rows and spreads the action row across the same width", () => {
		const { rows } = resolveKeyboard({ rows: ["ABCD", "EF"], actions: [{ id: "space" }, { id: "done" }], value: "", shift: false, maxLength: null, minLength: 0 });
		expect(rows[1]!.map((k) => k.col)).toEqual([1.5, 2.5]);
		expect(rows[2]!.map((k) => k.col.toFixed(3))).toEqual(["1.333", "3.333"]);
	});

	it("renders the same keys on the server", async () => {
		const resolved = resolveKeyboard({ rows: ["AB"], actions: [{ id: "done" }], value: "A", shift: false, maxLength: null, minLength: 2 });
		const html = await renderFragmentLight("keyboard", { rows: resolved.rows, value: "A", placeholder: "", size: "md", label: "Name", active: "r0c0", focusable: true, disabled: false });
		expect(html).toContain('data-key="r0c0"');
		expect(html).toContain('aria-label="Name"');
		expect(html).toContain('part="done disabled"');
		expect(html).toMatch(/data-readout[^>]*>A</);
	});
});
