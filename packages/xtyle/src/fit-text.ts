import { THEME_APPLY_EVENT } from "./dom.js";

/** What a {@link FitFallback} is handed: the text being fitted and the box it has to fit inside. */
export interface FitFallbackContext {
	target: HTMLElement;
	within: Element;
}

/**
 * A step that makes room for the text: crowd a sibling (mark the art `data-crowded` so its CSS shrinks
 * it), drop an icon, tighten a footer. Return a function that undoes it; every fit pass starts from the
 * box as it was, so a step is applied again only when the text still needs it.
 */
export type FitFallback = (context: FitFallbackContext) => void | (() => void);

/** Where a fit pass landed, handed to {@link FitTextOptions.onCrowded}. */
export interface FitResult {
	/** Whether the text fits its box. */
	fits: boolean;
	/** The scale the text was drawn at, as a fraction of its own size. */
	scale: number;
	/** The scale the box was drawn at; `1` unless the box stage ran. */
	withinScale: number;
	/** The index into `fallbacks` of the last fallback in effect, or `-1` when none was needed. */
	fallback: number;
}

/** Options for {@link fitText}. */
export interface FitTextOptions {
	/** The smallest scale the text may shrink to, as a fraction of its own size. Defaults to `0.6`. */
	min?: number;
	/** How far each step shrinks the scale, for the text and for the box. Defaults to `0.05`. */
	step?: number;
	/** The fixed box the text has to fit inside. Defaults to the target's parent element. */
	within?: Element;
	/**
	 * What to try, in order, once the text is at `min` and still overflows. A string replaces the text
	 * (a shorter name, an abbreviation), and the full text is kept as the target's `title` while it
	 * shows; a {@link FitFallback} makes room around the text. Strings replace each other, room-making
	 * steps add up, and the text is fitted again from full size after each one.
	 */
	fallbacks?: ReadonlyArray<string | FitFallback>;
	/**
	 * The smallest scale the box itself may shrink to once the fallbacks are spent, as a fraction of its
	 * own font size. Everything in the box sized in `em` comes down with it, and so does every xtyle
	 * `Text` in it (the box carries `--xtyle-fit`), so a fixed frame gives the text more room. Defaults
	 * to `1`, which leaves the box alone.
	 */
	withinMin?: number;
	/** Called when a fit pass ends with the text still overflowing, once each time it becomes crowded. */
	onCrowded?: (result: FitResult) => void;
	/**
	 * How a scale reaches the text. Defaults to an inline `font-size` of the target's own size times the
	 * scale; an element whose stylesheet already multiplies its size by a custom property passes a
	 * writer that sets that property instead, so the theme's type scale stays in charge.
	 */
	write?: (target: HTMLElement, scale: number) => void;
}

/** What {@link fitText} hands back: call it to stop, or call `refit()` after changing what the box holds. */
export interface FitTextHandle {
	(): void;
	/** Measures again on the next frame, for a change the observers can't see (a sibling's size). */
	refit(): void;
}

function overflows(box: Element): boolean {
	return box.scrollHeight > box.clientHeight + 0.5 || box.scrollWidth > box.clientWidth + 0.5;
}

function inlineFontSize(): (target: HTMLElement, scale: number) => void {
	let own: string | null = null;
	let base: number | null = null;
	return (target, scale) => {
		if (own === null) own = target.style.getPropertyValue("font-size");
		if (scale === 1 || base === null) {
			if (own) target.style.setProperty("font-size", own);
			else target.style.removeProperty("font-size");
			base = parseFloat(getComputedStyle(target).fontSize) || null;
		}
		if (scale !== 1 && base !== null) target.style.fontSize = `${base * scale}px`;
	};
}

function stepsDown(from: number, floor: number, step: number): number[] {
	const scales: number[] = [];
	for (let scale = from; scale - step >= floor - 1e-9; ) {
		scale = Math.round((scale - step) * 1000) / 1000;
		scales.push(scale);
	}
	return scales;
}

function textSwap(target: HTMLElement) {
	let parked: DocumentFragment | null = null;
	let shown: Text | null = null;
	let shownText = "";
	let titled = false;
	const untitle = (): void => {
		if (titled) target.removeAttribute("title");
		titled = false;
	};
	return {
		parked: (): DocumentFragment | null => parked,
		show(text: string): void {
			if (!parked) {
				parked = document.createDocumentFragment();
				parked.append(...Array.from(target.childNodes));
				if (!target.hasAttribute("title")) {
					target.setAttribute("title", (parked.textContent ?? "").trim());
					titled = true;
				}
			}
			shown = document.createTextNode(text);
			shownText = text;
			target.replaceChildren(shown);
		},
		restore(): void {
			if (!parked) return;
			const replaced = target.childNodes.length !== 1 || target.firstChild !== shown || shown?.data !== shownText;
			if (!replaced) target.replaceChildren(parked);
			parked = null;
			shown = null;
			untitle();
		},
	};
}

