// @vitest-environment happy-dom
import { build } from "esbuild";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { wireCarousels, wireDialogs, wireLightboxes, openStaticDialog, closeStaticDialog } from "../src/static-controllers/index.js";

const SRC_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const unwire: Array<() => void> = [];

afterEach(() => {
	while (unwire.length) unwire.pop()!();
	document.body.innerHTML = "";
	vi.useRealTimers();
});

function staticDialog(id: string, extra = ""): HTMLElement {
	document.body.insertAdjacentHTML(
		"beforeend",
		`<xtyle-dialog id="${id}" label="Settings"${extra}><span data-root data-dialog><dialog class="xtyle-dialog" part="dialog" aria-label="Settings">` +
			`<header class="xtyle-dialog__header"><button type="button" class="xtyle-dialog__close" aria-label="Close">x</button></header>` +
			`<div class="xtyle-dialog__body"><button type="button" data-xtyle-dialog-close>Done</button></div></dialog></span></xtyle-dialog>`,
	);
	return document.getElementById(id)!;
}

describe("wireDialogs", () => {
	it("opens from a trigger and closes from the close button, reporting why", () => {
		const host = staticDialog("settings");
		document.body.insertAdjacentHTML("beforeend", `<button data-xtyle-dialog-open="settings">Open</button>`);
		unwire.push(wireDialogs());
		const closed = vi.fn();
		host.addEventListener("close", (event) => closed((event as CustomEvent).detail.reason));

		document.querySelector<HTMLButtonElement>("[data-xtyle-dialog-open]")!.click();
		expect(host.querySelector("dialog")!.open).toBe(true);
		expect(host.hasAttribute("open")).toBe(true);

		host.querySelector<HTMLButtonElement>(".xtyle-dialog__close")!.click();
		expect(host.querySelector("dialog")!.open).toBe(false);
		expect(host.hasAttribute("open")).toBe(false);
		expect(closed).toHaveBeenCalledWith("dismiss");
	});

	it("closes on a press of the backdrop and on any [data-xtyle-dialog-close]", () => {
		const host = staticDialog("a");
		unwire.push(wireDialogs());
		const reasons: string[] = [];
		host.addEventListener("close", (event) => reasons.push((event as CustomEvent).detail.reason));

		openStaticDialog(host);
		host.querySelector("dialog")!.click();
		openStaticDialog(host);
		host.querySelector<HTMLButtonElement>("[data-xtyle-dialog-close]")!.click();
		expect(reasons).toEqual(["backdrop", "api"]);
	});

	it("opens a host rendered with `open`, and follows the attribute afterwards", async () => {
		const host = staticDialog("b", " open");
		unwire.push(wireDialogs());
		expect(host.querySelector("dialog")!.open).toBe(true);
		closeStaticDialog(host);
		expect(host.hasAttribute("open")).toBe(false);
		host.setAttribute("open", "");
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(host.querySelector("dialog")!.open).toBe(true);
	});

	it("wires a root once however many components ask", () => {
		const host = staticDialog("c");
		document.body.insertAdjacentHTML("beforeend", `<button data-xtyle-dialog-open="c">Open</button>`);
		const first = wireDialogs();
		const second = wireDialogs();
		unwire.push(first);
		expect(second).toBe(first);
		const opened = vi.spyOn(host.querySelector("dialog")!, "showModal");
		document.querySelector<HTMLButtonElement>("[data-xtyle-dialog-open]")!.click();
		expect(opened).toHaveBeenCalledTimes(1);
	});
});

