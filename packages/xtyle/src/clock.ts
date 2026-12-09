import { deriveInScheme } from "./derivation.js";
import { LayeredRegistry } from "./layered-registry.js";
import { emitCss } from "./emit/css.js";
import type { Algorithm, DeriveOptions, Knobs, LiveKnobSource, Scheme } from "./types.js";

export { deriveInScheme };

/** The knob value that asks for a live source instead of a fixed one, as in `knobs='{"hour":"live"}'`. */
export const LIVE_KNOB_VALUE = "live";

/** How often a followed clock re-derives unless told otherwise: five minutes. */
export const LIVE_INTERVAL_MS = 5 * 60 * 1000;

/** How a live source reads its value at a moment. */
export type LiveSourceRead = (now: Date) => number;

const liveSources = new LayeredRegistry<{ name: string; read: LiveSourceRead }>([{ name: "hour", read: (now) => now.getHours() + now.getMinutes() / 60 }]);
const warnedSources = new Set<string>();

/**
 * Add a live source a knob can declare it follows, as in `live: "dayOfYear"`. Last-wins on the name, so
 * naming `hour` replaces the built-in until its owner is unregistered.
 */
export function registerLiveSource(name: string, read: LiveSourceRead, options: { owner?: string } = {}): void {
	liveSources.set({ name, read }, options.owner);
	warnedSources.delete(name);
}

/** Drop every live source `owner` registered, restoring whatever each displaced. Answers the names it dropped. */
export function unregisterLiveSources(owner: string): string[] {
	return liveSources.deleteOwner(owner);
}

/** The live sources registered now, by name. */
export function liveSourceNames(): string[] {
	return liveSources.values().map((source) => source.name);
}

/** The value a live source reads at `now`, or `undefined` when no source by that name is registered or it read no number. */
export function liveValue(source: LiveKnobSource, now: Date = new Date()): number | undefined {
	const value = liveSources.get(source)?.read(now);
	return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function knownSource(source: LiveKnobSource, algorithm: Algorithm): boolean {
	if (liveSources.has(source)) return true;
	if (!warnedSources.has(source)) {
		warnedSources.add(source);
		console.warn(`xtyle: ${algorithm.id} declares a knob that follows the live source "${source}", but no source by that name is registered, so the knob keeps its value`);
	}
	return false;
}

/**
 * The knobs of `algorithm` that `knobs` leaves to a live source: every knob whose spec declares a
 * registered `live` source and whose value is `"live"`, or, with `unsetToo`, absent. A number the caller
 * pinned always stands.
 */
export function liveKnobs(algorithm: Algorithm, knobs: Knobs = {}, unsetToo = false): Map<string, LiveKnobSource> {
	const out = new Map<string, LiveKnobSource>();
	const given = knobs as Record<string, unknown>;
	for (const spec of algorithm.knobSpecs) {
		if (!spec.live) continue;
		const value = given[spec.name];
		if ((value === LIVE_KNOB_VALUE || (unsetToo && value === undefined)) && knownSource(spec.live, algorithm)) out.set(spec.name, spec.live);
	}
	return out;
}

/** `knobs` with each live knob in `live` set to what its source reads at `now`, and a `"live"` nothing can feed left to the knob's default. */
export function withLiveKnobs(knobs: Knobs = {}, live: Map<string, LiveKnobSource>, now: Date = new Date()): Knobs {
	const next: Record<string, unknown> = { ...knobs };
	for (const [name, value] of Object.entries(next)) if (value === LIVE_KNOB_VALUE && !live.has(name)) delete next[name];
	for (const [name, source] of live) {
		const value = liveValue(source, now);
		if (value === undefined) delete next[name];
		else next[name] = value;
	}
	return next as Knobs;
}

/**
 * Calls `tick` every `interval` milliseconds, and at once whenever the tab comes back into view.
 *
 * @returns a function that stops the ticking
 */
export function onClockTick(tick: () => void, interval: number = LIVE_INTERVAL_MS): () => void {
	const onVisible = (): void => {
		if (document.visibilityState === "visible") tick();
	};
	const timer = window.setInterval(tick, interval);
	document.addEventListener("visibilitychange", onVisible);
	return () => {
		window.clearInterval(timer);
		document.removeEventListener("visibilitychange", onVisible);
	};
}

/** What {@link followClock} derives: an algorithm and the inputs `derive` takes. */
export interface ClockRecipe extends DeriveOptions {
	algorithm: Algorithm;
}

/** Where and how often {@link followClock} writes. */
export interface FollowClockOptions {
	/**
	 * The selector each scheme's tokens land under. Defaults to dark on `:root` and light on
	 * `:root[data-scheme="light"]`, the attribute a scheme toggle drives.
	 */
	schemes?: Partial<Record<Scheme, string>>;
	/**
	 * The `<style>` element to write into. Defaults to one appended to the document head, after whatever
	 * static sheet the page already carries, so the live tokens win the cascade over the built ones.
	 */
	style?: HTMLStyleElement;
	/** How often to re-derive, in milliseconds. Defaults to {@link LIVE_INTERVAL_MS}. */
	interval?: number;
	/** The clock to read. Defaults to the real one; a test or a preview passes its own. */
	now?: () => Date;
}

/** The sheet {@link followClock} writes for one moment, without touching the document. */
export function clockSheet(recipe: ClockRecipe, options: Pick<FollowClockOptions, "schemes" | "now"> = {}): string {
	const { algorithm, ...opts } = recipe;
	const live = liveKnobs(algorithm, opts.knobs, true);
	const knobs = withLiveKnobs(opts.knobs, live, options.now?.() ?? new Date());
	const selectors = options.schemes ?? { dark: ":root", light: ':root[data-scheme="light"]' };
	return (Object.entries(selectors) as [Scheme, string][])
		.map(([scheme, selector]) => emitCss(deriveInScheme(algorithm, { ...opts, knobs }, scheme), { selector }))
		.join("");
}

/**
 * Keep a page's theme on the clock. Every knob the algorithm declares `live` (nxi-nite's `hour`, or any
 * algorithm's own) is fed what its source reads now, unless the recipe pins it to a number; the result is
 * derived for each scheme and written to one `<style>`. It re-derives on `interval`, and at once whenever
 * the tab comes back into view, so a page left open overnight wakes up on the right hour.
 *
 * Built for a static site: derive the sheet at build time, ship it, and call this to keep it moving. It
 * needs only the engine and the one algorithm passed in, never the element runtime or the sandbox.
 *
 * @returns a function that stops following and removes a `<style>` it created
 */
export function followClock(recipe: ClockRecipe, options: FollowClockOptions = {}): () => void {
	if (typeof document === "undefined") return () => {};
	if (liveKnobs(recipe.algorithm, recipe.knobs, true).size === 0) {
		console.warn(`xtyle: followClock has nothing to follow; ${recipe.algorithm.id} declares no live knob, or every one is pinned`);
		return () => {};
	}
	const owned = !options.style;
	const style = options.style ?? document.head.appendChild(Object.assign(document.createElement("style"), { id: "xtyle-clock" }));
	const write = (): void => {
		style.textContent = clockSheet(recipe, options);
	};
	write();
	const stop = onClockTick(write, options.interval);
	return () => {
		stop();
		if (owned) style.remove();
	};
}