/**
 * Fit text to a fixed box, and keep it fitted. A pass runs in stages and stops at the first that fits:
 * the text shrinks in `step`s down to `min` of its own size; then each of `fallbacks` is tried in turn,
 * fitting the text again from full size after each; then the box shrinks down to `withinMin`; and if
 * nothing fits, `onCrowded` hears about it. Text that already fits is left alone.
 *
 * It measures again when the box or the text resizes, when the text changes, once the page's fonts have
 * loaded (a fit taken against a fallback face is wrong once the real one arrives), and when a theme is
 * applied. Returns a handle that stops watching and restores the text and the box when called.
 */
export function fitText(target: HTMLElement, options: FitTextOptions = {}): FitTextHandle {
	const min = Math.min(1, Math.max(0.05, options.min ?? 0.6));
	const step = Math.max(0.01, options.step ?? 0.05);
	const withinMin = Math.min(1, Math.max(0.05, options.withinMin ?? 1));
	const fallbacks = options.fallbacks ?? [];
	const write = options.write ?? inlineFontSize();
	const boxFontSize = inlineFontSize();
	const writeWithin = (bounds: HTMLElement, scale: number): void => {
		boxFontSize(bounds, scale);
		if (scale === 1) bounds.style.removeProperty("--xtyle-fit");
		else bounds.style.setProperty("--xtyle-fit", String(scale));
	};
	const box = (): Element | null => options.within ?? target.parentElement;
	const swap = textSwap(target);
	let undo: Array<() => void> = [];
	let shrunkBox: HTMLElement | null = null;
	let crowded = false;
	let frame = 0;
	let stopped = false;

	const reset = (): void => {
		for (const revert of undo.reverse()) revert();
		undo = [];
		swap.restore();
		if (shrunkBox) writeWithin(shrunkBox, 1);
		shrunkBox = null;
		write(target, 1);
	};

	const shrinkText = (bounds: Element): number => {
		let scale = 1;
		write(target, scale);
		for (const next of stepsDown(1, min, step)) {
			if (!overflows(bounds)) break;
			scale = next;
			write(target, scale);
		}
		return scale;
	};

	const run = (bounds: Element): FitResult => {
		let scale = shrinkText(bounds);
		let fallback = -1;
		for (let index = 0; index < fallbacks.length && overflows(bounds); index++) {
			const entry = fallbacks[index]!;
			if (typeof entry === "string") swap.show(entry);
			else {
				const revert = entry({ target, within: bounds });
				if (typeof revert === "function") undo.push(revert);
			}
			fallback = index;
			scale = shrinkText(bounds);
		}
		let withinScale = 1;
		if (overflows(bounds) && withinMin < 1 && bounds instanceof HTMLElement) {
			shrunkBox = bounds;
			for (const next of stepsDown(1, withinMin, step)) {
				if (!overflows(bounds)) break;
				withinScale = next;
				writeWithin(bounds, withinScale);
				write(target, Math.round(scale * withinScale * 1000) / 1000);
			}
		}
		return { fits: !overflows(bounds), scale, withinScale, fallback };
	};

	const watchText = typeof MutationObserver === "function" ? new MutationObserver(() => schedule()) : null;
	const watch = (): void => {
		if (!watchText) return;
		watchText.takeRecords();
		watchText.disconnect();
		const settings = { childList: true, subtree: true, characterData: true };
		watchText.observe(target, settings);
		const parked = swap.parked();
		if (parked) watchText.observe(parked, settings);
	};

	const fit = (): void => {
		frame = 0;
		const bounds = box();
		if (stopped || !bounds || !target.isConnected) return;
		reset();
		const result = run(bounds);
		watch();
		if (result.fits) crowded = false;
		else if (!crowded) {
			crowded = true;
			options.onCrowded?.(result);
		}
	};
	const schedule = (): void => {
		if (stopped || frame) return;
		frame = typeof requestAnimationFrame === "function" ? requestAnimationFrame(fit) : (fit(), 0);
	};

	const resize = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
	const bounds = box();
	if (bounds) resize?.observe(bounds);
	resize?.observe(target);
	const fonts = typeof document !== "undefined" ? document.fonts : undefined;
	fonts?.ready.then(schedule, () => {});
	fonts?.addEventListener?.("loadingdone", schedule);
	if (typeof document !== "undefined") document.addEventListener(THEME_APPLY_EVENT, schedule);
	watch();
	fit();

	const stop = (): void => {
		if (stopped) return;
		stopped = true;
		if (frame && typeof cancelAnimationFrame === "function") cancelAnimationFrame(frame);
		resize?.disconnect();
		watchText?.disconnect();
		fonts?.removeEventListener?.("loadingdone", schedule);
		if (typeof document !== "undefined") document.removeEventListener(THEME_APPLY_EVENT, schedule);
		reset();
	};
	return Object.assign(stop, { refit: schedule });
}
