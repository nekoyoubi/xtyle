import { composeIcon, composeIconThemed, iconComposition, type ComposeIconOptions, type IconComposition } from "../icon-builder.js";
import { RATING_LAYOUTS } from "../vocab.js";

/** How a `Rating` arranges its units. */
export type RatingLayout = (typeof RATING_LAYOUTS)[number];

/** What one unit of a `Rating` shows. */
export type RatingUnitState = "filled" | "partial" | "empty" | "open" | "locked" | "gain" | "loss";

/** One unit of a `Rating`, as the fill draws it. */
export interface RatingUnit {
	state: RatingUnitState;
	/** For a `partial` unit, how much of it is filled, `0..1`. */
	fraction?: number;
	/** The tone painting this unit when the rating carries per-unit tones. */
	tone: string | null;
}

/** The inputs that decide each unit's state. */
export interface RatingUnitInput {
	value: number;
	max: number;
	open?: number;
	locked?: number;
	pending?: number;
	tones?: ReadonlyArray<string | null>;
}

const clamp = (min: number, max: number, v: number): number => (v < min ? min : v > max ? max : v);

/**
 * Works out each unit's state: filled up to `value` (one `partial` unit for a fraction), then `open`
 * units available to take now, `locked` units at the end, and `pending` previewed as `gain` past the
 * value or `loss` within it. Tones apply per unit, the last one carrying on past the list.
 */
export function ratingUnits(input: RatingUnitInput): RatingUnit[] {
	const max = Math.max(0, Math.floor(input.max));
	const value = clamp(0, max, input.value);
	const whole = Math.ceil(value);
	const pending = clamp(-value, max - value, input.pending ?? 0);
	const lossFrom = pending < 0 ? Math.floor(value + pending) : max;
	const gainTo = pending > 0 ? whole + Math.ceil(pending) : whole;
	const lockedFrom = max - Math.max(0, input.locked ?? 0);
	const openTo = whole + Math.max(0, input.open ?? 0);
	const tones = input.tones ?? [];
	return Array.from({ length: max }, (_, index): RatingUnit => {
		const fill = clamp(0, 1, value - index);
		const tone = tones.length ? (tones[index] ?? tones[tones.length - 1] ?? null) : null;
		if (fill >= 1) return { state: index >= lossFrom ? "loss" : "filled", tone };
		if (fill > 0) return { state: "partial", fraction: fill, tone };
		if (index < gainTo) return { state: "gain", tone };
		if (index >= lockedFrom) return { state: "locked", tone };
		if (index < openTo) return { state: "open", tone };
		return { state: "empty", tone };
	});
}

/**
 * The spacing between units: a space step (`2`, or `-1` to overlap), any CSS length, or, unset, the
 * default for the icon (slants overlap so they nest into a `////` run; everything else takes the CSS
 * default). Empty means "use the stylesheet's default".
 */
export function ratingGap(gap: string | null | undefined, icon: string): string {
	const raw = (gap ?? "").trim();
	if (raw) {
		if (!/^-?\d+$/.test(raw) || Math.abs(Number(raw)) > 8) return raw;
		const step = Number(raw);
		return step < 0 ? `calc(var(--space-${-step}) * -1)` : `var(--space-${step})`;
	}
	return iconComposition(icon).layers[0]?.primitive === "shape-slant" ? "-0.3em" : "";
}

/** What a rating reads as: `3 out of 5`, with how many are available when any are. */
export function ratingValueText(value: number, max: number, open = 0): string {
	return `${value} out of ${max}${open > 0 ? `, ${open} available` : ""}`;
}

/** The icon specs a rating draws its states with. Only `icon` is required. */
export interface RatingIcons {
	icon: string;
	emptyIcon?: string | null;
	openIcon?: string | null;
	lockedIcon?: string | null;
	gainIcon?: string | null;
	lossIcon?: string | null;
}

/** The SVG for each state the fill draws. A state left `null` borrows the filled or empty glyph. */
export interface RatingGlyphs {
	filled: string;
	empty: string;
	open: string | null;
	locked: string | null;
	gain: string | null;
	loss: string | null;
}

/**
 * Composes a rating's glyphs. Without an `emptyIcon`, the empty glyph is the filled icon silhouetted to
 * `currentColor`, so each hollow state takes its color from the stylesheet.
 */
export function ratingGlyphs(icons: RatingIcons, opts: Pick<ComposeIconOptions, "register" | "scheme"> = {}): RatingGlyphs {
	const themed = (name: string | null | undefined): string | null => (name ? composeIconThemed(iconComposition(name), opts) : null);
	const filledComp = iconComposition(icons.icon);
	const silhouette: IconComposition = { ...filledComp, palette: { "*": "currentColor" } };
	return {
		filled: composeIconThemed(filledComp, opts),
		empty: themed(icons.emptyIcon) ?? composeIcon(silhouette, opts),
		open: themed(icons.openIcon),
		locked: themed(icons.lockedIcon),
		gain: themed(icons.gainIcon),
		loss: themed(icons.lossIcon),
	};
}
