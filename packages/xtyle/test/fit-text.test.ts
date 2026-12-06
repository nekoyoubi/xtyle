// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { fitText } from "../src/fit-text.js";
import { settle as nextFrame } from "./settle.js";

afterEach(() => {
	document.body.innerHTML = "";
});

function box(capacity: number): { box: HTMLElement; text: HTMLElement; setLength: (n: number) => void } {
	const outer = document.createElement("div");
	const text = document.createElement("span");
	outer.append(text);
	document.body.append(outer);
	let length = 0;
	const size = (): number => (Number.parseFloat(text.style.getPropertyValue("--fit")) || 1) * length;
	Object.defineProperty(outer, "clientHeight", { get: () => capacity });
	Object.defineProperty(outer, "clientWidth", { get: () => 100 });
	Object.defineProperty(outer, "scrollWidth", { get: () => 100 });
	Object.defineProperty(outer, "scrollHeight", { get: () => size() });
	return { box: outer, text, setLength: (n) => (length = n) };
}

function sized(capacity: number): { outer: HTMLElement; text: HTMLElement; room: { extra: number } } {
	const outer = document.createElement("div");
	const text = document.createElement("span");
	outer.append(text);
	document.body.append(outer);
	const room = { extra: 0 };
	const scale = (): number => Number.parseFloat(text.style.getPropertyValue("--fit")) || 1;
	Object.defineProperty(outer, "clientHeight", { get: () => capacity + room.extra });
	Object.defineProperty(outer, "clientWidth", { get: () => 100 });
	Object.defineProperty(outer, "scrollWidth", { get: () => 100 });
	Object.defineProperty(outer, "scrollHeight", { get: () => scale() * (text.textContent ?? "").length });
	return { outer, text, room };
}

const write = (target: HTMLElement, scale: number): void => {
	if (scale === 1) target.style.removeProperty("--fit");
	else target.style.setProperty("--fit", String(scale));
};

