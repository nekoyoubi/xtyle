// @vitest-environment happy-dom
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import "../src/elements/text.js";
import { loadFill } from "../src/elements/fragment-host.js";
import { manifest, fragmentSources } from "../src/elements/fragments/text/source.generated.js";
import type { FitResult } from "../src/fit-text.js";

beforeAll(async () => {
	await loadFill(manifest, fragmentSources);
});
afterEach(() => {
	document.body.innerHTML = "";
});

function framed(attrs: Record<string, string>, text: string, capacity = 100): { frame: HTMLElement; el: HTMLElement } {
	const frame = document.createElement("div");
	const inner = document.createElement("div");
	frame.append(inner);
	const el = document.createElement("xtyle-text");
	for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
	el.textContent = text;
	inner.append(el);
	const scale = (): number => Number.parseFloat(el.style.getPropertyValue("--xtyle-fit")) || 1;
	for (const box of [frame, inner]) {
		Object.defineProperty(box, "clientHeight", { get: () => capacity });
		Object.defineProperty(box, "clientWidth", { get: () => 100 });
		Object.defineProperty(box, "scrollWidth", { get: () => 100 });
		Object.defineProperty(box, "scrollHeight", { get: () => scale() * (el.textContent ?? "").length });
	}
	return { frame, el };
}

describe("<xtyle-text fit>", () => {
	it("tries fit-fallbacks once the floor is reached", () => {
		const { frame, el } = framed({ fit: "shrink", "fit-min": "0.5", "fit-step": "0.1", "fit-fallbacks": '["Warden"]' }, "x".repeat(300));
		document.body.append(frame);
		expect(el.textContent).toBe("Warden");
		expect(el.getAttribute("title")).toBe("x".repeat(300));
		expect((el as HTMLElement & { fitFallbacks: string[] }).fitFallbacks).toEqual(["Warden"]);
	});

	it("shrinks the fit-within box and fires crowded when nothing fits", () => {
		const { frame, el } = framed(
			{ fit: "shrink", "fit-min": "0.5", "fit-step": "0.1", "fit-within": ".card", "fit-within-min": "0.8" },
			"x".repeat(400),
		);
		frame.className = "card";
		const results: FitResult[] = [];
		el.addEventListener("crowded", (event) => results.push((event as CustomEvent<FitResult>).detail));
		document.body.append(frame);
		expect(frame.style.getPropertyValue("--xtyle-fit")).toBe("0.8");
		expect(el.style.getPropertyValue("--xtyle-fit")).toBe("0.4");
		expect(results).toEqual([{ fits: false, scale: 0.5, withinScale: 0.8, fallback: -1 }]);
	});

	it("restores the text and the box when fit is turned off", () => {
		const { frame, el } = framed(
			{ fit: "shrink", "fit-min": "0.5", "fit-step": "0.1", "fit-fallbacks": '["Warden"]', "fit-within-min": "0.8" },
			"x".repeat(300),
		);
		document.body.append(frame);
		el.setAttribute("fit", "none");
		expect(el.textContent).toBe("x".repeat(300));
		expect(el.hasAttribute("title")).toBe(false);
		expect(el.style.getPropertyValue("--xtyle-fit")).toBe("");
	});

	it("ignores a fit-fallbacks attribute that is not a JSON array of strings", () => {
		const el = document.createElement("xtyle-text") as HTMLElement & { fitFallbacks: string[] };
		el.setAttribute("fit-fallbacks", "Warden|W.");
		expect(el.fitFallbacks).toEqual([]);
		el.fitFallbacks = ["A", "B"];
		expect(el.getAttribute("fit-fallbacks")).toBe('["A","B"]');
	});
});
