import { LayeredRegistry } from "../layered-registry.js";

/** The states a worn frame can draw differently in. */
export const FRAME_STATES = ["hover", "pressed", "focus", "disabled"] as const;
export type FrameState = (typeof FRAME_STATES)[number];

/** A frame's parameters: whatever its kind declares (`corners`, `lineWidth`, `src`, `slice`, …). */
export type ThemeFrameParams = Record<string, unknown>;

/**
 * One named frame in a theme: a kind and its parameters, and where it is worn. The shape is a superset of a theme
 * pack's `frames.json` entry, so a pack's file loads unchanged.
 */
export interface ThemeFrame extends ThemeFrameParams {
	/** The frame kind that draws it. Left out, a frame with a `src` is `slice`. */
	kind?: string;
	/** Godot theme items this frame skins, each `"Type/item"` (`"Button/hover"`, `"PanelContainer/panel"`). */
	skins?: string[];
	/**
	 * The xtyle components this frame dresses, each a component id with an optional state (`"button"`,
	 * `"button:hover"`, `"panel"`, `"card"`, `"dialog"`), the web's counterpart of `skins`.
	 */
	targets?: string[];
	/** How it draws in a state when it is worn by name (`frame="outlined"`): another frame's name, or parameters laid over this one's. */
	states?: Partial<Record<FrameState, string | ThemeFrameParams>>;
}

/** A theme's frames, by name. */
export type ThemeFrames = Record<string, ThemeFrame>;

const RESERVED = new Set(["kind", "skins", "targets", "states"]);

/** The kind a frame names, or `slice` for one with a `src` and no kind. Null when it names neither. */
export function themeFrameKind(frame: ThemeFrame): string | null {
	if (typeof frame.kind === "string" && frame.kind !== "") return frame.kind;
	return typeof frame.src === "string" && frame.src !== "" ? "slice" : null;
}

/** A frame's parameters: everything but its kind, skins, targets and states. */
export function themeFrameParams(frame: ThemeFrameParams): ThemeFrameParams {
	return Object.fromEntries(Object.entries(frame).filter(([key]) => !RESERVED.has(key)));
}

/** A frame resolved for wearing: its name, its kind, and its parameters. */
export interface WornFrame {
	name: string;
	kind: string;
	params: ThemeFrameParams;
	frame: ThemeFrame;
}

/** Splits a target into its component and state: `"button:hover"` → `["button", "hover"]`. */
export function frameTarget(target: string): [component: string, state: FrameState | null] {
	const [component = "", state = ""] = target.trim().split(":");
	return [component, (FRAME_STATES as readonly string[]).includes(state) ? (state as FrameState) : null];
}

interface Entry {
	name: string;
	frame: ThemeFrame;
}

const frames = new LayeredRegistry<Entry>();
const listeners = new Set<() => void>();

function changed(): void {
	for (const listener of listeners) listener();
}

/** Options for {@link registerFrames}. */
export interface FrameRegistrationOptions {
	/** Who the frames belong to, so {@link unregisterFrames} takes them back and restores what each displaced. */
	owner?: string;
	/** What a relative `src` resolves against: the theme's own URL, typically. */
	base?: string | URL;
}

function resolveSrc(src: unknown, base: string | URL | undefined): unknown {
	if (typeof src !== "string" || base === undefined) return src;
	const trimmed = src.trim();
	if (trimmed.startsWith("<") || /^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return src;
	try {
		return new URL(trimmed, base).href;
	} catch {
		return src;
	}
}

function withBase(frame: ThemeFrame, base: string | URL | undefined): ThemeFrame {
	if (base === undefined) return frame;
	const states = frame.states
		? Object.fromEntries(Object.entries(frame.states).map(([state, value]) => [state, typeof value === "object" && value ? { ...value, src: resolveSrc(value.src, base) } : value]))
		: undefined;
	return { ...frame, ...(frame.src !== undefined ? { src: resolveSrc(frame.src, base) } : {}), ...(states ? { states } : {}) };
}

/**
 * Registers a theme's frames by name, **last-wins on the name**, so the components can wear them: by name
 * (`frame="outlined"`), or wherever a frame's `targets` say. `applyTheme` does this for a theme's `frames`.
 */
export function registerFrames(given: ThemeFrames, options: FrameRegistrationOptions = {}): void {
	for (const [name, frame] of Object.entries(given)) {
		if (frame && typeof frame === "object") frames.set({ name, frame: withBase(frame, options.base) }, options.owner);
	}
	changed();
}

/** Takes back every frame an owner registered, restoring what each displaced. Returns the names that changed. */
export function unregisterFrames(owner: string): string[] {
	const removed = frames.deleteOwner(owner);
	if (removed.length) changed();
	return removed;
}

/** Every registered frame, by name, in registration order. */
export function listFrames(): Array<{ name: string; frame: ThemeFrame }> {
	return frames.values().map(({ name, frame }) => ({ name, frame }));
}

/** Runs `listener` whenever the registered frames change. Returns the function that stops listening. */
export function onFramesChanged(listener: () => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

function worn(name: string, frame: ThemeFrame): WornFrame | null {
	const kind = themeFrameKind(frame);
	return kind ? { name, kind, params: themeFrameParams(frame), frame } : null;
}

/** The registered frame called `name`, resolved for wearing, or null. */
export function getFrame(name: string): WornFrame | null {
	const entry = frames.get(name);
	return entry ? worn(entry.name, entry.frame) : null;
}

/** The frame dressing a target (`"panel"`, `"button:hover"`): the last registered frame naming it, or null. */
export function frameForTarget(target: string): WornFrame | null {
	const wanted = target.trim();
	const all = frames.values();
	for (let at = all.length - 1; at >= 0; at--) {
		const entry = all[at]!;
		if (entry.frame.targets?.some((each) => each.trim() === wanted)) return worn(entry.name, entry.frame);
	}
	return null;
}

/**
 * How a worn frame draws in a state: the frame its `states` names, or its own parameters with the state's laid
 * over them. Null when the frame says nothing for the state.
 */
export function frameInState(frame: WornFrame, state: FrameState): WornFrame | null {
	const own = frame.frame.states?.[state];
	if (typeof own === "string") return getFrame(own);
	if (own && typeof own === "object") return worn(`${frame.name}:${state}`, { ...frame.frame, ...own, states: undefined });
	return null;
}
