// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import "../src/elements/field.js";
import { loadFill } from "../src/elements/fragment-host.js";
import { manifest, fragmentSources } from "../src/elements/fragments/field/source.generated.js";

type FieldElement = HTMLElement & { value: string };

beforeAll(async () => {
	await loadFill(manifest, fragmentSources);
});
afterEach(() => {
	document.body.innerHTML = "";
});

function make(): FieldElement {
	const el = document.createElement("xtyle-field") as FieldElement;
	el.setAttribute("label", "Command");
	document.body.appendChild(el);
	return el;
}

const inputOf = (el: HTMLElement): HTMLInputElement => (el.shadowRoot ?? el).querySelector("input") as HTMLInputElement;

describe("writing value on <xtyle-field>", () => {
	it("keeps the same input, and the focus in it", () => {
		const el = make();
		const input = inputOf(el);
		input.focus();
		el.value = "abc";
		expect(inputOf(el)).toBe(input);
		expect(input.value).toBe("abc");
		expect((el.shadowRoot ?? document).activeElement).toBe(input);
		el.value = "";
		expect(inputOf(el)).toBe(input);
		expect(input.value).toBe("");
	});

	it("reaches the input through the attribute too", () => {
		const el = make();
		const input = inputOf(el);
		el.setAttribute("value", "from attr");
		expect(inputOf(el)).toBe(input);
		expect(input.value).toBe("from attr");
	});
});