describe("fitText", () => {
	it("leaves text that already fits at full size", () => {
		const { text, setLength } = box(100);
		setLength(80);
		fitText(text, { write });
		expect(text.style.getPropertyValue("--fit")).toBe("");
	});

	it("steps the scale down until the text fits", () => {
		const { text, setLength } = box(100);
		setLength(125);
		fitText(text, { write });
		expect(Number(text.style.getPropertyValue("--fit"))).toBe(0.8);
	});

	it("stops at the floor rather than shrinking past it", () => {
		const { text, setLength } = box(100);
		setLength(400);
		fitText(text, { write, min: 0.5, step: 0.1 });
		expect(Number(text.style.getPropertyValue("--fit"))).toBe(0.5);
	});

	it("restores the text's own size when it stops", () => {
		const { text, setLength } = box(100);
		setLength(200);
		const stop = fitText(text, { write });
		stop();
		expect(text.style.getPropertyValue("--fit")).toBe("");
	});

	it("tries each fallback string in turn and keeps the full text as the title", () => {
		const { text } = sized(100);
		text.textContent = "x".repeat(300);
		fitText(text, { write, min: 0.5, step: 0.1, fallbacks: ["y".repeat(250), "z".repeat(90)] });
		expect(text.textContent).toBe("z".repeat(90));
		expect(text.getAttribute("title")).toBe("x".repeat(300));
		expect(text.style.getPropertyValue("--fit")).toBe("");
	});

	it("stops at the first fallback that fits, shrinking it if it must", () => {
		const { text } = sized(100);
		text.textContent = "x".repeat(300);
		fitText(text, { write, min: 0.5, step: 0.1, fallbacks: ["y".repeat(160), "z".repeat(10)] });
		expect(text.textContent).toBe("y".repeat(160));
		expect(Number(text.style.getPropertyValue("--fit"))).toBe(0.6);
	});

	it("puts the original nodes back, not copies, when it stops", () => {
		const { text } = sized(100);
		const original = document.createTextNode("x".repeat(300));
		text.append(original);
		const stop = fitText(text, { write, min: 0.5, step: 0.1, fallbacks: ["short"] });
		expect(text.textContent).toBe("short");
		stop();
		expect(text.firstChild).toBe(original);
		expect(text.hasAttribute("title")).toBe(false);
	});

	it("takes new text written over a fallback as the text to fit", async () => {
		const { text } = sized(100);
		text.textContent = "x".repeat(300);
		fitText(text, { write, min: 0.5, step: 0.1, fallbacks: ["short"] });
		text.textContent = "fresh";
		await nextFrame();
		expect(text.textContent).toBe("fresh");
		expect(text.hasAttribute("title")).toBe(false);
	});

	it("leaves a title the author set alone", () => {
		const { text } = sized(100);
		text.textContent = "x".repeat(300);
		text.title = "Mine";
		const stop = fitText(text, { write, min: 0.5, step: 0.1, fallbacks: ["short"] });
		expect(text.title).toBe("Mine");
		stop();
		expect(text.title).toBe("Mine");
	});

	it("makes room with a function fallback and undoes it when the text fits on its own", () => {
		const { text, room } = sized(100);
		text.textContent = "x".repeat(150);
		let undone = 0;
		const handle = fitText(text, {
			write,
			min: 0.8,
			step: 0.1,
			fallbacks: [
				({ within }) => {
					room.extra = 60;
					within.setAttribute("data-crowded", "");
					return () => {
						undone++;
						room.extra = 0;
						within.removeAttribute("data-crowded");
					};
				},
			],
		});
		expect(text.parentElement!.hasAttribute("data-crowded")).toBe(true);
		expect(text.style.getPropertyValue("--fit")).toBe("");
		text.textContent = "x".repeat(50);
		handle.refit();
		return nextFrame().then(() => {
			expect(undone).toBe(1);
			expect(text.parentElement!.hasAttribute("data-crowded")).toBe(false);
		});
	});

	it("shrinks the box once the text and its fallbacks are spent, and scales the text with it", () => {
		const { text, outer } = sized(100);
		text.textContent = "x".repeat(250);
		fitText(text, { write, min: 0.5, step: 0.1, withinMin: 0.7 });
		expect(outer.style.getPropertyValue("--xtyle-fit")).toBe("0.8");
		expect(Number(text.style.getPropertyValue("--fit"))).toBe(0.4);
	});

	it("leaves the box alone by default", () => {
		const { text, outer } = sized(100);
		text.textContent = "x".repeat(250);
		fitText(text, { write, min: 0.5, step: 0.1 });
		expect(outer.style.getPropertyValue("--xtyle-fit")).toBe("");
		expect(outer.style.fontSize).toBe("");
	});

	it("reports a crowded fit once each time it becomes crowded", async () => {
		const { text } = sized(100);
		text.textContent = "x".repeat(400);
		const results: unknown[] = [];
		const handle = fitText(text, { write, min: 0.5, step: 0.1, fallbacks: ["y".repeat(300)], withinMin: 0.8, onCrowded: (r) => results.push(r) });
		expect(results).toEqual([{ fits: false, scale: 0.5, withinScale: 0.8, fallback: 0 }]);
		handle.refit();
		await nextFrame();
		expect(results).toHaveLength(1);
		text.textContent = "x".repeat(10);
		await nextFrame();
		text.textContent = "x".repeat(400);
		await nextFrame();
		expect(results).toHaveLength(2);
	});

	it("shrinks an inline font-size by default, from the text's own computed size", () => {
		const outer = document.createElement("div");
		const text = document.createElement("span");
		text.style.fontSize = "";
		outer.append(text);
		document.body.append(outer);
		Object.defineProperty(outer, "clientHeight", { get: () => 10 });
		Object.defineProperty(outer, "clientWidth", { get: () => 100 });
		Object.defineProperty(outer, "scrollWidth", { get: () => 100 });
		Object.defineProperty(outer, "scrollHeight", { get: () => (text.style.fontSize ? 10 : 20) });
		fitText(text);
		expect(text.style.fontSize).toMatch(/px$/);
	});
});
