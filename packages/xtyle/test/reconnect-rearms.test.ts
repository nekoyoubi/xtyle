// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import "../src/elements/statusbar.js";
import { loadFill } from "../src/elements/fragment-host.js";
import { manifest, fragmentSources } from "../src/elements/fragments/statusbar/source.generated.js";
import { settle } from "./settle.js";

beforeAll(async () => {
	await loadFill(manifest, fragmentSources);
});
afterEach(() => {
	document.body.innerHTML = "";
});

const observerOf = (el: HTMLElement): unknown => (el as unknown as { observer: unknown }).observer;

describe("an element moved in the DOM", () => {
	it("re-arms a collapsing statusbar's observer on reconnect", async () => {
		const bar = document.createElement("xtyle-statusbar");
		bar.setAttribute("overflow", "collapse");
		bar.innerHTML = '<span class="xtyle-statusbar__item">One</span><span class="xtyle-statusbar__item">Two</span>';
		document.body.appendChild(bar);
		await settle();
		expect(observerOf(bar)).not.toBeNull();

		bar.remove();
		expect(observerOf(bar)).toBeNull();

		const elsewhere = document.createElement("section");
		document.body.appendChild(elsewhere);
		elsewhere.appendChild(bar);
		await settle();
		expect(observerOf(bar)).not.toBeNull();
	});
});