describe("wireLightboxes", () => {
	function viewer(): HTMLElement {
		document.body.insertAdjacentHTML(
			"beforeend",
			`<xtyle-dialog class="xtyle-lightbox" data-xtyle-lightbox-viewer><span data-root data-dialog><dialog class="xtyle-dialog">` +
				`<div class="xtyle-dialog__body"><img class="xtyle-image__full" alt="" /></div>` +
				`<footer class="xtyle-dialog__footer"><figcaption class="xtyle-image__lightbox-caption" hidden></figcaption></footer></dialog></span></xtyle-dialog>`,
		);
		return document.querySelector<HTMLElement>("[data-xtyle-lightbox-viewer]")!;
	}

	it("opens the viewer on a trigger's image, with its caption", () => {
		const view = viewer();
		document.body.insertAdjacentHTML(
			"beforeend",
			`<figure data-xtyle-lightbox data-lightbox-caption="Dusk"><img src="/thumb.jpg" alt="A skyline" data-lightbox-src="/full.jpg" /></figure>`,
		);
		unwire.push(wireLightboxes());
		const trigger = document.querySelector<HTMLElement>("figure")!;
		expect(trigger.getAttribute("role")).toBe("button");
		expect(trigger.getAttribute("aria-label")).toBe("View image: A skyline");

		trigger.querySelector("img")!.click();
		const full = view.querySelector<HTMLImageElement>(".xtyle-image__full")!;
		expect(full.getAttribute("src")).toMatch(/\/thumb\.jpg$/);
		expect(full.getAttribute("alt")).toBe("A skyline");
		expect(view.querySelector<HTMLElement>(".xtyle-image__lightbox-caption")!.hidden).toBe(false);
		expect(view.querySelector("dialog")!.open).toBe(true);
	});

	it("opens from the keyboard on a promoted trigger", () => {
		const view = viewer();
		document.body.insertAdjacentHTML("beforeend", `<img data-xtyle-lightbox src="/a.jpg" alt="" />`);
		unwire.push(wireLightboxes());
		document.querySelector("img[data-xtyle-lightbox]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
		expect(view.querySelector("dialog")!.open).toBe(true);
	});
});

async function staticCarouselMarkup(attrs = "", slides = 3, play = false): Promise<string> {
	const { renderFragmentLight, staticFillPlan, fillPlanScript, carouselStateKey } = await import("../src/elements/fragment-ssr.js");
	const loop = /\sloop\b/.test(attrs);
	const bindings = { slideCount: slides, index: 0, controls: "bar", dots: true, showPlay: play, playing: true, loop, label: "Gallery", direction: "right" };
	const light = await renderFragmentLight("carousel", bindings);
	const states = Object.fromEntries(
		Array.from({ length: slides }, (_, index) => (play ? [true, false] : [true]).map((playing) => [carouselStateKey(index, playing), { ...bindings, index, playing }])).flat(),
	);
	const plan = fillPlanScript(await staticFillPlan("carousel", states, light));
	const body = Array.from({ length: slides }, (_, i) => `<div>Slide ${i + 1}</div>`).join("");
	return `<xtyle-carousel label="Gallery"${attrs}>${light.replace("<slot></slot>", body)}${plan}</xtyle-carousel>`;
}

async function staticCarousel(attrs = "", slides = 3, play = false): Promise<HTMLElement> {
	document.body.insertAdjacentHTML("beforeend", await staticCarouselMarkup(attrs, slides, play));
	return document.querySelector<HTMLElement>("xtyle-carousel:last-of-type")!;
}

describe("wireCarousels", () => {
	it("enhances the host and decorates its slides", async () => {
		const host = await staticCarousel();
		unwire.push(wireCarousels());
		expect(host.hasAttribute("data-enhanced")).toBe(true);
		expect(host.getAttribute("role")).toBe("region");
		const slides = host.querySelectorAll(".xtyle-carousel__slide");
		expect(slides).toHaveLength(3);
		expect(slides[1]!.getAttribute("aria-label")).toBe("2 of 3");
	});

	it("pages with the arrows and the dots through the fill's own plan, and holds the edges without `loop`", async () => {
		const host = await staticCarousel();
		unwire.push(wireCarousels());
		const next = host.querySelector<HTMLButtonElement>("[data-next]")!;
		const prev = host.querySelector<HTMLButtonElement>("[data-prev]")!;
		const dot = (i: number) => host.querySelector<HTMLElement>(`[data-index="${i}"]`)!;

		next.click();
		expect(dot(1).getAttribute("aria-selected")).toBe("true");
		expect(prev.disabled).toBe(false);
		dot(2).click();
		expect(dot(2).classList.contains("is-active")).toBe(true);
		expect(next.disabled).toBe(true);
		expect(host.querySelector(".xtyle-carousel__live")!.textContent).toBe("Slide 3 of 3");
	});

	it("wraps with `loop` and pages from the keyboard", async () => {
		const host = await staticCarousel(" loop");
		unwire.push(wireCarousels());
		host.querySelector<HTMLElement>("[data-track]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
		expect(host.querySelector(`[data-index="2"]`)!.getAttribute("aria-selected")).toBe("true");
	});

	it("autoplays, pauses on hover, and repaints the play toggle from the fill's update ops", async () => {
		const host = await staticCarousel(' autoplay interval="1000"', 3, true);
		vi.useFakeTimers();
		unwire.push(wireCarousels());
		vi.advanceTimersByTime(1000);
		expect(host.querySelector(`[data-index="1"]`)!.getAttribute("aria-selected")).toBe("true");

		host.dispatchEvent(new Event("pointerenter"));
		vi.advanceTimersByTime(3000);
		expect(host.querySelector(`[data-index="1"]`)!.getAttribute("aria-selected")).toBe("true");
		host.dispatchEvent(new Event("pointerleave"));

		const play = host.querySelector<HTMLButtonElement>("[data-play]")!;
		const pausedGlyph = play.innerHTML;
		play.click();
		expect(play.getAttribute("aria-label")).toBe("Play automatic slideshow");
		expect(play.innerHTML).not.toBe(pausedGlyph);
		vi.advanceTimersByTime(5000);
		expect(host.querySelector(`[data-index="1"]`)!.getAttribute("aria-selected")).toBe("true");
	});

	it("wires a carousel that arrives after the first pass", async () => {
		unwire.push(wireCarousels());
		const markup = await staticCarouselMarkup();
		document.body.insertAdjacentHTML("beforeend", markup);
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(document.querySelector("xtyle-carousel")!.hasAttribute("data-enhanced")).toBe(true);
	});

	it("leaves an already-enhanced carousel to whatever enhanced it", async () => {
		const host = await staticCarousel();
		host.setAttribute("data-enhanced", "");
		unwire.push(wireCarousels());
		expect(host.querySelector(".xtyle-carousel__slide")).toBeNull();
	});
});

describe("staticFillPlan", () => {
	it("records the carousel fill's update ops per state and each handler's answer per node", async () => {
		const { renderFragmentLight, staticFillPlan } = await import("../src/elements/fragment-ssr.js");
		const bindings = { slideCount: 2, index: 0, controls: "bar", dots: true, showPlay: false, playing: true, loop: false, label: "G", direction: "right" };
		const light = await renderFragmentLight("carousel", bindings);
		const plan = await staticFillPlan("carousel", { "0:1": bindings, "1:1": { ...bindings, index: 1 } }, light);
		expect(Object.keys(plan.states)).toEqual(["0:1", "1:1"]);
		expect(plan.states["0:1"]).not.toEqual(plan.states["1:1"]);
		const dots = plan.handlers.find((handler) => Object.values(handler.intents).some((intent) => intent.select !== undefined))!;
		expect(Object.values(dots.intents).map((intent) => intent.select)).toEqual(["0", "1"]);
		const next = plan.handlers.find((handler) => Object.values(handler.intents).some((intent) => intent.nudge === 1));
		expect(next).toBeDefined();
	});
});

describe("wireSchemeToggles", () => {
	it("wires a root once, so a toggle flips once per click however many callers ask", async () => {
		const { wireSchemeToggles, documentScheme } = await import("../src/scheme.js");
		document.body.insertAdjacentHTML("beforeend", `<xtyle-scheme-toggle><button>toggle</button></xtyle-scheme-toggle>`);
		unwire.push(wireSchemeToggles(), wireSchemeToggles());
		const before = documentScheme();
		document.querySelector<HTMLButtonElement>("xtyle-scheme-toggle button")!.click();
		expect(documentScheme()).not.toBe(before);
	});
});

describe("@xtyle/core/static-controllers", () => {
	it("bundles small, with nothing of the element runtime or the sandbox", async () => {
		const result = await build({
			entryPoints: [join(SRC_DIR, "static-controllers", "index.ts")],
			bundle: true,
			minify: true,
			format: "esm",
			write: false,
			metafile: true,
			logLevel: "silent",
		});
		const bytes = result.outputFiles[0]?.contents.byteLength ?? Infinity;
		expect(bytes).toBeLessThan(14 * 1024);
		const inputs = Object.keys(result.metafile.inputs);
		expect(inputs.filter((path) => /elements(?!\/fragments\/[\w-]+\/mod\.manifest\.json$)|sandbox|quickjs|xript/i.test(path))).toEqual([]);
	});
});
