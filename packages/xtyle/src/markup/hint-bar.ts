import type { FullTone } from "../vocab.js";
import { HINT_BAR_JUSTIFIES, KBD_DEVICES, KBD_GLYPHS, resolveOptionalVocab } from "../vocab.js";

export type HintBarJustify = (typeof HINT_BAR_JUSTIFIES)[number];
export type HintBarTone = FullTone;
type Device = (typeof KBD_DEVICES)[number];
type Glyph = (typeof KBD_GLYPHS)[number];

/** One prompt on a hint bar: what to press, and what pressing it does. */
export interface HintBarHint {
	/** What the input does, e.g. `Make`. */
	label: string;
	/** One key label, or several drawn as caps side by side under the one label (`["↑", "↓"]` for `Choose`). Drawn on a keyboard, and on a pad when no `glyph` is given. */
	keys?: string | string[];
	/** A device-neutral gamepad control (`face-south`, `bumper-left`, `dpad-up`, …), drawn in the hint's device art. */
	glyph?: Glyph;
	/** The device this hint's `glyph` is drawn for, overriding the bar's `device`. */
	device?: Device;
	/** `false` keeps the entry in place, dimmed and announced unavailable, so the bar never reflows. Defaults to `true`. */
	available?: boolean;
	/** An identity handed back in the `hint` event's detail. */
	id?: string;
	/** Read as the `id` when none is given, so a hint list written for a binding-driven port keeps its identity. */
	action?: string;
}

/** One keycap a resolved hint draws: key text, or a gamepad glyph in a device's art. */
export interface HintBarCap {
	text?: string;
	device?: Device;
	glyph?: Glyph;
}

/** A hint after the bar has decided what it draws, which is what the fill renders. */
export interface ResolvedHint {
	index: number;
	id: string | null;
	label: string;
	available: boolean;
	caps: HintBarCap[];
}

function keyList(keys: HintBarHint["keys"]): string[] {
	if (typeof keys === "string") return keys === "" ? [] : [keys];
	if (Array.isArray(keys)) return keys.filter((key): key is string => typeof key === "string" && key !== "");
	return [];
}

function capsFor(hint: HintBarHint, barDevice: Device): HintBarCap[] {
	const device = resolveOptionalVocab(hint.device, KBD_DEVICES, "hint-bar hint device") ?? barDevice;
	const glyph = resolveOptionalVocab(hint.glyph, KBD_GLYPHS, "hint-bar hint glyph");
	const keys = keyList(hint.keys);
	if (glyph && device !== "keyboard") return [{ device, glyph }];
	if (keys.length > 0) return keys.map((text) => ({ text }));
	if (glyph) return [{ device: "generic", glyph }];
	return [];
}

function isHint(value: unknown): value is HintBarHint {
	return typeof value === "object" && value !== null && typeof (value as HintBarHint).label === "string";
}

/**
 * Decides what each hint draws against the bar's `device`: a pad device draws a hint's `glyph`, a
 * keyboard draws its `keys`, and a hint with only a glyph on a keyboard draws the glyph in the generic
 * pad art rather than an empty cap. Entries that are not `{ label }` objects are dropped; every kept
 * entry keeps its index in the given list, which is the index the `hint` event reports.
 */
export function resolveHints(hints: readonly unknown[], barDevice: Device = "keyboard"): ResolvedHint[] {
	const resolved: ResolvedHint[] = [];
	hints.forEach((hint, index) => {
		if (!isHint(hint)) return;
		resolved.push({
			index,
			id: hint.id ?? hint.action ?? null,
			label: hint.label,
			available: hint.available !== false,
			caps: capsFor(hint, barDevice),
		});
	});
	return resolved;
}

/** Reads a `hints` attribute: a JSON array, or an empty list for anything else. */
export function parseHints(raw: string | null | undefined): unknown[] {
	if (!raw) return [];
	try {
		const parsed: unknown = JSON.parse(raw);
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		console.warn("xtyle-hint-bar: `hints` is not valid JSON; rendering no hints.");
		return [];
	}
}

/** The host-layout rule for a hint bar: the one `:host` rule, shared by the element's scaffold and the SSR declarative shadow root. */
export const hintBarHostCss = ":host { display: block; }";
