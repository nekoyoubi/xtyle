import {
	clampToGamut,
	contrast,
	flatten,
	formatCss,
	hueDelta,
	oklabDistance,
	oklch,
	pickReadable,
	schemeOf,
	toOklchColor,
	withAlpha,
	withLightness,
	type OklchColor,
} from "../color.js";
import { resolveGraph, type TokenNode } from "../graph.js";
import { FULL_TONES, SURFACE_ROLES } from "../vocab.js";
import type {
	AccentStrategy,
	Algorithm,
	DeriveOptions,
	DeriveTrace,
	Density,
	Invariant,
	InvariantContext,
	InvariantResult,
	KnobSpec,
	Knobs,
	Pass,
	PassContext,
	Scheme,
	TokenCategories,
	TokenCategory,
	TokenName,
	TokenRegister,
	TraceSnapshot,
} from "../types.js";

const AA = 4.5;
const AAA = 7;

/**
 * How far `--link-hover` must read from `--link` before the derivation stops calling them distinct.
 *
 * The guard used to test the emitted strings for equality, which is a test of *identity* and not of
 * *perceptibility*: `#0542c9` and `#0442c9` are one unit apart in one channel, pass an equality check,
 * and are one colour to anyone looking. Sits at the perceptibility floor rather than at a designed
 * hover strength — how bold the affordance should be is the algorithm's taste, and this is only the
 * line under which there is no affordance at all.
 */
const LINK_HOVER_MIN_DELTA = 0.01;

/**
 * How close to a lightness pole counts as *at* one, for the collapses that are unavoidable rather
 * than wrong. A `--link` the panel-contrast fallback desaturated toward black or white has one
 * direction left to move and no readable room in it, but the fallback does not always land on the
 * exact pole hex — `#fcfcfc` is the same dead end as `#ffffff` and an equality test misses it.
 */
const POLE_REACH = 0.03;
const ENFORCE = AA + 0.2;
export const SURFACE_SEPARATION = 1.5;
export const FILL_SURFACE_FLOOR = 3;
const FILL_SURFACE_TARGET = FILL_SURFACE_FLOOR + 0.05;
const STATUS_SEPARATION = 0.02;
const ACCENT_STATUS_SEPARATION = 0.05;
const CONTROL_EDGE_FLOOR = 3;
export const BORDER_SEPARATION = 1.5;
export const DIVIDER_SEPARATION = 1.8;
const DEFAULT_SHIFT_STEP = 90;
const DEFAULT_ACCENT_SPLIT = 45;
/**
 * The magnitude of one step on the surface stack. The *sign* is scheme-derived rather than constant
 * (see {@link defaultSurfaceRamp}), so this is a magnitude and never a `surfaceRamp` value on its own.
 */
const DEFAULT_SURFACE_STEP = 0.02;

/** The `surfaceRamp` a scheme resolves to when the knob is unset: dark ascends the stack, light descends it. */
function defaultSurfaceRamp(scheme: Scheme): number {
	return scheme === "dark" ? DEFAULT_SURFACE_STEP : -DEFAULT_SURFACE_STEP;
}
// INFO: low chroma keeps an accent-derived surface reading as a neutral surface, not a muddy fill.
const DERIVED_SURFACE_TINT_C = 0.02;
const DEFAULT_ACCENT_STRATEGY: AccentStrategy = "fan";
const ACCENT_STRATEGIES: readonly AccentStrategy[] = ["fan", "step", "shade", "duo"];

/**
 * The accent strategy in force for one derivation. It is both an algorithm's taste (a preset picks
 * the posture it ships with) and a knob (a theme overrides it), so the knob wins where it is set and
 * the preset's own choice is the default — the same layering anchors and every other knob follow.
 */
function accentStrategyOf(preset: PresetDefaults, knobs: Knobs): AccentStrategy {
	const knob = knobs.accentStrategy;
	if (typeof knob === "string" && ACCENT_STRATEGIES.includes(knob)) return knob;
	return preset.accentStrategy ?? DEFAULT_ACCENT_STRATEGY;
}

/**
 * Everything the accent family is built from, resolved in one place. The derivation and the
 * invariant that grades it must read these identically — if they drift, the gauntlet grades a fan
 * the engine never built.
 */
function resolveAccentKnobs(
	preset: PresetDefaults,
	knobs: Knobs,
): { strategy: AccentStrategy; split: number; shiftStep: number } {
	return {
		strategy: accentStrategyOf(preset, knobs),
		split: typeof knobs.accentSplit === "number" ? knobs.accentSplit : DEFAULT_ACCENT_SPLIT,
		shiftStep:
			typeof knobs.accentShiftStep === "number" ? knobs.accentShiftStep : DEFAULT_SHIFT_STEP,
	};
}
const ACHROMATIC_CHROMA = 0.02;
const DERIVED_ACCENT_HUE_ROTATION = 150;
const DERIVED_ACCENT_FALLBACK_HUE = 250;
const DERIVED_ACCENT_L = 0.62;
const DERIVED_ACCENT_C = 0.16;
const ACCENT_RAMP_L_MIN = 0.1;
const ACCENT_RAMP_L_MAX = 0.95;
const SHADE_LADDER_L_STEP = 0.12;
// INFO: larger than `SHADE_LADDER_L_STEP` because a duo shade must clear *both* brand anchors, not just step off one.
const DUO_L_STEP = 0.16;
const HUE_STABLE_CHROMA = 0.1;
// INFO: floors the fan's base chroma so a near-gray accent fans into distinct tints; must stay below
// `HUE_STABLE_CHROMA` so the floored fan lands inside the constant-L/C fan invariant's exempt band.
const FAN_MIN_CHROMA = 0.045;
const ACCENT_FAMILY_SEPARATION = 0.02;
const ACCENT_FAMILY_HUE_ARC = 0.6;

/**
 * Where the fan's fourth member sits: the middle of the widest gap the accent and its two flanks
 * leave on the hue circle, as an offset from the accent.
 *
 * With nothing pinned the flanks are symmetric at ±`accentSplit` (90° at most), so the widest gap is
 * always the one opposite the accent and this returns 180 — the complement the fan has always used.
 * A pinned flank breaks that symmetry: its mirror can land beside the complement, and the fourth
 * member would sit on top of a sibling while every per-token check passed. Taking the widest gap
 * instead keeps the four spread however the pin moved them.
 */
function fanFourthOffset(accentHue: number, flankA: number, flankB: number): number {
	const norm = (deg: number): number => (((deg % 360) + 360) % 360);
	const placed = [accentHue, flankA, flankB].map(norm).sort((x, y) => x - y);
	let widest = -1;
	let center = 180;
	for (let i = 0; i < placed.length; i++) {
		const from = placed[i] as number;
		const to = i === placed.length - 1 ? (placed[0] as number) + 360 : (placed[i + 1] as number);
		if (to - from > widest) {
			widest = to - from;
			center = norm(from + (to - from) / 2);
		}
	}
	return norm(center - accentHue);
}
const FAN_CHROMA_RICH_L = 0.6;
const FAN_LIGHTNESS_SEARCH_STEPS = 24;

/**
 * The three lightness offsets a `shade` ladder hangs off its accent, aimed at whichever side of the
 * ramp has room for them.
 *
 * A tint up and two shades down is the posture, but an accent already sitting near a rail cannot
 * spend three steps in that direction: they clamp, and the rungs that clamp land on each other. So
 * the ladder walks away from the nearer rail — all three up from a dark accent, all three down from
 * a light one — and only takes the mixed posture when both sides can pay for it.
 */
/**
 * A base the *hue* strategies can actually fan from: same hue and chroma floor, moved off the
 * lightness rails far enough that the gamut will hold that chroma.
 *
 * Rotating hue only separates colors that have chroma to turn, and chroma is not free at every
 * lightness — near white or near black the gamut crushes it back out, so a floored base emits as
 * four near-identical near-whites. `shade` and `duo` separate on lightness instead and are left on
 * the accent's own, which is why this is not folded into `fanBase`.
 */
function chromaCapableBase(base: OklchColor): OklchColor {
	const holds = (l: number): boolean => clampToGamut({ l, c: FAN_MIN_CHROMA, h: base.h, alpha: 1 }).c >= FAN_MIN_CHROMA - 0.001;
	if (holds(base.l)) return base;
	for (let step = 1; step <= FAN_LIGHTNESS_SEARCH_STEPS; step++) {
		const l = base.l + (FAN_CHROMA_RICH_L - base.l) * (step / FAN_LIGHTNESS_SEARCH_STEPS);
		if (holds(l)) return { ...base, l };
	}
	return { ...base, l: FAN_CHROMA_RICH_L };
}

function shadeLadderRungs(l: number): [number, number, number] {
	const step = SHADE_LADDER_L_STEP;
	const room = (offset: number): boolean => l + offset <= ACCENT_RAMP_L_MAX && l + offset >= ACCENT_RAMP_L_MIN;
	if (room(step) && room(-2 * step)) return [step, -step, -2 * step];
	if (room(3 * step)) return [step, 2 * step, 3 * step];
	if (room(-3 * step)) return [-step, -2 * step, -3 * step];
	const span = (ACCENT_RAMP_L_MAX - ACCENT_RAMP_L_MIN) / 4;
	return [span, 2 * span, 3 * span].map((offset) => (l - ACCENT_RAMP_L_MIN < ACCENT_RAMP_L_MAX - l ? offset : -offset)) as [number, number, number];
}
const HUE_TOLERANCE = 8;
const LIGHTNESS_TOLERANCE = 0.05;

const DEFAULT_TYPE_SCALE = 1.2;
const DEFAULT_RADIUS_SCALE = 1;
const BASE_TEXT_REM = 1;

const DEFAULT_FONTS = {
	sans: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
	mono: 'ui-monospace, "SF Mono", "Cascadia Code", Consolas, monospace',
	display:
		'"Avenir Next", "Futura", "Century Gothic", "Trebuchet MS", system-ui, -apple-system, "Segoe UI", sans-serif',
} as const;

const CURSORS = {
	action: "pointer",
	disabled: "not-allowed",
	text: "text",
	grab: "grab",
	grabbing: "grabbing",
	crosshair: "crosshair",
	copy: "copy",
	default: "default",
} as const;

const TEXT_LIGHT: OklchColor = { l: 0.98, c: 0, h: 0, alpha: 1 };
const TEXT_DARK: OklchColor = { l: 0.15, c: 0, h: 0, alpha: 1 };
const TRUE_WHITE: OklchColor = { l: 1, c: 0, h: 0, alpha: 1 };
const TRUE_BLACK: OklchColor = { l: 0, c: 0, h: 0, alpha: 1 };
const TEXT_POLES: OklchColor[] = [TRUE_WHITE, TRUE_BLACK];

function bestTruePole(bg: string | OklchColor): OklchColor {
	return contrast(TRUE_BLACK, bg) >= contrast(TRUE_WHITE, bg) ? TRUE_BLACK : TRUE_WHITE;
}

/**
 * Each status role borrows its hue from a named palette color rather than a free-standing
 * constant, so the statuses are never detached from the catalog: re-hueing (or pinning) the
 * named color moves its status with it. A direct pin on the status token itself still wins.
 */
const STATUS_TO_HUE = {
	success: "green",
	warn: "yellow",
	danger: "red",
	info: "blue",
} as const;

/** The accent chroma at which the named hues derive at their catalog saturation (factor ~1);
 * a more saturated accent pushes them up, a muted one down. */
const NEUTRAL_ACCENT_CHROMA = 0.13;

const PALETTE_HUES: Record<string, { h: number; c: number; l?: number } | "gray" | "white" | "black"> = {
	red: { h: 25, c: 0.2 },
	orange: { h: 55, c: 0.18 },
	yellow: { h: 95, c: 0.17 },
	green: { h: 145, c: 0.18 },
	blue: { h: 250, c: 0.18 },
	purple: { h: 300, c: 0.18 },
	brown: { h: 50, c: 0.08, l: -0.1 },
	pink: { h: 350, c: 0.16 },
	cyan: { h: 200, c: 0.14 },
	gray: "gray",
	white: "white",
	black: "black",
};

const PALETTE_STOPS = ["subtle", "muted", "base", "strong", "contrast"] as const;

// INFO: `CODE_VIVID_ROLES` are in lightness-rank order; `CODE_HUE_RANK` decorrelates hue from rank by
// a bit-reversal permutation, so whichever axis a tight bg compresses, the other keeps neighbours apart.
const CODE_VIVID_ROLES = [
	"keyword",
	"number",
	"function",
	"type",
	"string",
	"tag",
	"attr",
	"regexp",
] as const;
const CODE_HUE_RANK = [0, 4, 2, 6, 1, 5, 3, 7];
const CODE_STRUCTURAL_ROLES = ["comment", "operator", "punctuation", "variable"] as const;
const CODE_SCOPES = [...CODE_VIVID_ROLES, ...CODE_STRUCTURAL_ROLES];
const CODE_SURFACES = ["--code-bg", "--code-fg", "--code-line-highlight", "--code-selection"] as const;

// INFO: chrome roles map to xterm.js ITheme keys; the six chromatic slots hold fixed palette-aligned
// hue angles, and black/white are the achromatic fill/ink endpoints.
const TERMINAL_CHROME = ["bg", "fg", "cursor", "cursor-accent"] as const;
const ANSI_ORDER = ["black", "red", "green", "yellow", "blue", "magenta", "cyan", "white"] as const;
const ANSI_HUES: Record<string, number> = {
	red: 25,
	green: 145,
	yellow: 95,
	blue: 250,
	magenta: 330,
	cyan: 200,
};
const ANSI_CHROMATIC = ["red", "green", "yellow", "blue", "magenta", "cyan"] as const;

const SURFACES = ["--body-bg", "--bg-0", "--bg-1", "--bg-2", "--bg-3"] as const;

const PANEL_REF_INDEX = SURFACES.indexOf("--bg-2");
const PANEL_SURFACES = ["--bg-1", "--bg-2"] as const;

const BASE_SURFACE_INDEX = SURFACES.indexOf("--bg-0");

const RING_SURFACE_INDICES = SURFACE_ROLES.map((name) =>
	SURFACES.indexOf(name as (typeof SURFACES)[number]),
);

interface SurfaceAnchor {
	index: number;
	lightness: number;
	token: TokenName | null;
}

interface SurfaceLadder {
	lightness: number[];
	sources: TokenName[][];
}

function solveSurfaceLadder(
	pins: readonly (OklchColor | null)[],
	baseLightness: number,
	step: number,
): SurfaceLadder {
	const anchors: SurfaceAnchor[] = [];
	pins.forEach((pin, index) => {
		if (pin) anchors.push({ index, lightness: pin.l, token: SURFACES[index] as TokenName });
	});
	if (!anchors.some((anchor) => anchor.index === BASE_SURFACE_INDEX)) {
		anchors.push({ index: BASE_SURFACE_INDEX, lightness: baseLightness, token: null });
	}
	anchors.sort((a, b) => a.index - b.index);

	const lightness: number[] = [];
	const sources: TokenName[][] = [];
	const tokensOf = (...of: (SurfaceAnchor | undefined)[]): TokenName[] =>
		of.flatMap((anchor) => (anchor?.token ? [anchor.token] : []));

	pins.forEach((_, index) => {
		const exact = anchors.find((anchor) => anchor.index === index);
		if (exact) {
			lightness.push(exact.lightness);
			sources.push(tokensOf(exact));
			return;
		}
		const below = anchors.filter((anchor) => anchor.index < index).at(-1);
		const above = anchors.find((anchor) => anchor.index > index);
		if (below && above) {
			const span = (index - below.index) / (above.index - below.index);
			lightness.push(below.lightness + (above.lightness - below.lightness) * span);
			sources.push(tokensOf(below, above));
			return;
		}
		const edge = below ?? (above as SurfaceAnchor);
		lightness.push(edge.lightness + step * (index - edge.index));
		sources.push(tokensOf(edge));
	});

	return { lightness, sources };
}

const TEXT_STEPS = ["xs", "sm", "body", "lg", "xl", "2xl", "3xl", "4xl", "5xl"] as const;
const LEADING_STEPS = ["tight", "normal", "loose"] as const;
const WEIGHT_STEPS = ["normal", "medium", "semibold", "bold"] as const;
const RADIUS_STEPS = ["none", "sm", "md", "lg", "full"] as const;
const BORDER_STEPS = ["thin", "normal", "thick"] as const;
const DURATION_STEPS = ["fast", "base", "slow"] as const;
const EASE_STEPS = ["standard", "emphasized"] as const;
const SPACE_STEPS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
const ELEVATION_STEPS = [0, 1, 2, 3, 4, 5] as const;

/**
 * The cross-component stacking order, named by the role that occupies each band rather than numbered,
 * so a component reaches for what it *is* instead of guessing a step.
 *
 * Only layering that crosses component boundaries lives here. A `z-index` that orders a component's
 * own children — a wash behind its host, one slide over another — is local to that component's
 * stacking context, and a token there would invent coupling between things that never meet.
 *
 * Native top-layer surfaces (dialog, popover, menu, command palette, lightbox) sit above every
 * z-index there is and consume none of these.
 *
 * The gaps are deliberate: an app that must slot its own chrome between two of these bands can, and
 * an algorithm is free to rewire the whole scale.
 */
const LAYER_STEPS = [
	/** Sticky chrome that outranks the content it scrolls over. */
	["sticky", 10],
	/** App furniture over its own regions: a rail resizer, a drag handle. */
	["chrome", 20],
	/** A floating surface that is *not* in the native top layer. */
	["overlay", 30],
	/** A full-viewport veil that isolates one thing under it. */
	["veil", 40],
	/** Notifications. Above the veil: a message that can't be read hasn't been delivered, and a
	 * spotlight is the exact moment an app is most likely to be saying something. */
	["toast", 50],
	/** The skip link. Nothing an app draws may cover the way out of it. */
	["skip", 60],
] as const;

const WEIGHT_VALUES: Record<string, number> = {
	normal: 400,
	medium: 500,
	semibold: 600,
	bold: 700,
};

const LEADING_VALUES: Record<string, number> = {
	tight: 1.2,
	normal: 1.5,
	loose: 1.8,
};

const DENSITY_MULTIPLIER: Record<Density, number> = {
	compact: 0.8,
	normal: 1,
	comfortable: 1.25,
};

const SPACE_BASE_REM = 0.25;

/**
 * The posture an algorithm bakes in. The factory threads these through the same
 * derivation math so the four shipped algorithms differ in taste (vibrancy,
 * contrast strictness, elevation punch, accent / palette saturation) while sharing
 * a single tested core. `contrastFloor` is the WCAG ratio the algorithm clamps
 * derived text to; `declaredTextOnFillFloor` is the floor its gauntlet asserts.
 * `declaredFocusRingFloor` is the same shape for `--ring`, which is walked to it.
 */
export type PresetAnchors = { bg: string; fg: string; accent?: string };

export interface PresetDefaults {
	id: string;
	knobs: string[];
	/** Domain specs for any knob not in the shared registry — a novel knob this preset introduces. */
	knobSpecs?: KnobSpec[];
	defaultAnchors: PresetAnchors;
	/**
	 * An anchor pair this algorithm states for a scheme other than its own, superseding
	 * {@link defaultAnchors} whenever the derivation resolves to that scheme and the caller seeded no
	 * surface of their own. Optional: absent, the opposite scheme is reached by flipping the default
	 * pair's lightness.
	 *
	 * The same shape `KnobSpec.defaultByScheme` already uses, for the same reason: one value cannot
	 * answer for both halves of a theme.
	 */
	anchorsByScheme?: Partial<Record<Scheme, PresetAnchors>>;
	contrastFloor: number;
	declaredTextOnFillFloor: number;
	declaredFocusRingFloor: number;
	defaultVibrancy: number;
	accentChromaMul: number;
	statusChromaMul: number;
	paletteChromaMul: number;
	neutralChroma: number;
	elevationStrengthMul: number;
	elevationAlphaBoost: number;
	accentTintChromaMul: number;
	/** The accent family this taste ships with — the *default* for the `accentStrategy` knob, which a
	 * theme can still override. Defaults to `fan`. */
	accentStrategy?: AccentStrategy;
	extreme?: boolean;
}

/**
 * The literal an algorithm author hands {@link makeXtyleAlgorithm}. Only `id` is required: every field
 * {@link PRESET_DEFAULTS} carries a value for may be omitted, so a preset states its taste and inherits
 * the rest. {@link resolvePreset} fills it out to a total {@link PresetDefaults} before any derivation
 * reads it, which is why a pass can keep assuming every field is present.
 */
export type PresetInput = Pick<PresetDefaults, "id"> & Partial<Omit<PresetDefaults, "id">>;

function buildProduces(): { produces: string[]; categories: TokenCategories } {
	const produces: string[] = [];
	const categories: TokenCategories = {};
	const add = (name: string, category: TokenCategory): void => {
		produces.push(name);
		categories[name] = category;
	};

	add("--bg-sunken", "color");
	for (const s of SURFACES) add(s, "color");
	add("--scrim", "color");
	add("--surface-overlay", "color");
	add("--surface-overlay-border", "color");
	add("--surface-glass", "color");

	for (let i = 0; i <= 3; i++) add(`--fg-${i}`, "color");
	add("--fg-disabled", "color");
	add("--fg-heading", "color");
	add("--placeholder", "color");

	add("--line", "color");
	add("--line-2", "color");
	add("--scrollbar-track", "color");
	add("--scrollbar-thumb", "color");
	add("--scrollbar-thumb-hover", "color");
	add("--ring", "color");
	add("--ring-bg", "color");

	add("--accent", "color");
	add("--accent-hover", "color");
	add("--accent-active", "color");
	add("--accent-bg", "color");
	add("--accent-fg", "color");
	add("--accent-text", "color");
	add("--accent-vivid", "color");
	for (const n of ["2", "3", "4"]) {
		add(`--accent-${n}`, "color");
		add(`--accent-${n}-bg`, "color");
		add(`--accent-${n}-fg`, "color");
		add(`--accent-${n}-text`, "color");
		add(`--accent-${n}-vivid`, "color");
	}
	add("--accent-shift-step", "number");

	add("--neutral", "color");
	add("--neutral-bg", "color");
	add("--neutral-fg", "color");
	add("--neutral-text", "color");
	add("--neutral-vivid", "color");

	add("--field-bg", "color");
	add("--field-border", "color");
	add("--line-strong", "color");

	for (const role of Object.keys(STATUS_TO_HUE)) {
		add(`--${role}`, "color");
		add(`--${role}-bg`, "color");
		add(`--${role}-fg`, "color");
		add(`--${role}-text`, "color");
		add(`--${role}-vivid`, "color");
	}

	for (const s of ["hover", "press", "selected", "disabled", "drag"]) {
		add(`--state-${s}`, "color");
	}

	add("--link", "color");
	add("--link-hover", "color");

	add("--selection", "color");
	add("--highlight", "color");
	add("--selection-cue", "keyword");
	for (const role of Object.keys(CURSORS)) add(`--cursor-${role}`, "keyword");
	add("--shadow", "shadow");

	for (const hue of Object.keys(PALETTE_HUES)) {
		add(`--color-${hue}`, "color");
		for (const stop of PALETTE_STOPS) add(`--color-${hue}-${stop}`, "color");
		add(`--${hue}`, "color");
		add(`--${hue}-bg`, "color");
		add(`--${hue}-fg`, "color");
		add(`--${hue}-text`, "color");
		add(`--${hue}-vivid`, "color");
	}

	for (const t of CODE_SURFACES) add(t, "color");
	for (const role of CODE_SCOPES) add(`--code-${role}`, "color");

	for (const role of TERMINAL_CHROME) add(`--terminal-${role}`, "color");
	for (const name of ANSI_ORDER) {
		add(`--terminal-${name}`, "color");
		add(`--terminal-bright-${name}`, "color");
	}

	add("--font-sans", "font");
	add("--font-mono", "font");
	add("--font-display", "font");
	for (const step of TEXT_STEPS) add(`--text-${step}`, "length");
	for (const step of LEADING_STEPS) add(`--leading-${step}`, "number");
	for (const step of WEIGHT_STEPS) add(`--weight-${step}`, "number");

	for (const step of RADIUS_STEPS) add(`--radius-${step}`, "length");
	for (const step of BORDER_STEPS) add(`--border-${step}`, "length");

	for (const step of DURATION_STEPS) add(`--duration-${step}`, "duration");
	for (const step of EASE_STEPS) add(`--ease-${step}`, "easing");

	add("--fx-intensity", "number");
	add("--fx-color", "color");
	add("--fx-color-alt", "color");
	add("--fx-duration", "duration");
	add("--fx-ease", "easing");

	for (const step of ELEVATION_STEPS) add(`--elevation-${step}`, "shadow");

	for (const [role] of LAYER_STEPS) add(`--layer-${role}`, "number");

	for (const step of SPACE_STEPS) add(`--space-${step}`, "length");

	return { produces, categories };
}

const { produces: PRODUCES, categories: CATEGORIES } = buildProduces();

/**
 * When a token arrived, for the ones that did not arrive at the beginning.
 *
 * **Sparse on purpose.** An absent token has been produced for as long as the record goes back, so
 * anyone on any supported version can rely on it; spelling out three hundred entries at the floor
 * would bury the handful of facts this map exists to carry. The pack manifest is *stamped from this
 * export*, so this is the only place the dates can live — editing the generated manifest is editing
 * an artifact, and the next build overwrites it.
 *
 * Recovered from the packed manifests at each release tag rather than asserted: the packs began
 * declaring `produces` at 0.8.0, so a token first seen there predates the record and stays absent
 * here. Dating those to 0.8.0 would tell a consumer on 0.7 to upgrade for `--bg-0`, which is both
 * false and the expensive direction to be wrong in.
 */
export const PRODUCED_SINCE: Readonly<Record<string, string>> = {
	"--layer-chrome": "0.9.0",
	"--layer-overlay": "0.9.0",
	"--layer-skip": "0.9.0",
	"--layer-sticky": "0.9.0",
	"--layer-toast": "0.9.0",
	"--layer-veil": "0.9.0",
};

/** The version the blessed packs first shipped in. They are core-since-build, so this is the floor. */
export const PACK_SINCE = "0.1.0";

/**
 * Legal value sets for `keyword` (intent) tokens. A keyword token names a
 * rendering *intent* a component branches on, so its values are a closed
 * vocabulary, not free text; the format invariant rejects any algorithm that
 * emits a value outside its token's domain.
 */
export const KEYWORD_DOMAINS: Record<string, readonly string[]> = {
	"--selection-cue": ["tint", "marker"],
};

function contrastBandFloor(knobs: Knobs): number | undefined {
	const band = knobs.contrastBand;
	if (typeof band === "number") return band;
	if (band === "aaa") return AAA;
	if (band === "aa") return AA;
	return undefined;
}

function vibrancyOf(knobs: Knobs, preset: PresetDefaults): number {
	const v = typeof knobs.vibrancy === "number" ? knobs.vibrancy : preset.defaultVibrancy;
	return Math.min(1, Math.max(0, v));
}

function typeScaleOf(knobs: Knobs): number {
	const v = typeof knobs.typeScale === "number" ? knobs.typeScale : DEFAULT_TYPE_SCALE;
	return Math.min(2, Math.max(1.05, v));
}

function radiusScaleOf(knobs: Knobs): number {
	const v = typeof knobs.radiusScale === "number" ? knobs.radiusScale : DEFAULT_RADIUS_SCALE;
	return Math.max(0, v);
}

function densityOf(knobs: Knobs): number {
	const d = knobs.density;
	if (typeof d === "number") return Math.max(0.4, d);
	if (d === "compact" || d === "comfortable") return DENSITY_MULTIPLIER[d];
	return DENSITY_MULTIPLIER.normal;
}

function fontsOf(knobs: Knobs): { sans: string; mono: string; display: string } {
	return {
		sans: knobs.fonts?.sans ?? DEFAULT_FONTS.sans,
		mono: knobs.fonts?.mono ?? DEFAULT_FONTS.mono,
		display: knobs.fonts?.display ?? DEFAULT_FONTS.display,
	};
}

function emittedContrast(fg: OklchColor, bgCss: string): number {
	return contrast(formatCss(fg), bgCss);
}

export function enforceContrastFloor(
	fg: OklchColor,
	bg: OklchColor,
	scheme: Scheme,
	floor = ENFORCE,
): OklchColor {
	const bgCss = formatCss(bg);
	if (emittedContrast(fg, bgCss) >= floor) return fg;
	const preferred = scheme === "dark" ? TRUE_WHITE.l : TRUE_BLACK.l;
	const other = scheme === "dark" ? TRUE_BLACK.l : TRUE_WHITE.l;
	const swept =
		sweepToward(fg, bgCss, preferred, floor) ?? sweepToward(fg, bgCss, other, floor);
	const pole = bestTruePole(bgCss);
	if (!swept) return pole;
	return emittedContrast(pole, bgCss) > emittedContrast(swept, bgCss) ? pole : swept;
}

function sweepToward(
	fg: OklchColor,
	bgCss: string,
	targetL: number,
	floor: number,
): OklchColor | null {
	for (let i = 0; i <= 100; i++) {
		const t = i / 100;
		const candidate: OklchColor = {
			l: fg.l + (targetL - fg.l) * t,
			c: fg.c * (1 - t),
			h: fg.h,
			alpha: fg.alpha,
		};
		if (emittedContrast(candidate, bgCss) >= floor) return candidate;
	}
	return null;
}

function bestPoleContrast(bg: OklchColor): number {
	return Math.max(contrast(TEXT_LIGHT, bg), contrast(TEXT_DARK, bg));
}

function ensureTextHeadroom(bg: OklchColor, scheme: Scheme, floor = ENFORCE): OklchColor {
	if (bestPoleContrast(bg) >= floor) return bg;
	const target = scheme === "dark" ? 0 : 1;
	let candidate = bg;
	for (let i = 1; i <= 100; i++) {
		const t = i / 100;
		candidate = withLightness(bg, bg.l + (target - bg.l) * t);
		if (bestPoleContrast(candidate) >= floor) return candidate;
	}
	return withLightness(bg, target);
}

function fillWithTextHeadroom(l: number, c: number, h: number, floor = ENFORCE): OklchColor {
	const seed = oklch(l, c, h);
	if (bestPoleContrast(seed) >= floor) return seed;
	let fallback = seed;
	for (let i = 1; i <= 100; i++) {
		const down = oklch(l - (l * i) / 100, c, h);
		if (bestPoleContrast(down) >= floor) return down;
		const up = oklch(l + ((1 - l) * i) / 100, c, h);
		if (bestPoleContrast(up) >= floor) return up;
		fallback = bestPoleContrast(down) >= bestPoleContrast(up) ? down : up;
	}
	return fallback;
}

function lightnessForContrast(
	pole: OklchColor,
	bg: OklchColor,
	bgCss: string,
	target: number,
): number {
	let bestL = pole.l;
	for (let i = 0; i <= 200; i++) {
		const t = i / 200;
		const candidateL = pole.l + (bg.l - pole.l) * t;
		if (emittedContrast(withLightness(pole, candidateL), bgCss) >= target) bestL = candidateL;
		else break;
	}
	return bestL;
}

/**
 * Push a palette ramp's `strong` stop along lightness — toward whichever pole it already
 * leans, so the ramp stays monotonic — until it clears `target` contrast against the
 * `subtle` tint it is read on (the soft badge / avatar fallback pairing). Hue and chroma
 * are preserved (gamut-clamped); only lightness moves, so `strong` stays usable as the
 * outline ink too.
 */
function liftStopForContrast(fg: OklchColor, bgCss: string, target: number, towardLight: boolean): OklchColor {
	if (contrast(formatCss(fg), bgCss) >= target) return fg;
	const poleL = towardLight ? 1 : 0;
	let best = fg;
	for (let i = 1; i <= 100; i++) {
		const candidate = clampToGamut(oklch(fg.l + (poleL - fg.l) * (i / 100), fg.c, fg.h));
		best = candidate;
		if (contrast(formatCss(candidate), bgCss) >= target) return candidate;
	}
	return best;
}

/**
 * Keep a solid fill that paints directly on the page (a primary control's surface) from
 * collapsing onto `--bg-0`. When the fill's lightness coincides with the page's — a near-gray
 * accent, or any accent whose lightness lands on the background's — luminance contrast drops
 * toward 1:1 and the control vanishes even though its own text still reads. Push lightness away
 * from the surface (toward the far pole) until it clears `separation` against the surface, while
 * never dropping below the text-headroom (best-pole contrast) the fill arrived with — so a
 * mid-lightness page can't park the fill in the dead zone where neither text pole reaches its
 * on-fill floor. Hue and chroma are held.
 */
/**
 * Whether two emitted colors read as one — the same test the accent family holds its four members
 * to, so the engine has a single answer to "are these the same colour" rather than one per caller.
 */
function readsAsOneColor(a: OklchColor, b: OklchColor): boolean {
	const arc = Math.abs(hueDelta(a.h, b.h)) * Math.min(a.c, b.c);
	return (
		Math.abs(a.l - b.l) < ACCENT_FAMILY_SEPARATION &&
		Math.abs(a.c - b.c) < ACCENT_FAMILY_SEPARATION &&
		arc < ACCENT_FAMILY_HUE_ARC
	);
}

/**
 * Keep a soft fill from landing on its own solid one. The tint is derived at the surface's
 * lightness, so a page, an accent and therefore its tint can all share one lightness with no chroma
 * to tell them apart — and `variant="soft"` then paints exactly what `variant="solid"` paints.
 *
 * Steps lightness until the two stop reading as one colour, re-running the ink's contrast lift on
 * every candidate so the tint never buys separation by becoming unreadable. Gated on the collapse,
 * so a tint that already reads apart is returned untouched and every ordinary theme is unchanged.
 * A tint with nowhere left to go is returned as it came: readable beats distinct.
 */
function separateTintFromFill(
	tint: OklchColor,
	fill: OklchColor,
	inkCss: string,
	target: number,
	towardLight: boolean,
): OklchColor {
	if (!readsAsOneColor(tint, fill)) return tint;
	for (const direction of [1, -1]) {
		for (let step = 1; step <= 40; step++) {
			const l = tint.l + direction * step * 0.01;
			if (l < 0 || l > 1) break;
			const candidate = liftStopForContrast(clampToGamut(oklch(l, tint.c, tint.h)), inkCss, target, towardLight);
			if (!readsAsOneColor(candidate, fill)) return candidate;
		}
	}
	return tint;
}

function walkFillOffSurfaces(
	fill: OklchColor,
	surfaces: readonly OklchColor[],
	separation: number,
	textFloor: number,
): { found: OklchColor | null; last: OklchColor } {
	const surfaceCss = surfaces.map((s) => formatCss(s));
	const clears = (color: OklchColor): boolean => {
		const css = formatCss(color);
		return surfaceCss.every((s) => contrast(css, s) >= separation);
	};
	if (clears(fill)) return { found: fill, last: fill };
	const headroom = Math.min(textFloor, bestPoleContrast(fill));
	const poleL = (surfaces[0] as OklchColor).l < 0.5 ? 1 : 0;
	let last = fill;
	for (let i = 1; i <= 100; i++) {
		const candidate = clampToGamut(oklch(fill.l + (poleL - fill.l) * (i / 100), fill.c, fill.h));
		last = candidate;
		if (clears(candidate) && bestPoleContrast(candidate) >= headroom - 0.01) {
			return { found: candidate, last };
		}
	}
	return { found: null, last };
}

function separateFillFromSurface(
	fill: OklchColor,
	surface: OklchColor,
	separation: number,
	textFloor: number,
): OklchColor {
	const { found, last } = walkFillOffSurfaces(fill, [surface], separation, textFloor);
	return found ?? last;
}

function floorFillOnSurfaces(fill: OklchColor, surfaces: readonly OklchColor[], textFloor: number): OklchColor {
	return (
		walkFillOffSurfaces(fill, surfaces, FILL_SURFACE_TARGET, textFloor).found ??
		separateFillFromSurface(fill, surfaces[0] as OklchColor, SURFACE_SEPARATION, textFloor)
	);
}

/**
 * Floor a divider/border against the surface it delineates. A fixed lightness shift off the
 * surface reads as a hairline in a mid-range theme, but collapses below perceptibility when the bg
 * anchor nears a pole — a border on near-black goes invisible, so a bordered card on a near-black
 * page loses its only separation channel. Push the border toward the readable pole until it clears
 * `minContrast`.
 */
export function borderForContrast(
	seed: OklchColor,
	surface: OklchColor,
	minContrast: number,
): OklchColor {
	const surfaceCss = formatCss(surface);
	if (emittedContrast(seed, surfaceCss) >= minContrast) return seed;
	const targetL = surface.l < 0.5 ? 1 : 0;
	let candidate = seed;
	for (let i = 1; i <= 100; i++) {
		candidate = withLightness(seed, seed.l + (targetL - seed.l) * (i / 100));
		if (emittedContrast(candidate, surfaceCss) >= minContrast) break;
	}
	return candidate;
}

/**
 * Floor a focus ring so it clears `floor` against every one of `surfaces`, not just the nearest.
 *
 * The seed's alpha is honoured: each candidate is composited over the surface before grading, since
 * a translucent ring reads as the blend. Hue is preserved and chroma is held as far as it can be,
 * yielding only when no lightness at the seed's saturation reaches the floor. Returns the seed
 * untouched when it already clears, and the closest it reached when the floor is unreachable.
 */
export function ringForContrast(
	seed: OklchColor,
	surfaces: readonly OklchColor[],
	floor: number,
): OklchColor {
	const backdrops = surfaces.map(formatCss);
	if (backdrops.length === 0) return seed;
	const worst = (candidate: OklchColor): number =>
		Math.min(...backdrops.map((bg) => contrast(formatCss(flatten(formatCss(candidate), bg)), bg)));
	if (worst(seed) >= floor) return seed;
	const meanL = surfaces.reduce((sum, s) => sum + s.l, 0) / surfaces.length;
	const away = meanL < 0.5 ? 1 : 0;
	let best = seed;
	let bestRatio = worst(seed);
	for (const keepChroma of [true, false]) {
		for (const targetL of [away, 1 - away]) {
			for (let i = 1; i <= 100; i++) {
				const t = i / 100;
				const candidate: OklchColor = {
					l: seed.l + (targetL - seed.l) * t,
					c: keepChroma ? seed.c : seed.c * (1 - t),
					h: seed.h,
					alpha: seed.alpha,
				};
				const ratio = worst(candidate);
				if (ratio > bestRatio) {
					bestRatio = ratio;
					best = candidate;
				}
				if (ratio >= floor) return candidate;
			}
		}
	}
	return best;
}

function readableOnTint(tint: OklchColor, hue: number, floor: number, inkChroma?: number): string {
	const tintCss = formatCss(tint);
	const towardDark = contrast("#000000", tintCss) >= contrast("#ffffff", tintCss);
	const targetL = towardDark ? 0 : 1;
	const seedChroma = inkChroma ?? (towardDark ? 0.06 : 0.04);
	const seed = oklch(tint.l + (towardDark ? -0.4 : 0.4), seedChroma, hue);
	for (let i = 0; i <= 100; i++) {
		const t = i / 100;
		const css = formatCss({
			l: seed.l + (targetL - seed.l) * t,
			c: seed.c * (1 - t),
			h: hue,
			alpha: 1,
		});
		if (contrast(css, tintCss) >= floor) return css;
	}
	return towardDark ? "#000000" : "#ffffff";
}

/**
 * A hued ink for a status `-text` token. Its non-negotiable job is to clear
 * `tintFloor` against its own `-bg` tint; on top of that it tries to also clear
 * `panelFloor` against the neutral panels it may sit on. When no tint-readable
 * color can also serve the panels (a chromatic background pushing tint and panel
 * to incompatible lightnesses), tint-readability wins and the panel is sacrificed.
 */
function readableHuedOnTintAndPanel(
	tint: OklchColor,
	hue: number,
	tintFloor: number,
	panels: OklchColor[],
	panelFloor: number,
	seedChroma: number,
): string {
	const tintCss = formatCss(tint);
	const panelCss = panels.map((p) => formatCss(p));
	const sweep = (towardDark: boolean): string[] => {
		const targetL = towardDark ? 0 : 1;
		const seed = towardDark
			? oklch(tint.l - 0.4, seedChroma, hue)
			: oklch(tint.l + 0.4, seedChroma * 0.667, hue);
		const out: string[] = [];
		for (let i = 0; i <= 100; i++) {
			const t = i / 100;
			out.push(
				formatCss({
					l: seed.l + (targetL - seed.l) * t,
					c: seed.c * (1 - t),
					h: hue,
					alpha: 1,
				}),
			);
		}
		return out;
	};
	const minPanel = (css: string): number =>
		panelCss.length === 0 ? Infinity : Math.min(...panelCss.map((p) => contrast(css, p)));
	let best: string | null = null;
	let bestMin = -1;
	for (const towardDark of [true, false]) {
		for (const css of sweep(towardDark)) {
			if (contrast(css, tintCss) < tintFloor) continue;
			const m = minPanel(css);
			if (m >= panelFloor) return css;
			if (m > bestMin) {
				bestMin = m;
				best = css;
			}
		}
	}
	return best ?? readableOnTint(tint, hue, tintFloor);
}

/**
 * A vivid on-surface tone color: the ink at `hue` carrying `targetChroma` (the tone's own
 * theme-scaled chroma, so it reads as punchy as the solid rather than gamut-max neon, and
 * stays perceptually even across hues) at the lightness that best clears `floor` against
 * every surface in `panels`. Distinct from `-text`, which is muted because it must also read
 * on the soft tint and so overshoots panel contrast at the cost of chroma. Sweeps lightness
 * toward the panels' contrasting pole and keeps the candidate holding the most of the target
 * chroma while clearing the floor — so light mode (dark ink on light panels) stays as punchy
 * as the gamut allows there, not collapsed.
 */
function vividOnPanel(hue: number, panels: OklchColor[], floor: number, targetChroma: number): string {
	const panelCss = panels.map((p) => formatCss(p));
	const minPanel = (css: string): number =>
		panelCss.length === 0 ? Infinity : Math.min(...panelCss.map((p) => contrast(css, p)));
	const avgL = panels.reduce((sum, p) => sum + p.l, 0) / Math.max(1, panels.length);
	const towardLight = avgL < 0.5;
	let best: string | null = null;
	let bestChroma = -1;
	for (let i = 0; i <= 80; i++) {
		const t = i / 80;
		const l = towardLight ? 0.5 + t * 0.45 : 0.5 - t * 0.42;
		// INFO: chroma stays capped at the target so the vivid never blows out to neon.
		const chroma = clampToGamut(oklch(l, targetChroma, hue)).c;
		const css = formatCss(oklch(l, chroma, hue));
		if (minPanel(css) >= floor && chroma > bestChroma) {
			bestChroma = chroma;
			best = css;
		}
	}
	// INFO: when no ink at this chroma clears AA, fall back to the most-contrasting achromatic pole.
	return best ?? (towardLight ? "#ffffff" : "#000000");
}

/**
 * The accent anchor used when no accent is specified (no `--accent` pin and no
 * `anchors.accent`). Deterministic and gamut-safe: rotate the background hue by a
 * fixed angle toward a vivid accent, falling back to a fixed blue when the
 * background (or, secondarily, the foreground) is too achromatic to carry a hue.
 * Lightness and chroma are fixed at vivid-accent values, then gamut-clamped.
 */
function deriveAccentAnchor(bg: OklchColor, fg: OklchColor): OklchColor {
	const sourceHue =
		bg.c >= ACHROMATIC_CHROMA
			? bg.h
			: fg.c >= ACHROMATIC_CHROMA
				? fg.h
				: undefined;
	const hue =
		sourceHue === undefined
			? DERIVED_ACCENT_FALLBACK_HUE
			: (((sourceHue + DERIVED_ACCENT_HUE_ROTATION) % 360) + 360) % 360;
	return clampToGamut(oklch(DERIVED_ACCENT_L, DERIVED_ACCENT_C, hue));
}

function shadowString(
	scheme: Scheme,
	level: number,
	vibrancy: number,
	preset: PresetDefaults,
): string {
	if (level <= 0) return "none";
	const baseAlpha =
		(scheme === "dark" ? 0.5 : 0.16) + vibrancy * 0.1 + preset.elevationAlphaBoost;
	const y = Math.max(1, Math.round(level * 2 * preset.elevationStrengthMul));
	const blur = Math.max(1, Math.round(level * 4 * preset.elevationStrengthMul));
	const spread = Math.max(0, level - 3);
	const alpha = Math.min(0.92, baseAlpha + level * 0.04);
	const ambientY = Math.max(1, Math.round(level / 2));
	const ambientBlur = Math.max(1, Math.round(level * 2 * preset.elevationStrengthMul));
	const ambientAlpha = Math.min(0.7, alpha * 0.6);
	return [
		`0 ${y}px ${blur}px ${spread}px rgba(0, 0, 0, ${alpha.toFixed(2)})`,
		`0 ${ambientY}px ${ambientBlur}px 0 rgba(0, 0, 0, ${ambientAlpha.toFixed(2)})`,
	].join(", ");
}

function paletteRamp(
	register: TokenRegister,
	hue: string,
	spec: { h: number; c: number; l?: number } | "gray" | "white" | "black",
	scheme: Scheme,
	vibrancy: number,
	floor: number,
	preset: PresetDefaults,
	accent: OklchColor,
	panels: OklchColor[],
	pinnedBase?: OklchColor,
): void {
	const set = (suffix: string, color: OklchColor): void => {
		register[suffix ? `--color-${hue}-${suffix}` : `--color-${hue}`] = formatCss(color);
	};

	const family = (solid: string, bg: string, fg: string, text: string, vivid: string): void => {
		register[`--${hue}`] = solid;
		register[`--${hue}-bg`] = bg;
		register[`--${hue}-fg`] = fg;
		register[`--${hue}-text`] = text;
		register[`--${hue}-vivid`] = vivid;
	};

	const page = panels[0] as OklchColor;
	const offPage = (fill: OklchColor): OklchColor =>
		separateFillFromSurface(fill, page, SURFACE_SEPARATION, floor);

	const grayscale = (lights: [number, number, number, number], chroma: number): void => {
		const stops = lights.map((l) => oklch(l, chroma, 0));
		const baseStop = stops[2] as OklchColor;
		const solidBase = offPage(pinnedBase ?? baseStop);
		const subtleStop = stops[0] as OklchColor;
		const strongStop = liftStopForContrast(stops[3] as OklchColor, formatCss(subtleStop), AA + 0.2, (stops[3] as OklchColor).l >= subtleStop.l);
		// INFO: achromatic inks stay neutral; a hued ink reads as tinted gray on a gray chip.
		const stopInk = readableOnTint(baseStop, 0, AA + 0.3, 0);
		const solidInk = readableOnTint(solidBase, 0, AA + 0.3, 0);
		set("", baseStop);
		set("subtle", subtleStop);
		set("muted", stops[1] as OklchColor);
		set("base", baseStop);
		set("strong", strongStop);
		register[`--color-${hue}-contrast`] = stopInk;
		// INFO: achromatic poles can't read `strong` on `subtle` (same scale end), so the soft ink
		// sweeps the opposite pole; vivid is the chroma-0 ink that lands on the contrasting pole.
		family(
			formatCss(solidBase),
			formatCss(subtleStop),
			solidInk,
			readableOnTint(subtleStop, 0, AA + 0.2, 0),
			vividOnPanel(0, panels, floor, 0),
		);
	};

	if (spec === "white") {
		grayscale([0.82, 0.9, 0.97, 1], 0);
		return;
	}
	if (spec === "black") {
		grayscale([0.05, 0.12, 0.2, 0.32], 0);
		return;
	}
	if (spec === "gray") {
		grayscale(scheme === "dark" ? [0.4, 0.55, 0.68, 0.82] : [0.82, 0.68, 0.55, 0.4], 0.005);
		return;
	}

	// INFO: named-hue chroma is floored so a near-gray accent stays recognizable, and the lightness
	// ladder biases gently toward the accent's lightness.
	const accentChromaFactor = Math.max(0.5, Math.min(1.6, accent.c / NEUTRAL_ACCENT_CHROMA));
	const chroma = spec.c * accentChromaFactor * (0.6 + vibrancy * 0.7) * preset.paletteChromaMul;
	const baseL = scheme === "dark" ? 0.7 : 0.55;
	const lBias = Math.max(-0.06, Math.min(0.06, (accent.l - baseL) * 0.25));
	const ladderL = (scheme === "dark" ? [0.45, 0.58, baseL, 0.82] : [0.78, 0.66, baseL, 0.42]).map(
		(l) => Math.max(0.05, Math.min(0.97, l + lBias + (spec.l ?? 0))),
	);
	const ladderC = [chroma * 0.7, chroma * 0.9, chroma, chroma * 0.85];
	const stops = ladderL.map((l, i) =>
		clampToGamut(oklch(l as number, ladderC[i] as number, spec.h)),
	);
	const base = stops[2] as OklchColor;
	// INFO: a pinned tone solid builds the four-token family around the pin while the `--color-*`
	// swatch ramp keeps its derived lightness ladder.
	const solidBase = pinnedBase ?? base;
	const subtleStop = stops[0] as OklchColor;
	const strongStop = liftStopForContrast(stops[3] as OklchColor, formatCss(subtleStop), AA + 0.2, (stops[3] as OklchColor).l >= subtleStop.l);
	const contrast = readableOnTint(solidBase, spec.h, Math.max(floor, AA + 0.3));
	set("", base);
	set("subtle", subtleStop);
	set("muted", stops[1] as OklchColor);
	set("base", base);
	set("strong", strongStop);
	register[`--color-${hue}-contrast`] = contrast;
	// INFO: tone `-bg` is a soft wash near `--bg-0` (a fraction of the chroma), not the swatch `subtle`
	// chip; `-text` is derived to clear AA on that wash.
	const bg0p = panels[0] as OklchColor;
	const washL = scheme === "dark" ? Math.max(0.2, bg0p.l + 0.08) : Math.min(0.92, bg0p.l - 0.04);
	const bgTint = ensureTextHeadroom(oklch(washL, chroma * 0.35, spec.h), scheme, AA + 0.3);
	const bgText = readableHuedOnTintAndPanel(bgTint, spec.h, AA + 0.3, panels.slice(1), AA + 0.05, chroma);
	family(
		formatCss(solidBase),
		formatCss(bgTint),
		contrast,
		bgText,
		vividOnPanel(spec.h, panels, floor, chroma),
	);
}

/**
 * The honest derivation lineage for a single `derive` invocation: every produced
 * token expressed as a {@link TokenNode} whose `refs` name the tokens it derives
 * from and whose `resolve` recomputes its value. `resolveGraph(buildGraph(preset,
 * opts))` reconstructs the register, so the graph — not a side-channel — is the
 * source of the output. Pinned constraints enter as `value` nodes that downstream
 * tokens reference, preserving the pin re-entry semantics: a dependent re-solves
 * around the pin yet still declares it as a ref.
 *
 * Color tokens whose values depend on contrast-coupled OKLCH math compute through
 * shared intermediates captured in this builder's scope; their `refs` remain
 * honest (they name the anchor / knob / token inputs the math consumed) even
 * though the `resolve` closure returns a precomputed string rather than reparsing
 * its refs. Structural and scale tokens (space / text / radius / fonts / …) are
 * pure functions of their knob inputs.
 */
/** A foreground's own lightness implies the room it wants: light ink wants a dark room, dark ink a light one. */
function schemeFromFg(fg: OklchColor): Scheme {
	return fg.l >= 0.5 ? "dark" : "light";
}

/**
 * A surface synthesized for `scheme` when no background is given: placed at the algorithm's own
 * signature surface depth (so a derived theme keeps the algorithm's contrast character) and washed
 * faintly toward `hue`, with text headroom guaranteed so an ink can always clear it.
 */
function deriveSurface(
	scheme: Scheme,
	hue: number,
	chroma: number,
	depth: number,
	floor: number,
): OklchColor {
	const l = scheme === "dark" ? depth : 1 - depth;
	return ensureTextHeadroom(oklch(l, chroma, hue), scheme, floor);
}

interface CompletedAnchors {
	bg: OklchColor;
	fg: OklchColor;
	accent: OklchColor;
	scheme: Scheme;
	/** True when the accent was chosen (provided as a token value or baked as the algorithm's default)
	 * rather than synthesized — a chosen accent is honored verbatim, only a synthesized one is shaped. */
	accentExplicit: boolean;
}

/**
 * The algorithm's base response to *whatever the caller specified* — including nothing. The only
 * explicit inputs are the token values the caller provides; every token left unspecified is derived
 * from the ones that are, never backfilled from a fixed constant. So an accent alone grows a whole
 * room around it (a surface washed toward its hue, an ink for contrast), a foreground alone picks
 * its own scheme and a surface at the opposite pole, and the bare call falls to the algorithm's
 * signature default. A `scheme` knob overrides the inferred pole, flipping a given background's
 * lightness across 0.5 to honor it while keeping its hue and chroma.
 */
function completeAnchors(preset: PresetDefaults, opts: DeriveOptions): CompletedAnchors {
	const pin = opts.constraints ?? {};
	const givenBg = parsePin(pin["--bg-0"]);
	const givenFg = parsePin(pin["--fg-0"]);
	const givenAccent = parsePin(pin["--accent"]);

	const baseScheme = schemeOf(toOklchColor(preset.defaultAnchors.bg));
	const scheme: Scheme =
		opts.knobs?.scheme ?? (givenBg ? schemeOf(givenBg) : givenFg ? schemeFromFg(givenFg) : baseScheme);

	const anchors = preset.anchorsByScheme?.[scheme] ?? preset.defaultAnchors;

	const defBg = toOklchColor(anchors.bg);
	const defFg = toOklchColor(anchors.fg);
	const defScheme = schemeOf(defBg);
	const surfaceDepth = defScheme === "dark" ? defBg.l : 1 - defBg.l;
	const floor = Math.max(ENFORCE, preset.contrastFloor);

	let bg: OklchColor;
	if (givenBg) {
		bg = scheme === schemeOf(givenBg) ? givenBg : withLightness(givenBg, 1 - givenBg.l);
	} else if (givenAccent || givenFg) {
		const hue = givenAccent?.h ?? (givenFg as OklchColor).h;
		const tint = givenAccent ? DERIVED_SURFACE_TINT_C : 0.005;
		bg = deriveSurface(scheme, hue, tint, surfaceDepth, floor);
	} else {
		bg = scheme === defScheme ? defBg : withLightness(defBg, 1 - defBg.l);
	}

	const fg = givenFg ?? defFg;
	const accentExplicit = givenAccent !== null || anchors.accent !== undefined;
	const accent =
		givenAccent ?? (anchors.accent ? toOklchColor(anchors.accent) : deriveAccentAnchor(bg, fg));

	return { bg, fg, accent, scheme, accentExplicit };
}

/** A pinned color value parsed to OKLCH, or null if absent / unparseable. */
function parsePin(value: string | undefined): OklchColor | null {
	if (!value) return null;
	try {
		const o = toOklchColor(value);
		if (Number.isNaN(o.l) || Number.isNaN(o.c)) return null;
		return o;
	} catch {
		return null;
	}
}

/** As {@link parsePin}, but only when the pin carries a usable hue — the gate for re-hueing a derived family around it. */
function parseChromaticPin(value: string | undefined): OklchColor | null {
	const o = parsePin(value);
	if (!o || Number.isNaN(o.h) || o.c < ACHROMATIC_CHROMA) return null;
	return o;
}

/** The catalog hue angle for a named palette color (achromatic entries report 0). */
function paletteHueAngle(name: string): number {
	const spec = PALETTE_HUES[name];
	return typeof spec === "object" ? spec.h : 0;
}

/** The hue a status role inherits from its named palette color, following a pin on that color. */
function resolveStatusHue(role: string, pinned: TokenRegister): number {
	const name = STATUS_TO_HUE[role as keyof typeof STATUS_TO_HUE] ?? "red";
	const pin = parseChromaticPin(
		pinned[`--${name}`] ?? pinned[`--color-${name}-base`] ?? pinned[`--color-${name}`],
	);
	return pin ? pin.h : paletteHueAngle(name);
}

/**
 * How far a status role is held from the accent, in degrees of hue.
 *
 * Measured rather than chosen: walking an accent through `--danger` at the chroma a solid fill
 * carries, the two read as one color across roughly a 40 degree arc, and are comfortably distinct by
 * 45. Thirty clears the measured arc with margin on both sides.
 */
const STATUS_ACCENT_MIN_HUE_SEPARATION = 30;

/**
 * The status roles held off the accent's hue by the full arc.
 *
 * `danger` alone: no blessed algorithm ships a red accent, so the arc only bites the author who brings
 * a red brand. Every other role is guarded by measured distance instead, and moves only as far as it
 * takes to stop reading as the accent, so a blue `--info` beside a blue accent turns a few degrees
 * rather than the whole arc into violet.
 */
const ACCENT_COLLISION_GUARDED = new Set(["danger"]);

/**
 * Pushes a status role off the accent's hue when the two collide.
 *
 * A brand accent is an input and a status hue is a promise, so an accent that lands on one makes the
 * primary and the destructive control render as the same button while every contrast pair still
 * passes. The role moves rather than the accent, because the accent is what the author asked for.
 *
 * It moves to whichever side of the accent it already sat on, so it travels the shortest distance that
 * clears and keeps its identity: a `danger` pushed off a red accent stays a warm red rather than
 * swinging to magenta. Dead-on, it takes the side leaving it furthest from the other status roles.
 *
 * A hard minimum separation cannot be continuous everywhere: a circle minus an arc has nowhere to send
 * the excluded region's interior, so the role's hue jumps exactly once as an accent sweeps past. That
 * single discontinuity is inherent to the constraint rather than to this rule, and
 * `accent-status-collision.test.ts` pins the count at one so a future change cannot quietly add a
 * second.
 */
function separateFromAccent(roleHue: number, accentHue: number, otherHues: readonly number[]): number {
	const delta = hueDelta(accentHue, roleHue);
	if (Math.abs(delta) >= STATUS_ACCENT_MIN_HUE_SEPARATION) return roleHue;
	if (delta !== 0) return accentHue + Math.sign(delta) * STATUS_ACCENT_MIN_HUE_SEPARATION;

	const clearance = (candidate: number): number =>
		otherHues.reduce((min, other) => Math.min(min, Math.abs(hueDelta(candidate, other))), 360);
	const ahead = accentHue + STATUS_ACCENT_MIN_HUE_SEPARATION;
	const behind = accentHue - STATUS_ACCENT_MIN_HUE_SEPARATION;
	return clearance(ahead) >= clearance(behind) ? ahead : behind;
}

/**
 * A single derivation is pure in `(preset, opts)`, and a live editor asks for the same one
 * several ways at once: `derive` resolves the graph, `lineage` reads its edges, an inspector
 * reads it again. Without this they each pay a full OKLCH pass over the whole register. The
 * cache is per-preset and bounded — a slider drag mints a new key per settled value, so it
 * evicts oldest-first rather than growing for the life of the page.
 */
const GRAPH_CACHE_LIMIT = 16;
const graphCaches = new WeakMap<PresetDefaults, Map<string, TokenNode[]>>();

export function buildGraph(preset: PresetDefaults, opts: DeriveOptions): TokenNode[] {
	let cache = graphCaches.get(preset);
	if (!cache) graphCaches.set(preset, (cache = new Map()));
	const key = JSON.stringify(opts ?? {});
	const hit = cache.get(key);
	if (hit) return hit;
	const nodes = buildGraphUncached(preset, opts);
	cache.set(key, nodes);
	if (cache.size > GRAPH_CACHE_LIMIT) {
		const oldest = cache.keys().next().value as string;
		cache.delete(oldest);
	}
	return nodes;
}

function buildGraphUncached(preset: PresetDefaults, opts: DeriveOptions): TokenNode[] {
	const completed = completeAnchors(preset, opts);
	const bg = completed.bg;
	const fgAnchor = completed.fg;
	const pinned: TokenRegister = opts.constraints ?? {};
	const accent = pinned["--accent"] ? toOklchColor(pinned["--accent"]) : completed.accent;

	const scheme: Scheme = completed.scheme;
	const knobs: Knobs = opts.knobs ?? {};
	const { strategy, split: accentSplit, shiftStep } = resolveAccentKnobs(preset, knobs);
	const band = contrastBandFloor(knobs);
	const floor = Math.max(ENFORCE, preset.contrastFloor, (band ?? 0) + 0.2);
	const extreme = preset.extreme === true;
	let vibrancy = vibrancyOf(knobs, preset);
	if (extreme) vibrancy = 1;
	const typeScale = typeScaleOf(knobs);
	const radiusScale = radiusScaleOf(knobs);
	const density = densityOf(knobs);
	const fonts = fontsOf(knobs);

	const surfaceRamp = typeof knobs.surfaceRamp === "number" ? knobs.surfaceRamp : defaultSurfaceRamp(scheme);

	const nodes: TokenNode[] = [];
	const lit = (name: TokenName, value: string, refs?: TokenName[]): void => {
		nodes.push(refs && refs.length ? { name, value, refs } : { name, value });
	};

	const pinKeys = new Set<TokenName>(Object.keys(pinned));
	const refIfPinned = (...names: TokenName[]): TokenName[] =>
		names.filter((n) => pinKeys.has(n));

	lit("--scheme", scheme);

	const pinnedSurface = (token: TokenName, derived: OklchColor): OklchColor =>
		pinned[token] ? toOklchColor(pinned[token] as string) : derived;

	const bg0 = pinned["--bg-0"]
		? toOklchColor(pinned["--bg-0"])
		: extreme
			? oklch(scheme === "dark" ? 0 : 1, 0, 0)
			: ensureTextHeadroom(
					withLightness(bg, bg.l + surfaceRamp),
					scheme,
					floor,
				);
	const surfacePins = SURFACES.map((name) =>
		pinned[name] ? toOklchColor(pinned[name] as string) : null,
	);
	const ladder = solveSurfaceLadder(surfacePins, bg0.l, surfaceRamp);
	const surfaceRefs = (index: number): TokenName[] => [
		...new Set([...refIfPinned("--bg-0"), ...(ladder.sources[index] as TokenName[])]),
	];
	const surfaceColors: OklchColor[] = SURFACES.map(
		(_, index) =>
			surfacePins[index] ?? withLightness(bg0, ladder.lightness[index] as number),
	);
	SURFACES.forEach((name, index) => {
		lit(name, formatCss(surfaceColors[index] as OklchColor), surfaceRefs(index));
	});
	const fillSurfaces = SURFACE_ROLES.map((role) => surfaceColors[SURFACES.indexOf(role)] as OklchColor);
	const pageFloor = (fill: OklchColor): OklchColor =>
		floorFillOnSurfaces(fill, fillSurfaces, floor);

	const bottomStep = (ladder.lightness[1] as number) - (ladder.lightness[0] as number);
	lit(
		"--bg-sunken",
		formatCss(withLightness(bg0, (ladder.lightness[0] as number) - bottomStep)),
		[...new Set([...surfaceRefs(0), ...surfaceRefs(1)])],
	);

	lit("--scrim", formatCss(oklch(scheme === "dark" ? 0 : 0.1, 0, 0, 0.6)));

	const overlayBase = withLightness(bg0, scheme === "dark" ? bg0.l + 0.07 : bg0.l + 0.03);
	lit("--surface-overlay", formatCss(overlayBase), refIfPinned("--bg-0"));
	lit("--surface-glass", formatCss(withAlpha(overlayBase, extreme ? 1 : scheme === "dark" ? 0.62 : 0.68)), ["--surface-overlay"]);
	lit(
		"--surface-overlay-border",
		formatCss(
			withAlpha(withLightness(bg0, scheme === "dark" ? bg0.l + 0.25 : bg0.l - 0.2), 0.6),
		),
		refIfPinned("--bg-0"),
	);

	const fg0 = pinned["--fg-0"]
		? toOklchColor(pinned["--fg-0"])
		: extreme
			? bestTruePole(formatCss(bg0))
			: enforceContrastFloor(
					withLightness(
						fgAnchor,
						scheme === "dark" ? Math.max(fgAnchor.l, 0.9) : Math.min(fgAnchor.l, 0.2),
					),
					bg0,
					scheme,
					floor,
				);
	lit("--fg-0", formatCss(fg0), refIfPinned("--bg-0", "--fg-0"));
	lit("--fg-heading", formatCss(fg0), ["--fg-0"]);

	const fgBg0Css = formatCss(bg0);
	const fg0Contrast = emittedContrast(fg0, fgBg0Css);
	const panelRef = surfaceColors[PANEL_REF_INDEX] as OklchColor;
	const panelRefCss = formatCss(panelRef);
	const panelSurfaces = PANEL_SURFACES.map(
		(s) => surfaceColors[SURFACES.indexOf(s)] as OklchColor,
	);
	const rampFloor = extreme
		? Math.min(fg0Contrast, Math.max(floor, fg0Contrast * 0.66))
		: Math.min(floor, fg0Contrast);
	const conservativeFloorL = (target: number): number => {
		const againstBg0 = lightnessForContrast(fg0, bg0, fgBg0Css, target);
		const againstPanel = lightnessForContrast(fg0, panelRef, panelRefCss, target);
		return Math.abs(againstBg0 - fg0.l) <= Math.abs(againstPanel - fg0.l)
			? againstBg0
			: againstPanel;
	};
	const textLight = scheme === "dark";
	const enforceOnPanels = (color: OklchColor): OklchColor => {
		const onBg0 = enforceContrastFloor(color, bg0, scheme, floor);
		const sameSidePanels = panelSurfaces.filter((p) => p.l < 0.5 === textLight);
		if (sameSidePanels.length === 0) return onBg0;
		const panelCss = sameSidePanels.map((p) => formatCss(p));
		const minPanel = (c: OklchColor): number =>
			Math.min(...panelCss.map((p) => emittedContrast(c, p)));
		if (minPanel(onBg0) >= floor - 0.01) return onBg0;
		const targetL = textLight ? 1 : 0;
		let best = onBg0;
		let bestMin = minPanel(onBg0);
		for (let i = 1; i <= 100; i++) {
			const t = i / 100;
			const candidate = withLightness(onBg0, onBg0.l + (targetL - onBg0.l) * t);
			if (emittedContrast(candidate, fgBg0Css) < floor - 0.01) break;
			const m = minPanel(candidate);
			if (m > bestMin) {
				bestMin = m;
				best = candidate;
			}
			if (m >= floor) break;
		}
		return best;
	};
	// INFO: steps lightness keeping chroma+hue to clear the floor so a brand-toned text stays vivid,
	// unlike `enforceOnPanels` which desaturates to gray; falls back to that path when hue can't survive.
	const enforceChromaticOnPanels = (color: OklchColor): OklchColor => {
		const bg0Css = formatCss(bg0);
		const sameSidePanels = panelSurfaces.filter((p) => p.l < 0.5 === textLight);
		const refsCss = [bg0Css, ...sameSidePanels.map((p) => formatCss(p))];
		const minRef = (c: OklchColor): number =>
			Math.min(...refsCss.map((r) => emittedContrast(c, r)));
		if (minRef(color) >= floor - 0.01) return color;
		const targetL = textLight ? 1 : 0;
		for (let i = 1; i <= 100; i++) {
			const candidate = withLightness(color, color.l + (targetL - color.l) * (i / 100));
			if (minRef(candidate) >= floor) return candidate;
		}
		return enforceOnPanels(color);
	};
	const floorL = conservativeFloorL(rampFloor);
	for (let i = 1; i <= 3; i++) {
		const reduced = withLightness(fg0, fg0.l + (floorL - fg0.l) * (i / 3));
		lit(`--fg-${i}`, formatCss(reduced), ["--fg-0", ...refIfPinned("--bg-0")]);
	}
	lit(
		"--fg-disabled",
		formatCss(withLightness(fg0, conservativeFloorL(3))),
		["--fg-0", ...refIfPinned("--bg-0")],
	);
	const placeholderFloor = extreme ? rampFloor : Math.min(floor, fg0Contrast);
	const placeholderL = conservativeFloorL(placeholderFloor);
	lit(
		"--placeholder",
		formatCss(withLightness(fg0, placeholderL)),
		["--fg-0", ...refIfPinned("--bg-0")],
	);

	const accentFill = pinned["--accent"]
		? accent
		: completed.accentExplicit
			? pageFloor(accent)
			: pageFloor(
					fillWithTextHeadroom(
						accent.l,
						accent.c * (0.6 + vibrancy * 0.8) * preset.accentChromaMul,
						accent.h,
						floor,
					),
				);
	const accentValue = pinned["--accent"] ?? formatCss(accentFill);
	lit("--accent", accentValue, refIfPinned("--accent"));
	lit("--accent-fg", pickReadable(accentFill, TEXT_POLES, floor), ["--accent"]);

	const accentTextColor = enforceChromaticOnPanels(accentFill);
	const accentTextCss = formatCss(accentTextColor);
	// INFO: the soft tint is derived to clear AA against `--accent-text`, the ink painted on it.
	const pinnedAccentTint = parsePin(pinned["--accent-bg"]);
	const accentTint =
		pinnedAccentTint ??
		separateTintFromFill(
			liftStopForContrast(
				oklch(
					scheme === "dark" ? Math.max(0.2, bg0.l + 0.08) : Math.min(0.92, bg0.l - 0.04),
					accentFill.c * preset.accentTintChromaMul,
					accentFill.h,
				),
				accentTextCss,
				AA + 0.2,
				bestTruePole(accentTextCss) === TRUE_WHITE,
			),
			accentFill,
			accentTextCss,
			AA + 0.2,
			bestTruePole(accentTextCss) === TRUE_WHITE,
		);
	const accentTextOnTint = pinnedAccentTint
		? readableHuedOnTintAndPanel(accentTint, accentFill.h, AA + 0.3, panelSurfaces, AA + 0.05, accentFill.c)
		: accentTextCss;
	lit("--accent-bg", formatCss(accentTint), ["--accent", ...refIfPinned("--bg-0")]);
	lit("--accent-text", accentTextOnTint, ["--accent", ...refIfPinned("--bg-0")]);
	lit(
		"--accent-vivid",
		vividOnPanel(accentFill.h, [bg0, ...panelSurfaces], floor, accentFill.c),
		["--accent", ...refIfPinned("--bg-0")],
	);

	const pinnedNeutral = parsePin(pinned["--neutral"]);
	const neutralFill =
		pinnedNeutral ??
		pageFloor(
			fillWithTextHeadroom(scheme === "dark" ? 0.6 : 0.5, preset.neutralChroma, accentFill.h, floor),
		);
	const neutralTintHue = Number.isFinite(neutralFill.h) ? neutralFill.h : accentFill.h;
	lit("--neutral", formatCss(neutralFill), ["--accent", ...refIfPinned("--neutral")]);
	const neutralTextColor = extreme ? enforceOnPanels(neutralFill) : enforceChromaticOnPanels(neutralFill);
	const neutralTextCss = formatCss(neutralTextColor);
	const neutralInkRefs = [bg0, ...panelSurfaces.filter((p) => p.l < 0.5 === textLight)].map((s) => formatCss(s));
	const neutralVividColor = (() => {
		const clearsAAA = (c: OklchColor): boolean => neutralInkRefs.every((r) => emittedContrast(c, r) >= AAA);
		const towardL = textLight ? 1 : 0;
		let candidate = neutralTextColor;
		for (let i = 1; i <= 100 && !clearsAAA(candidate); i++) {
			candidate = withLightness(neutralTextColor, neutralTextColor.l + (towardL - neutralTextColor.l) * (i / 100));
		}
		return candidate;
	})();
	const neutralTintSeed = oklch(
		scheme === "dark" ? Math.max(0.2, bg0.l + 0.06) : Math.min(0.92, bg0.l - 0.04),
		0.005,
		neutralTintHue,
	);
	const neutralTintTarget = AA + 0.2;
	const neutralTintLeaned = liftStopForContrast(
		neutralTintSeed,
		neutralTextCss,
		neutralTintTarget,
		neutralTextColor.l < 0.5,
	);
	const neutralTint =
		contrast(formatCss(neutralTintLeaned), neutralTextCss) >= neutralTintTarget
			? neutralTintLeaned
			: liftStopForContrast(neutralTintSeed, neutralTextCss, neutralTintTarget, neutralTextColor.l >= 0.5);
	lit("--neutral-bg", formatCss(neutralTint), ["--accent", ...refIfPinned("--bg-0")]);
	lit("--neutral-fg", pickReadable(neutralFill, TEXT_POLES, floor), ["--neutral"]);
	lit("--neutral-text", neutralTextCss, ["--neutral", ...refIfPinned("--bg-0")]);
	lit("--neutral-vivid", formatCss(neutralVividColor), ["--neutral-text", ...refIfPinned("--bg-0")]);

	const lineSeed = extreme
		? oklch(scheme === "dark" ? 0.7 : 0.3, 0, 0)
		: withLightness(bg0, scheme === "dark" ? bg0.l + 0.12 : bg0.l - 0.12);
	lit("--line", formatCss(borderForContrast(lineSeed, bg0, BORDER_SEPARATION)), refIfPinned("--bg-0"));
	const line2Seed = extreme
		? oklch(scheme === "dark" ? 0.85 : 0.15, 0, 0)
		: withLightness(bg0, scheme === "dark" ? bg0.l + 0.2 : bg0.l - 0.2);
	const line2Color = borderForContrast(line2Seed, bg0, DIVIDER_SEPARATION);
	lit("--line-2", formatCss(line2Color), refIfPinned("--bg-0"));

	lit("--scrollbar-track", "transparent");
	lit("--scrollbar-thumb", formatCss(line2Color), ["--line-2", ...refIfPinned("--bg-0")]);
	lit(
		"--scrollbar-thumb-hover",
		formatCss(withLightness(line2Color, line2Color.l + (scheme === "dark" ? 0.12 : -0.12))),
		["--scrollbar-thumb"],
	);

	const ringSurfaces = RING_SURFACE_INDICES.map((index) => surfaceColors[index] as OklchColor);
	const ringColor = ringForContrast(
		withAlpha(accentFill, 0.7),
		ringSurfaces,
		preset.declaredFocusRingFloor,
	);
	const ringRefs: TokenName[] = ["--accent", ...refIfPinned("--bg-0")];
	lit("--ring", formatCss(ringColor), ringRefs);
	lit("--ring-bg", formatCss(withAlpha(ringColor, 0.18)), ["--ring"]);

	const fieldBg = pinnedSurface("--field-bg", withLightness(bg0, scheme === "dark" ? bg0.l - 0.03 : bg0.l + 0.02));
	lit("--field-bg", formatCss(fieldBg), refIfPinned("--bg-0"));
	const fieldBorderSeed = extreme
		? oklch(scheme === "dark" ? 0.8 : 0.2, 0, 0)
		: withLightness(bg0, scheme === "dark" ? bg0.l + 0.16 : bg0.l - 0.16);
	lit(
		"--field-border",
		formatCss(borderForContrast(fieldBorderSeed, fieldBg, BORDER_SEPARATION)),
		refIfPinned("--bg-0"),
	);
	const lineStrong = [fieldBg, ...fillSurfaces].reduce(
		(edge, surface) => borderForContrast(edge, surface, CONTROL_EDGE_FLOOR),
		fieldBorderSeed,
	);
	lit("--line-strong", formatCss(lineStrong), [...new Set([...refIfPinned("--bg-0"), ...refIfPinned("--field-bg")])]);

	lit(
		"--accent-hover",
		formatCss(withLightness(accentFill, accentFill.l + (scheme === "dark" ? 0.06 : -0.06))),
		["--accent"],
	);
	lit(
		"--accent-active",
		formatCss(withLightness(accentFill, accentFill.l + (scheme === "dark" ? -0.06 : 0.06))),
		["--accent"],
	);
	const accentDisplay = toOklchColor(accentValue);
	interface AccentDelta {
		dL: number;
		dC: number;
		dH: number;
	}
	const accentDelta = (from: OklchColor, to: OklchColor): AccentDelta => ({
		dL: to.l - from.l,
		dC: to.c - from.c,
		dH: hueDelta(from.h, to.h),
	});
	const applyAccentDelta = (from: OklchColor, delta: AccentDelta): OklchColor => {
		const rawL = from.l + delta.dL;
		const l =
			delta.dL === 0
				? Math.min(1, Math.max(0, rawL))
				: Math.min(ACCENT_RAMP_L_MAX, Math.max(ACCENT_RAMP_L_MIN, rawL));
		return {
			l,
			c: Math.max(0, from.c + delta.dC),
			h: (((from.h + delta.dH) % 360) + 360) % 360,
			alpha: 1,
		};
	};
	const emitAccent = (color: OklchColor): string => {
		const maxC = clampToGamut({ l: color.l, c: color.c, h: color.h, alpha: 1 }).c;
		return formatCss({ ...color, c: Math.min(color.c, maxC) });
	};
	const a1 = accentDisplay;
	const fanBase: OklchColor = { ...a1, c: Math.max(a1.c, FAN_MIN_CHROMA) };
	const hueFanBase: OklchColor = chromaCapableBase(fanBase);
	const rotate = (deg: number): AccentDelta => ({ dL: 0, dC: 0, dH: deg });
	const fanned = (n: string, derived: OklchColor): OklchColor =>
		pinned[`--accent-${n}`] ? toOklchColor(pinned[`--accent-${n}`] as string) : derived;
	let a2: OklchColor;
	let a3: OklchColor;
	let a4: OklchColor;
	let a2Refs: TokenName[];
	let a3Refs: TokenName[];
	let a4Refs: TokenName[];
	if (strategy === "fan") {
		// INFO: pin either flank and the other mirrors its hue across the accent; lightness and chroma
		// stay the fan base's throughout (constant-L/C fan).
		const mirrorOf = (c: OklchColor): OklchColor => applyAccentDelta(hueFanBase, rotate(-hueDelta(a1.h, c.h)));
		const a2Pin = pinned["--accent-2"];
		const a3Pin = pinned["--accent-3"];
		let a2Derived = applyAccentDelta(hueFanBase, rotate(-accentSplit));
		let a3Derived = applyAccentDelta(hueFanBase, rotate(accentSplit));
		if (a2Pin && !a3Pin) a3Derived = mirrorOf(toOklchColor(a2Pin as string));
		else if (a3Pin && !a2Pin) a2Derived = mirrorOf(toOklchColor(a3Pin as string));
		a2 = fanned("2", a2Derived);
		a3 = fanned("3", a3Derived);
		a4 = fanned("4", applyAccentDelta(hueFanBase, rotate(fanFourthOffset(a1.h, a2.h, a3.h))));
		a2Refs = a3Pin && !a2Pin ? ["--accent", "--accent-3"] : ["--accent"];
		a3Refs = a2Pin && !a3Pin ? ["--accent", "--accent-2"] : ["--accent"];
		a4Refs = a2Pin || a3Pin ? ["--accent", "--accent-2", "--accent-3"] : ["--accent"];
	} else if (strategy === "shade") {
		// INFO: 2/3/4 hold the accent's hue and step lightness (tint up, two shades down), so a
		// near-gray accent still yields four distinguishable rungs where a hue rotation is a no-op.
		const rungs = shadeLadderRungs(fanBase.l);
		a2 = fanned("2", applyAccentDelta(fanBase, { dL: rungs[0], dC: 0, dH: 0 }));
		a3 = fanned("3", applyAccentDelta(fanBase, { dL: rungs[1], dC: 0, dH: 0 }));
		a4 = fanned("4", applyAccentDelta(fanBase, { dL: rungs[2], dC: 0, dH: 0 }));
		a2Refs = ["--accent"];
		a3Refs = ["--accent"];
		a4Refs = ["--accent"];
	} else if (strategy === "duo") {
		// INFO: `--accent` and `--accent-2` are both brand inputs; 3/4 are their shades, placed at the
		// pair's mean lightness stepped away from the surface so they read as a matched pair.
		a2 = fanned("2", applyAccentDelta(fanBase, rotate(accentSplit)));
		const midL = (a1.l + a2.l) / 2;
		const away = scheme === "dark" ? 1 : -1;
		const room = (dir: number): boolean => {
			const target = midL + dir * DUO_L_STEP;
			return target <= ACCENT_RAMP_L_MAX && target >= ACCENT_RAMP_L_MIN;
		};
		const dir = room(away) ? away : -away;
		const steppedL = Math.min(ACCENT_RAMP_L_MAX, Math.max(ACCENT_RAMP_L_MIN, midL + dir * DUO_L_STEP));
		const shadeL = chromaCapableBase({ l: steppedL, c: FAN_MIN_CHROMA, h: a1.h, alpha: 1 }).l;
		const shadeOf = (brand: OklchColor): OklchColor => ({
			l: shadeL,
			c: Math.max(brand.c, FAN_MIN_CHROMA),
			h: brand.h,
			alpha: 1,
		});
		const firstShade = shadeOf(a1);
		const secondShade = shadeOf(a2);
		// INFO: two brands only separate their shades by hue, and an achromatic brand has none to give —
		// a gray second brand lands both on the floored chroma at hue 0, so they step apart instead.
		const shadesRead = Math.abs(hueDelta(firstShade.h, secondShade.h)) * Math.min(firstShade.c, secondShade.c);
		const stepped =
			shadesRead < ACCENT_FAMILY_HUE_ARC
				? { ...secondShade, l: Math.min(ACCENT_RAMP_L_MAX, Math.max(ACCENT_RAMP_L_MIN, shadeL - dir * DUO_L_STEP)) }
				: secondShade;
		a3 = fanned("3", firstShade);
		a4 = fanned("4", stepped);
		a2Refs = ["--accent"];
		a3Refs = ["--accent", "--accent-2"];
		a4Refs = ["--accent-2", "--accent"];
	} else {
		// INFO: `step` chains each accent one hue-step past the last off `fanBase` (not `a1`), holding
		// the walk at floored chroma for a near-gray accent.
		a2 = fanned("2", applyAccentDelta(hueFanBase, rotate(shiftStep)));
		a3 = fanned("3", applyAccentDelta(a2, accentDelta(hueFanBase, a2)));
		a4 = fanned("4", applyAccentDelta(a3, accentDelta(a2, a3)));
		a2Refs = ["--accent", "--accent-shift-step"];
		a3Refs = ["--accent-2", "--accent"];
		a4Refs = ["--accent-3", "--accent-2"];
	}
	lit("--accent-2", emitAccent(a2), a2Refs);
	lit("--accent-3", emitAccent(a3), a3Refs);
	lit("--accent-4", emitAccent(a4), a4Refs);
	lit("--accent-shift-step", String(shiftStep));

	const emitAccentFamily = (n: string, raw: OklchColor): void => {
		const color = toOklchColor(emitAccent(raw));
		lit(`--accent-${n}-fg`, pickReadable(color, TEXT_POLES, floor), [`--accent-${n}`]);
		const tint = pinnedSurface(
			`--accent-${n}-bg`,
			oklch(
				scheme === "dark" ? Math.max(0.2, bg0.l + 0.08) : Math.min(0.92, bg0.l - 0.04),
				color.c * preset.accentTintChromaMul,
				color.h,
			),
		);
		lit(`--accent-${n}-bg`, formatCss(tint), [`--accent-${n}`, ...refIfPinned("--bg-0")]);
		lit(
			`--accent-${n}-text`,
			readableHuedOnTintAndPanel(tint, color.h, AA + 0.3, panelSurfaces, AA + 0.05, color.c),
			[`--accent-${n}-bg`, ...refIfPinned("--bg-0")],
		);
		lit(
			`--accent-${n}-vivid`,
			vividOnPanel(color.h, [bg0, ...panelSurfaces], floor, color.c),
			[`--accent-${n}`, ...refIfPinned("--bg-0")],
		);
	};
	emitAccentFamily("2", a2);
	emitAccentFamily("3", a3);
	emitAccentFamily("4", a4);
	lit("--selection-cue", extreme || knobs.cues === "redundant" ? "marker" : "tint");

	const statusChroma = Math.max(0.12, accent.c) * (0.6 + vibrancy * 0.7) * preset.statusChromaMul;
	const accentIsChromatic = accent.c >= ACHROMATIC_CHROMA;
	const statusRoles = Object.keys(STATUS_TO_HUE);
	const statusFillL = scheme === "dark" ? 0.62 : 0.52;
	const fillAtHue = (hue: number): OklchColor => fillWithTextHeadroom(statusFillL, statusChroma, hue, floor);
	const readsAsAccent = (hue: number): boolean =>
		oklabDistance(formatCss(floorFillOnSurfaces(fillAtHue(hue), fillSurfaces, floor)), formatCss(accentFill)) < ACCENT_STATUS_SEPARATION;
	const statusHues = new Map<string, number>();
	const statusHueOf = (role: string): number => {
		const known = statusHues.get(role);
		if (known !== undefined) return known;
		const pinnedFill = parseChromaticPin(pinned[`--${role}`]);
		const namedHue = resolveStatusHue(role, pinned);
		const others = statusRoles.filter((other) => other !== role).map((other) => resolveStatusHue(other, pinned));
		let hue = namedHue;
		if (pinnedFill) hue = pinnedFill.h;
		else if (accentIsChromatic && ACCENT_COLLISION_GUARDED.has(role)) hue = separateFromAccent(namedHue, accent.h, others);
		else if (accentIsChromatic && readsAsAccent(namedHue)) {
			const pushed = separateFromAccent(namedHue, accentFill.h, others);
			const side = Math.sign(hueDelta(namedHue, pushed)) || Math.sign(hueDelta(accentFill.h, namedHue)) || 1;
			hue = namedHue + side * STATUS_ACCENT_MIN_HUE_SEPARATION;
			for (let step = 2; step < STATUS_ACCENT_MIN_HUE_SEPARATION; step += 2) {
				if (!readsAsAccent(namedHue + side * step)) {
					hue = namedHue + side * step;
					break;
				}
			}
		}
		statusHues.set(role, hue);
		return hue;
	};
	const statusBaseFill = (role: string): OklchColor => fillAtHue(statusHueOf(role));
	const strongStatusFills = statusRoles.map(
		(role) =>
			parsePin(pinned[`--${role}`]) ??
			walkFillOffSurfaces(statusBaseFill(role), fillSurfaces, FILL_SURFACE_TARGET, floor).found,
	);
	const statusFloorHolds =
		strongStatusFills.every((fill) => fill !== null) &&
		strongStatusFills.every((a, i) =>
			strongStatusFills.every((b, j) => j <= i || oklabDistance(formatCss(a as OklchColor), formatCss(b as OklchColor)) >= STATUS_SEPARATION),
		);
	for (const [index, role] of statusRoles.entries()) {
		const effectivePin = parsePin(pinned[`--${role}`]);
		const roleHue = statusHueOf(role);
		const fill =
			effectivePin ??
			(statusFloorHolds
				? (strongStatusFills[index] as OklchColor)
				: separateFillFromSurface(statusBaseFill(role), bg0, SURFACE_SEPARATION, floor));
		const tintL = scheme === "dark" ? Math.min(0.3, bg0.l + 0.08) : Math.min(0.92, bg0.l - 0.04);
		const tint = pinnedSurface(
			`--${role}-bg`,
			ensureTextHeadroom(oklch(tintL, statusChroma * 0.35, roleHue), scheme, AA + 0.3),
		);
		const fillRefs = refIfPinned("--accent", `--${role}`);
		lit(`--${role}`, formatCss(fill), fillRefs);
		lit(`--${role}-bg`, formatCss(tint), [`--${role}`, ...refIfPinned("--bg-0")]);
		lit(`--${role}-fg`, pickReadable(fill, TEXT_POLES, floor), [`--${role}`]);
		lit(
			`--${role}-text`,
			readableHuedOnTintAndPanel(tint, roleHue, AA + 0.3, panelSurfaces, AA + 0.05, statusChroma),
			[`--${role}-bg`, ...refIfPinned("--bg-0")],
		);
		lit(
			`--${role}-vivid`,
			vividOnPanel(roleHue, [bg0, ...panelSurfaces], floor, statusChroma),
			[`--${role}`, ...refIfPinned("--bg-0")],
		);
	}

	const overlayL = scheme === "dark" ? 1 : 0;
	// INFO: a flat-alpha overlay reads weakest where the surface nears the overlay's opposite pole, so
	// alpha is boosted as `--bg-0` approaches that extreme (mid-range boost = 1).
	const extremeDist = scheme === "dark" ? bg0.l : 1 - bg0.l;
	const overlayBoost = 1 + Math.max(0, (0.15 - extremeDist) / 0.15) * 0.8;
	const overlay = (a: number): string =>
		formatCss(oklch(overlayL, 0, 0, Math.min(0.4, a * overlayBoost)));
	lit("--state-hover", overlay(0.06));
	lit("--state-press", overlay(0.12));
	lit("--state-selected", overlay(0.16));
	lit("--state-disabled", overlay(0.08));
	lit("--state-drag", overlay(0.1));

	lit("--selection", formatCss(withAlpha(accentFill, 0.3)), ["--accent"]);
	lit(
		"--highlight",
		formatCss(
			withAlpha(oklch(scheme === "dark" ? 0.85 : 0.9, 0.16, paletteHueAngle("yellow")), 0.35),
		),
	);

	const linkColor = enforceChromaticOnPanels(accent);
	const linkCss = formatCss(linkColor);
	let linkHoverColor = enforceChromaticOnPanels(withLightness(accent, accent.l + (scheme === "dark" ? 0.08 : -0.08)));
	if (oklabDistance(formatCss(linkHoverColor), linkCss) < LINK_HOVER_MIN_DELTA) {
		// INFO: the hover step can collapse onto `--link` (low-chroma accent, or gamut clamping near a
		// pole); force a distinct readable value by stepping lightness, then the other way, then chroma.
		const pole = textLight ? 1 : 0;
		const toward = linkColor.l < pole ? 1 : -1;
		// INFO: a candidate under the floor is still worth keeping — rejecting it outright falls back to a
		// value that can be byte-identical to `--link`, which is worse than the near-miss it replaced.
		let best: OklchColor | undefined;
		let bestDelta = oklabDistance(formatCss(linkHoverColor), linkCss);
		const distinctHover = (candidate: OklchColor): OklchColor | undefined => {
			const enforced = enforceChromaticOnPanels(candidate);
			const delta = oklabDistance(formatCss(enforced), linkCss);
			if (delta > bestDelta) {
				best = enforced;
				bestDelta = delta;
			}
			return delta < LINK_HOVER_MIN_DELTA ? undefined : enforced;
		};
		let hover: OklchColor | undefined;
		for (let step = 0.1; step <= 0.6 && !hover; step += 0.05) {
			hover = distinctHover(withLightness(linkColor, linkColor.l + toward * step));
		}
		for (let step = 0.1; step <= 0.6 && !hover; step += 0.05) {
			hover = distinctHover(withLightness(linkColor, linkColor.l - toward * step));
		}
		for (let cut = 0.7; cut >= 0.05 && !hover; cut -= 0.15) {
			hover = distinctHover(oklch(linkColor.l, linkColor.c * cut, linkColor.h));
		}
		linkHoverColor = hover ?? best ?? linkHoverColor;
	}
	lit("--link", formatCss(linkColor), ["--accent", ...refIfPinned("--bg-0")]);
	lit("--link-hover", formatCss(linkHoverColor), ["--link", ...refIfPinned("--bg-0")]);

	for (const [hue, spec] of Object.entries(PALETTE_HUES)) {
		const pinSource = pinned[`--${hue}`] ?? pinned[`--color-${hue}-base`] ?? pinned[`--color-${hue}`];
		const pinnedHue = typeof spec === "object" ? parseChromaticPin(pinSource) : null;
		const pinnedBase = parsePin(pinSource);
		const effectiveSpec = pinnedHue && typeof spec === "object" ? { h: pinnedHue.h, c: pinnedHue.c } : spec;
		const ramp: TokenRegister = {};
		paletteRamp(
			ramp,
			hue,
			effectiveSpec,
			scheme,
			vibrancy,
			floor,
			preset,
			accent,
			[bg0, ...panelSurfaces],
			pinnedBase ?? undefined,
		);
		lit(`--color-${hue}`, ramp[`--color-${hue}`] as string);
		for (const stop of PALETTE_STOPS) {
			lit(`--color-${hue}-${stop}`, ramp[`--color-${hue}-${stop}`] as string, [
				`--color-${hue}`,
			]);
		}
		lit(`--${hue}`, ramp[`--${hue}`] as string, [`--color-${hue}-base`]);
		lit(`--${hue}-bg`, ramp[`--${hue}-bg`] as string, [`--color-${hue}`, ...refIfPinned("--bg-0")]);
		lit(`--${hue}-fg`, ramp[`--${hue}-fg`] as string, [`--color-${hue}-base`]);
		lit(`--${hue}-text`, ramp[`--${hue}-text`] as string, [`--${hue}-bg`, ...refIfPinned("--bg-0")]);
		lit(`--${hue}-vivid`, ramp[`--${hue}-vivid`] as string, [
			`--color-${hue}-base`,
			...refIfPinned("--bg-0"),
		]);
	}

	const codeBg = pinnedSurface(
		"--code-bg",
		ensureTextHeadroom(withLightness(bg0, scheme === "dark" ? bg0.l - 0.02 : bg0.l + 0.012), scheme, floor),
	);
	const codeBgCss = formatCss(codeBg);
	lit("--code-bg", codeBgCss, refIfPinned("--bg-0"));

	const codeFg = enforceContrastFloor(fg0, codeBg, scheme, floor);
	const codeFgCss = formatCss(codeFg);
	lit("--code-fg", codeFgCss, ["--fg-0", ...refIfPinned("--bg-0")]);
	lit("--code-line-highlight", formatCss(withAlpha(accentFill, 0.1)), ["--accent"]);
	lit("--code-selection", formatCss(withAlpha(accentFill, 0.3)), ["--accent"]);

	// INFO: readable ink direction follows `--code-bg` itself, not the page scheme; a vivid mid-lightness
	// code bg can invert which pole reads.
	const codeTowardLight = contrast("#ffffff", codeBgCss) >= contrast("#000000", codeBgCss);
	const codePole = codeTowardLight ? 1 : 0;
	const codeFloor = AA;
	const readableHuedOn = (
		bgCss: string,
		pole: number,
		l: number,
		c: number,
		h: number,
		fl: number,
	): OklchColor => {
		const seed = oklch(l, c, h);
		let best = seed;
		let bestContrast = emittedContrast(seed, bgCss);
		if (bestContrast >= fl) return seed;
		for (let i = 1; i <= 100; i++) {
			const cand = withLightness(seed, seed.l + (pole - seed.l) * (i / 100));
			const ct = emittedContrast(cand, bgCss);
			if (ct >= fl) return cand;
			if (ct > bestContrast) {
				bestContrast = ct;
				best = cand;
			}
		}
		return best;
	};
	const readableHuedOnCode = (l: number, c: number, h: number, fl: number): OklchColor =>
		readableHuedOn(codeBgCss, codePole, l, c, h, fl);
	const codeChroma = Math.max(
		0.08,
		Math.max(0.1, accent.c) * (0.7 + vibrancy * 0.7) * preset.paletteChromaMul,
	);
	// INFO: seed the code wheel from the fallback hue when the accent is near-gray, so `NaN` doesn't
	// collapse every scope to one ink.
	const codeBaseHue = Number.isFinite(accent.h) ? accent.h : DERIVED_ACCENT_FALLBACK_HUE;
	const codeBaseL = codeTowardLight ? 0.76 : 0.46;
	// INFO: vivid scopes are spread across the lightness band where `--code-bg` clears AA, so
	// independent sweeps don't converge and collapse the palette on a tight bg.
	const codePoleL = codeTowardLight ? 1 : 0;
	const aaEdgeL = lightnessForContrast(oklch(codePoleL, 0, 0), codeBg, codeBgCss, codeFloor);
	// INFO: keep the band off the pole; gamut-clamping there kills chroma and desaturates the
	// brightest scopes into the plain-text ink.
	const bandLo = aaEdgeL + (codePoleL - aaEdgeL) * 0.06;
	const bandHi = codePoleL - (codePoleL - aaEdgeL) * 0.32;
	CODE_VIVID_ROLES.forEach((role, rank) => {
		const hue = (((codeBaseHue + (CODE_HUE_RANK[rank] as number) * 45) % 360) + 360) % 360;
		const bandL = bandLo + (bandHi - bandLo) * (rank / 7);
		const fill = readableHuedOnCode(bandL, codeChroma, hue, codeFloor);
		lit(`--code-${role}`, formatCss(fill), ["--accent", "--code-bg"]);
	});

	// INFO: large-text WCAG floor (3:1) so comments recede without vanishing.
	const commentFloor = Math.max(3, codeFloor * 0.62);
	const commentL = codeTowardLight ? 0.6 : 0.56;
	lit(
		"--code-comment",
		formatCss(readableHuedOnCode(commentL, Math.min(0.03, codeChroma * 0.3), codeBaseHue, commentFloor)),
		["--accent", "--code-bg"],
	);
	lit(
		"--code-operator",
		formatCss(readableHuedOnCode(codeBaseL, codeChroma * 0.5, codeBaseHue, codeFloor)),
		["--accent", "--code-bg"],
	);
	lit(
		"--code-punctuation",
		formatCss(
			enforceContrastFloor(
				withLightness(codeFg, codeFg.l + (codePole - codeFg.l) * 0.18),
				codeBg,
				scheme,
				codeFloor,
			),
		),
		["--code-fg", "--code-bg"],
	);
	lit("--code-variable", codeFgCss, ["--code-fg"]);

	const terminalBg = pinnedSurface(
		"--terminal-bg",
		ensureTextHeadroom(withLightness(bg0, scheme === "dark" ? bg0.l - 0.035 : bg0.l + 0.02), scheme, floor),
	);
	const terminalBgCss = formatCss(terminalBg);
	lit("--terminal-bg", terminalBgCss, refIfPinned("--bg-0"));

	const terminalFg = enforceContrastFloor(fg0, terminalBg, scheme, floor);
	lit("--terminal-fg", formatCss(terminalFg), ["--fg-0", ...refIfPinned("--bg-0")]);

	// INFO: block cursor is the accent; the glyph under it flips to whichever pole stays legible on it.
	const terminalCursor = separateFillFromSurface(accentFill, terminalBg, SURFACE_SEPARATION, floor);
	lit("--terminal-cursor", formatCss(terminalCursor), ["--accent"]);
	lit("--terminal-cursor-accent", pickReadable(terminalCursor, TEXT_POLES, floor), ["--accent"]);

	// INFO: chromatic slots sit at a mid band clearing AA on the terminal bg; the bright tier steps
	// toward the readable pole and up in chroma so bright and normal stay separable.
	const terminalTowardLight =
		contrast("#ffffff", terminalBgCss) >= contrast("#000000", terminalBgCss);
	const terminalPole = terminalTowardLight ? 1 : 0;
	const terminalFloor = AA;
	const terminalChroma = Math.max(
		0.07,
		Math.max(0.1, accent.c) * (0.55 + vibrancy * 0.7) * preset.paletteChromaMul,
	);
	const terminalNormalL = terminalTowardLight ? 0.5 : 0.62;
	const terminalBrightL = terminalNormalL + (terminalPole - terminalNormalL) * 0.34;
	for (const name of ANSI_CHROMATIC) {
		const hue = ANSI_HUES[name] as number;
		const normal = readableHuedOn(
			terminalBgCss,
			terminalPole,
			terminalNormalL,
			terminalChroma,
			hue,
			terminalFloor,
		);
		const bright = readableHuedOn(
			terminalBgCss,
			terminalPole,
			terminalBrightL,
			terminalChroma * 1.08,
			hue,
			terminalFloor,
		);
		lit(`--terminal-${name}`, formatCss(normal), ["--accent", "--terminal-bg"]);
		lit(`--terminal-bright-${name}`, formatCss(bright), ["--accent", "--terminal-bg"]);
	}

	// INFO: terminal black/white are achromatic fill/ink endpoints, anchored to fixed lightnesses (a
	// whisper of bg hue) rather than swept for contrast like the chromatic slots.
	const terminalHue = Number.isFinite(bg0.h) ? bg0.h : 0;
	const terminalAchroma = (l: number): OklchColor => oklch(l, 0.006, terminalHue);
	lit("--terminal-black", formatCss(terminalAchroma(0.2)), refIfPinned("--bg-0"));
	lit("--terminal-bright-black", formatCss(terminalAchroma(0.42)), refIfPinned("--bg-0"));
	lit("--terminal-white", formatCss(terminalAchroma(0.85)), refIfPinned("--bg-0"));
	lit("--terminal-bright-white", formatCss(terminalAchroma(0.97)), refIfPinned("--bg-0"));

	for (const [role, cursor] of Object.entries(CURSORS)) lit(`--cursor-${role}`, cursor);
	lit("--font-sans", fonts.sans);
	lit("--font-mono", fonts.mono);
	lit("--font-display", fonts.display);

	const bodyIndex = TEXT_STEPS.indexOf("body");
	TEXT_STEPS.forEach((step, index) => {
		const rem = BASE_TEXT_REM * typeScale ** (index - bodyIndex);
		lit(`--text-${step}`, `${rem.toFixed(4).replace(/\.?0+$/, "")}rem`);
	});
	for (const step of LEADING_STEPS) {
		lit(`--leading-${step}`, String(LEADING_VALUES[step]));
	}
	for (const step of WEIGHT_STEPS) {
		lit(`--weight-${step}`, String(WEIGHT_VALUES[step]));
	}

	const radiusPx: Record<string, number> = {
		none: 0,
		sm: 2 * radiusScale,
		md: 4 * radiusScale,
		lg: 8 * radiusScale,
		full: 9999,
	};
	for (const step of RADIUS_STEPS) {
		lit(`--radius-${step}`, `${radiusPx[step]}px`);
	}
	const borderPx: Record<string, number> = { thin: 1, normal: 1.5, thick: 2 };
	for (const step of BORDER_STEPS) {
		lit(`--border-${step}`, `${borderPx[step]}px`);
	}

	const durationMs: Record<string, number> = { fast: 120, base: 200, slow: 320 };
	for (const step of DURATION_STEPS) {
		lit(`--duration-${step}`, `${durationMs[step]}ms`);
	}
	lit("--ease-standard", "cubic-bezier(0.2, 0, 0, 1)");
	lit("--ease-emphasized", "cubic-bezier(0.3, 0, 0, 1)");

	/* How hard this taste lets the effect layer hit. It is one dial rather than a family because every
	   effect — including one an addon ships that no algorithm has heard of — scales off it, so the
	   library stays extensible without the register growing per effect. An extreme taste sits at zero:
	   a halo, a lift, and a wash all spend edge contrast, which is the one thing `xtyle-hc` exists to
	   protect, so it flattens the whole layer rather than toning each effect down. */
	const effectIntensity = extreme ? 0 : Math.round(Math.min(1.25, 0.42 + vibrancy * 0.62) * 100) / 100;
	lit("--fx-intensity", String(effectIntensity));
	lit("--fx-color", formatCss(accentFill), ["--accent"]);
	lit("--fx-color-alt", emitAccent(a2), ["--accent-2"]);
	lit("--fx-duration", `${durationMs.base}ms`, ["--duration-base"]);
	lit("--fx-ease", "cubic-bezier(0.2, 0, 0, 1)", ["--ease-standard"]);

	const elevationStrings: Record<number, string> = {};
	for (const level of ELEVATION_STEPS) {
		const value = shadowString(scheme, level, vibrancy, preset);
		elevationStrings[level] = value;
		lit(`--elevation-${level}`, value);
	}
	lit("--shadow", elevationStrings[3] as string, ["--elevation-3"]);

	for (const [role, order] of LAYER_STEPS) lit(`--layer-${role}`, String(order));

	for (const step of SPACE_STEPS) {
		const rem = SPACE_BASE_REM * step * density;
		lit(`--space-${step}`, `${rem.toFixed(4).replace(/\.?0+$/, "")}rem`);
	}

	const producedNames = new Set<TokenName>(nodes.map((n) => n.name));
	for (const [name, value] of Object.entries(pinned)) {
		if (producedNames.has(name)) {
			for (const node of nodes) {
				if (node.name === name) {
					node.value = value;
					node.resolve = undefined;
					node.refs = undefined;
				}
			}
		} else {
			nodes.push({ name, value });
		}
	}

	return nodes;
}

/**
 * The resolved base inputs a derivation reads, factored so both `buildGraph` and the
 * pipeline's per-pass {@link PassContext} agree on anchors / scheme / pins for an
 * identical request. Mirrors the head of {@link buildGraph}.
 */
export function resolveBaseInputs(
	preset: PresetDefaults,
	opts: DeriveOptions,
): { knobs: Knobs; scheme: Scheme; pinned: TokenRegister } {
	const completed = completeAnchors(preset, opts);
	return {
		knobs: opts.knobs ?? {},
		scheme: completed.scheme,
		pinned: opts.constraints ?? {},
	};
}

export function buildPassContext(
	preset: PresetDefaults,
	opts: DeriveOptions,
	passIndex: number,
): PassContext {
	const base = resolveBaseInputs(preset, opts);
	return { ...base, passIndex };
}

/**
 * The shared pipeline runner every construction path uses, so baked and hosted forms
 * run the identical pass code. The first pass receives an empty register and produces
 * the base; each later pass transforms the register it is handed. Returns the final
 * register and a snapshot after every pass (snapshot count === pass count).
 */
export function runPipeline(
	passes: Pass[],
	makeCtx: (passIndex: number) => PassContext,
): { register: TokenRegister; trace: TraceSnapshot[] } {
	let register: TokenRegister = {};
	const trace: TraceSnapshot[] = [];
	passes.forEach((pass, index) => {
		register = pass.run(register, makeCtx(index));
		trace.push({ name: pass.name, register });
	});
	return { register, trace };
}

/**
 * The base pass for the xtyle family: the whole current graph derivation expressed as
 * pass one. It ignores the incoming register and rebuilds from `opts` so the pin
 * re-entry and tail constraint sweep in {@link buildGraph} stay intact — making the
 * four shipped algorithms strictly single-pass and byte-identical to today.
 */
export function settlePass(preset: PresetDefaults, opts: DeriveOptions): Pass {
	return {
		name: "settle",
		run: () => resolveGraph(buildGraph(preset, opts)),
	};
}

/**
 * Re-emits a resolved register as value-only {@link TokenNode}s in key order. For a
 * multi-pass algorithm this is the honest graph-as-data: each token carries its final
 * composed value (refs collapse to literals, the truthful statement that the value is
 * the pipeline's result). `resolveGraph(registerToNodes(r))` reproduces `r`.
 */
export function registerToNodes(register: TokenRegister): TokenNode[] {
	return Object.entries(register).map(([name, value]) => ({ name, value }));
}

function alpha(value: string | undefined): number {
	if (!value) return 1;
	const rgba = /rgba?\([^)]*?,\s*([0-9.]+)\s*\)/.exec(value);
	if (rgba && rgba[1] !== undefined) return Number.parseFloat(rgba[1]);
	if (value.startsWith("#") && value.length === 9) {
		return Number.parseInt(value.slice(7, 9), 16) / 255;
	}
	if (value.startsWith("#") && value.length === 5) {
		return Number.parseInt(value.slice(4, 5).repeat(2), 16) / 255;
	}
	return 1;
}

function parseRem(value: string | undefined): number {
	if (!value) return Number.NaN;
	const m = /^(-?[0-9.]+)(rem|px)$/.exec(value.trim());
	return m ? Number.parseFloat(m[1] as string) : Number.NaN;
}

function parseMs(value: string | undefined): number {
	if (!value) return Number.NaN;
	const m = /^(-?[0-9.]+)ms$/.exec(value.trim());
	return m ? Number.parseFloat(m[1] as string) : Number.NaN;
}

function shadowStrength(value: string | undefined): number {
	if (!value || value === "none") return 0;
	let total = 0;
	const offsets = value.match(/([0-9.]+)px/g) ?? [];
	for (const off of offsets) total += Number.parseFloat(off);
	const alphas = value.match(/rgba?\([^)]*,\s*([0-9.]+)\)/g) ?? [];
	for (const a of alphas) {
		const m = /,\s*([0-9.]+)\)/.exec(a);
		if (m) total += Number.parseFloat(m[1] as string) * 20;
	}
	return total;
}

const STATE_TOKENS = [
	"--state-hover",
	"--state-press",
	"--state-selected",
	"--state-disabled",
	"--state-drag",
];

const CEILING_EPSILON = 0.05;

function achievableFloor(declaredFloor: number, bgCss: string | undefined): number {
	if (!bgCss) return declaredFloor;
	const ceiling = Math.max(contrast("#000000", bgCss), contrast("#ffffff", bgCss));
	return Math.min(declaredFloor, ceiling - CEILING_EPSILON);
}

function achievableRingFloor(declaredFloor: number, ringCss: string, surfaces: string[]): number {
	const a = alpha(ringCss);
	const reach = (pole: string): number =>
		Math.min(
			...surfaces.map((surface) =>
				contrast(formatCss(flatten(formatCss(withAlpha(toOklchColor(pole), a)), surface)), surface),
			),
		);
	const ceiling = Math.max(reach("#000000"), reach("#ffffff"));
	return Math.min(declaredFloor, ceiling - CEILING_EPSILON);
}

export function makeInvariants(preset: PresetDefaults): Invariant[] {
	const onFillFloor = preset.declaredTextOnFillFloor;
	const ringFloor = preset.declaredFocusRingFloor;
	return [
		(ctx: InvariantContext): InvariantResult => {
			for (const name of PRODUCES) {
				const value = ctx.register[name];
				const category = ctx.categories[name];
				if (typeof value !== "string" || value.length === 0) {
					return {
						name: "every token non-empty and format-valid for its category",
						ok: false,
						detail: `${name} is ${value === undefined ? "missing" : "empty"}`,
					};
				}
				if (/nan/i.test(value)) {
					return {
						name: "every token non-empty and format-valid for its category",
						ok: false,
						detail: `${name} contains NaN: ${value}`,
					};
				}
				switch (category) {
					case "color": {
						try {
							const o = toOklchColor(value);
							if (
								Number.isNaN(o.l) ||
								Number.isNaN(o.c) ||
								Number.isNaN(o.h) ||
								Number.isNaN(alpha(value))
							) {
								return {
									name: "every token non-empty and format-valid for its category",
									ok: false,
									detail: `${name} parses to NaN: ${value}`,
								};
							}
						} catch (error) {
							return {
								name: "every token non-empty and format-valid for its category",
								ok: false,
								detail: `${name} unparseable color: ${value} (${String(error)})`,
							};
						}
						break;
					}
					case "length": {
						if (Number.isNaN(parseRem(value))) {
							return {
								name: "every token non-empty and format-valid for its category",
								ok: false,
								detail: `${name} not a css length: ${value}`,
							};
						}
						break;
					}
					case "duration": {
						if (Number.isNaN(parseMs(value))) {
							return {
								name: "every token non-empty and format-valid for its category",
								ok: false,
								detail: `${name} not a duration: ${value}`,
							};
						}
						break;
					}
					case "number": {
						if (Number.isNaN(Number.parseFloat(value))) {
							return {
								name: "every token non-empty and format-valid for its category",
								ok: false,
								detail: `${name} not a number: ${value}`,
							};
						}
						break;
					}
					case "easing": {
						if (!value.startsWith("cubic-bezier(")) {
							return {
								name: "every token non-empty and format-valid for its category",
								ok: false,
								detail: `${name} not an easing: ${value}`,
							};
						}
						break;
					}
					case "shadow": {
						if (value !== "none" && !value.includes("rgba")) {
							return {
								name: "every token non-empty and format-valid for its category",
								ok: false,
								detail: `${name} not a shadow: ${value}`,
							};
						}
						break;
					}
					case "font":
						break;
					case "keyword": {
						const domain = KEYWORD_DOMAINS[name];
						if (domain && !domain.includes(value)) {
							return {
								name: "every token non-empty and format-valid for its category",
								ok: false,
								detail: `${name} not in {${domain.join(" | ")}}: ${value}`,
							};
						}
						break;
					}
				}
			}
			return { name: "every token non-empty and format-valid for its category", ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			const name = `fg-0 on bg-0 clears ${onFillFloor >= AAA - 0.01 ? "AAA" : "AA"}`;
			if (ctx.constraints["--fg-0"]) {
				return { name, ok: true, detail: "skipped (pinned text)" };
			}
			const fg0 = ctx.register["--fg-0"];
			const bg0 = ctx.register["--bg-0"];
			const ratio = fg0 && bg0 ? contrast(fg0, bg0) : 0;
			const required = achievableFloor(onFillFloor, ctx.constraints["--bg-0"] ? bg0 : undefined);
			return {
				name,
				ok: ratio >= required - 0.01,
				detail: `contrast ${ratio.toFixed(2)} (floor ${required.toFixed(2)}${
					ctx.constraints["--bg-0"] ? ` best-achievable, declared ${onFillFloor}` : ""
				})`,
			};
		},
		(ctx: InvariantContext): InvariantResult => {
			const name = `fg ramp clears ${preset.contrastFloor >= AAA - 0.01 ? "AAA" : "AA"}`;
			if (ctx.constraints["--fg-0"]) {
				return { name, ok: true, detail: "skipped (pinned text)" };
			}
			const bg0 = ctx.register["--bg-0"];
			if (!bg0) return { name, ok: false, detail: "missing --bg-0" };
			const required = achievableFloor(
				preset.contrastFloor,
				ctx.constraints["--bg-0"] ? bg0 : undefined,
			);
			for (let i = 1; i <= 3; i++) {
				const key = `--fg-${i}`;
				if (ctx.constraints[key]) continue;
				const fg = ctx.register[key];
				const ratio = fg ? contrast(fg, bg0) : 0;
				if (ratio < required - 0.01) {
					return {
						name,
						ok: false,
						detail: `${key} contrast ${ratio.toFixed(2)} (floor ${required.toFixed(2)}${
							ctx.constraints["--bg-0"] ? ` best-achievable, declared ${preset.contrastFloor}` : ""
						})`,
					};
				}
			}
			return { name, ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			const pairs: Array<[string, string]> = [
				["--accent-fg", "--accent"],
				["--neutral-fg", "--neutral"],
				["--success-fg", "--success"],
				["--warn-fg", "--warn"],
				["--danger-fg", "--danger"],
				["--info-fg", "--info"],
				["--accent-text", "--bg-0"],
				["--neutral-text", "--bg-0"],
			];
			const surfaceFill = new Set(SURFACES as readonly string[]);
			for (const [fgName, fillName] of pairs) {
				const fill = ctx.register[fillName];
				const pinned = Boolean(ctx.constraints[fillName]);
				if (pinned && !surfaceFill.has(fillName)) continue;
				const fg = ctx.register[fgName];
				if (!fg || !fill) continue;
				const required = pinned ? achievableFloor(onFillFloor, fill) : onFillFloor;
				if (contrast(fg, fill) < required - 0.01) {
					return {
						name: `on-fill text clears ${onFillFloor >= AAA - 0.01 ? "AAA" : "AA"}`,
						ok: false,
						detail: `${fgName} on ${fillName} = ${contrast(fg, fill).toFixed(2)} (floor ${required.toFixed(2)}${pinned ? " best-achievable" : ""})`,
					};
				}
			}
			return {
				name: `on-fill text clears ${onFillFloor >= AAA - 0.01 ? "AAA" : "AA"}`,
				ok: true,
			};
		},
		(ctx: InvariantContext): InvariantResult => {
			const pairs: Array<[string, string]> = [
				["--success-text", "--success-bg"],
				["--warn-text", "--warn-bg"],
				["--danger-text", "--danger-bg"],
				["--info-text", "--info-bg"],
			];
			for (const [fgName, fillName] of pairs) {
				const fg = ctx.register[fgName];
				const fill = ctx.register[fillName];
				if (!fg || !fill) continue;
				if (contrast(fg, fill) < AA - 0.01) {
					return {
						name: "text-on-tint clears AA",
						ok: false,
						detail: `${fgName} on ${fillName} = ${contrast(fg, fill).toFixed(2)}`,
					};
				}
			}
			return { name: "text-on-tint clears AA", ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			const name = `focus ring clears ${ringFloor}`;
			if (ctx.constraints["--ring"]) return { name, ok: true, detail: "skipped (pinned ring)" };
			const ring = ctx.register["--ring"];
			if (!ring) return { name, ok: false, detail: "missing --ring" };
			const surfaces = SURFACE_ROLES.map((token) => ctx.register[token]).filter(
				(value): value is string => typeof value === "string" && value.length > 0,
			);
			if (surfaces.length === 0) return { name, ok: true, detail: "skipped (no surfaces)" };
			const required = achievableRingFloor(ringFloor, ring, surfaces);
			let worst = Infinity;
			let worstOn = "";
			for (const surface of surfaces) {
				const ratio = contrast(formatCss(flatten(ring, surface)), surface);
				if (ratio < worst) {
					worst = ratio;
					worstOn = surface;
				}
			}
			return {
				name,
				ok: worst >= required - 0.01,
				detail: `--ring on ${worstOn} = ${worst.toFixed(2)} (floor ${required.toFixed(2)}${
					required < ringFloor ? ` best-achievable, declared ${ringFloor}` : ""
				})`,
			};
		},
		(ctx: InvariantContext): InvariantResult => {
			const name = "achromatic tone inks stay neutral";
			const achromatic = ["gray", "white", "black"];
			for (const hue of achromatic) {
				for (const token of [`--${hue}-fg`, `--${hue}-text`, `--color-${hue}-contrast`]) {
					const value = ctx.register[token];
					if (!value) continue;
					const c = toOklchColor(value).c;
					if (c >= ACHROMATIC_CHROMA) {
						return { name, ok: false, detail: `${token} = ${value} (chroma ${c.toFixed(3)} ≥ ${ACHROMATIC_CHROMA})` };
					}
				}
			}
			return { name, ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			const name = "panel text clears AA on --bg-1 and --bg-2";
			const neutralText = [
				"--fg-1",
				"--fg-2",
				"--fg-3",
				"--placeholder",
				"--link",
				"--accent-text",
				"--neutral-text",
				"--neutral-vivid",
			];
			if (ctx.constraints["--bg-0"]) return { name, ok: true, detail: "skipped (pinned bg-0)" };
			const bg0 = ctx.register["--bg-0"];
			if (!bg0) return { name, ok: true };
			const textLight = ctx.scheme === "dark";
			const themePole = textLight ? "#ffffff" : "#000000";
			const band = contrastBandFloor(ctx.knobs);
			const inkFloor = Math.max(ENFORCE, preset.contrastFloor, (band ?? 0) + 0.2);
			const statusRoles = Object.keys(STATUS_TO_HUE);
			for (const panel of PANEL_SURFACES) {
				const bg = ctx.register[panel];
				if (!bg) continue;
				const bgL = toOklchColor(bg).l;
				if (bgL < 0.5 !== textLight) continue;
				const poleCeiling = contrast(themePole, bg);
				const required = Math.min(AA, poleCeiling - CEILING_EPSILON);
				const fg0Reach = (() => {
					const v = ctx.register["--fg-0"];
					return v ? contrast(v, bg) : Infinity;
				})();
				const inkReach = (source: string): number => {
					const v = ctx.register[source];
					if (!v) return Infinity;
					const ink = toOklchColor(v);
					const targetL = textLight ? 1 : 0;
					let reach = contrast(v, bg);
					for (let i = 1; i <= 100; i++) {
						const t = i / 100;
						const candidate = withLightness(ink, ink.l + (targetL - ink.l) * t);
						if (contrast(formatCss(candidate), bg0) < inkFloor - 0.01) break;
						reach = Math.max(reach, contrast(formatCss(candidate), bg));
					}
					return reach;
				};
				const accentInkReach = inkReach("--accent");
				const neutralInkReach = inkReach("--neutral");
				const check = (token: string, ceilingReach = Infinity): InvariantResult | null => {
					const fg = ctx.register[token];
					if (!fg) return null;
					const floorFor = Math.min(required, ceilingReach);
					const ratio = contrast(fg, bg);
					if (ratio < floorFor - 0.05) {
						return {
							name,
							ok: false,
							detail: `${token} on ${panel} = ${ratio.toFixed(2)} (floor ${floorFor.toFixed(2)})`,
						};
					}
					return null;
				};
				const fg0Bounded = new Set(["--fg-1", "--fg-2", "--fg-3", "--placeholder"]);
				const accentBounded = new Set(["--link", "--accent-text"]);
				const reachFor = (token: string): number => {
					if (fg0Bounded.has(token)) return fg0Reach;
					if (accentBounded.has(token)) return accentInkReach;
					if (token === "--neutral-text" || token === "--neutral-vivid") return neutralInkReach;
					return Infinity;
				};
				for (const token of neutralText) {
					const fail = check(token, reachFor(token));
					if (fail) return fail;
				}
				for (const role of statusRoles) {
					const tintBg = ctx.register[`--${role}-bg`];
					if (tintBg) {
						const whiteJoint =
							contrast("#ffffff", tintBg) >= AA && contrast("#ffffff", bg) >= AA;
						const blackJoint =
							contrast("#000000", tintBg) >= AA && contrast("#000000", bg) >= AA;
						if (!whiteJoint && !blackJoint) continue;
					}
					const fail = check(`--${role}-text`);
					if (fail) return fail;
					const failVivid = check(`--${role}-vivid`);
					if (failVivid) return failVivid;
				}
			}
			return { name, ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			const name = "solid fills separate from --bg-0";
			const bg0 = ctx.register["--bg-0"];
			if (!bg0) return { name, ok: true };
			const fills = ["--accent", "--neutral", ...Object.keys(STATUS_TO_HUE).map((r) => `--${r}`)];
			for (const token of fills) {
				if (ctx.constraints[token]) continue;
				const fill = ctx.register[token];
				if (!fill) continue;
				const ratio = contrast(fill, bg0);
				if (ratio < SURFACE_SEPARATION - 0.05) {
					return { name, ok: false, detail: `${token} = ${ratio.toFixed(2)} on --bg-0 (floor ${SURFACE_SEPARATION})` };
				}
			}
			return { name, ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			const name = "the accent family stays mutually distinguishable";
			const members = ["--accent", "--accent-2", "--accent-3", "--accent-4"]
				.filter((token) => !ctx.constraints[token] && ctx.register[token])
				.map((token) => ({ token, color: toOklchColor(ctx.register[token] as string) }));
			for (let i = 0; i < members.length; i++) {
				for (let j = i + 1; j < members.length; j++) {
					const a = members[i] as { token: string; color: OklchColor };
					const b = members[j] as { token: string; color: OklchColor };
					if (readsAsOneColor(a.color, b.color)) {
						const dL = Math.abs(a.color.l - b.color.l);
						const dC = Math.abs(a.color.c - b.color.c);
						const arc = Math.abs(hueDelta(a.color.h, b.color.h)) * Math.min(a.color.c, b.color.c);
						return {
							name,
							ok: false,
							detail: `${a.token} and ${b.token} read as one color (ΔL ${dL.toFixed(3)}, ΔC ${dC.toFixed(3)}, hue arc ${arc.toFixed(3)})`,
						};
					}
				}
			}
			return { name, ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			const name = "a soft fill reads apart from its solid";
			for (const tone of ["accent", "neutral"]) {
				const solid = ctx.register[`--${tone}`];
				const soft = ctx.register[`--${tone}-bg`];
				if (!solid || !soft || ctx.constraints[`--${tone}-bg`] || ctx.constraints[`--${tone}`]) continue;
				const fill = toOklchColor(solid as string);
				const tint = toOklchColor(soft as string);
				// INFO: at a true pole the tint has one direction to move and every step there stops
				// clearing its ink's floor, so the collapse is unavoidable and readability wins.
				if (tint.l <= 0.02 || tint.l >= 0.98) continue;
				if (readsAsOneColor(fill, tint)) {
					return {
						name,
						ok: false,
						detail: `--${tone}-bg ${soft} reads as --${tone} ${solid}, so a soft variant paints its solid`,
					};
				}
			}
			return { name, ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			const name = "borders separate from their surface";
			const borders: Array<[string, string, number]> = [
				["--line", "--bg-0", BORDER_SEPARATION],
				["--line-2", "--bg-0", DIVIDER_SEPARATION],
				["--field-border", "--field-bg", BORDER_SEPARATION],
			];
			for (const [token, surface, separation] of borders) {
				if (ctx.constraints[token]) continue;
				const border = ctx.register[token];
				const bg = ctx.register[surface];
				if (!border || !bg) continue;
				const ratio = contrast(border, bg);
				if (ratio < separation - 0.05) {
					return { name, ok: false, detail: `${token} = ${ratio.toFixed(2)} on ${surface} (floor ${separation})` };
				}
			}
			return { name, ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			const ladder = ["--bg-sunken", ...SURFACES];
			const ls = ladder.map((name) => {
				const value = ctx.register[name];
				return value ? toOklchColor(value).l : 0;
			});
			const ascending = ctx.scheme === "dark";
			for (let i = 1; i < ls.length; i++) {
				const prev = ls[i - 1] as number;
				const cur = ls[i] as number;
				const ok = ascending ? cur >= prev - 1e-6 : cur <= prev + 1e-6;
				if (!ok) {
					return {
						name: "surface lightness monotonic",
						ok: false,
						detail: `${ladder[i - 1]}=${prev.toFixed(3)} ${ladder[i]}=${cur.toFixed(3)} (${ctx.scheme})`,
					};
				}
			}
			return { name: "surface lightness monotonic", ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			for (const name of STATE_TOKENS) {
				const value = ctx.register[name];
				if (!value) continue;
				const a = alpha(value);
				if (a >= 1) {
					return {
						name: "state overlays translucent",
						ok: false,
						detail: `${name} alpha ${a}`,
					};
				}
			}
			return { name: "state overlays translucent", ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			const linkName = `links clear ${onFillFloor >= AAA - 0.01 ? "AAA" : "AA"} on bg-0`;
			const bg0 = ctx.register["--bg-0"];
			const required = achievableFloor(onFillFloor, ctx.constraints["--bg-0"] ? bg0 : undefined);
			for (const name of ["--link", "--link-hover"]) {
				const link = ctx.register[name];
				if (!link || !bg0) continue;
				const ratio = contrast(link, bg0);
				if (ratio < required - 0.01) {
					return {
						name: linkName,
						ok: false,
						detail: `${name} on --bg-0 = ${ratio.toFixed(2)} (floor ${required.toFixed(2)}${ctx.constraints["--bg-0"] ? " best-achievable" : ""})`,
					};
				}
			}
			return { name: linkName, ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			const name = "link hover distinct from link";
			const link = ctx.register["--link"];
			const hover = ctx.register["--link-hover"];
			if (!link || !hover) return { name, ok: true };
			// INFO: a user pinning either token owns the collapse; the guard governs only derived values.
			if (ctx.constraints["--link"] || ctx.constraints["--link-hover"]) return { name, ok: true };
			const delta = oklabDistance(link, hover);
			if (delta < LINK_HOVER_MIN_DELTA) {
				// INFO: a `--link` at a lightness extreme has one direction left and no readable room in
				// it, so that collapse is unavoidable rather than a bug.
				const l = toOklchColor(link).l;
				if (l >= 1 - POLE_REACH || l <= POLE_REACH) return { name, ok: true };
				return {
					name,
					ok: false,
					detail: `--link ${link} and --link-hover ${hover} read as one colour (${delta.toFixed(4)})`,
				};
			}
			return { name, ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			const name = "unpinned accent ramp holds its fan at constant L/C";
			const accentValue = ctx.register["--accent"];
			if (!accentValue) {
				return { name, ok: true };
			}
			const accent = toOklchColor(accentValue);
			if (accent.c < HUE_STABLE_CHROMA) {
				return { name, ok: true };
			}
			const { strategy, split, shiftStep: step } = resolveAccentKnobs(preset, ctx.knobs);
			const accent2Value = ctx.register["--accent-2"];
			const accent3Value = ctx.register["--accent-3"];
			const pinnedAccent2 =
				ctx.constraints["--accent-2"] && accent2Value ? toOklchColor(accent2Value) : null;
			const pinnedAccent3 =
				ctx.constraints["--accent-3"] && accent3Value ? toOklchColor(accent3Value) : null;
			// INFO: the hue each slot owes the accent: `shade` holds one hue; `duo` carries two (3 is the
			// accent's, 4 is whatever `--accent-2` landed on).
			const duoSecondHue = (): number =>
				pinnedAccent2 ? hueDelta(accent.h, pinnedAccent2.h) : split;
			const fanOffset = (n: number): number => {
				if (strategy === "shade") return 0;
				if (strategy === "step") return step * (n - 1);
				if (strategy === "duo") return n === 3 ? 0 : duoSecondHue();
				if (n === 2) return pinnedAccent3 ? -hueDelta(accent.h, pinnedAccent3.h) : -split;
				if (n === 3) return pinnedAccent2 ? -hueDelta(accent.h, pinnedAccent2.h) : split;
				// INFO: the fourth is placed against where the flanks *landed*, so a pinned flank
				// contributes its own hue rather than the one it would have been derived at.
				const flank = (slot: 2 | 3): number =>
					(slot === 2 ? pinnedAccent2 : pinnedAccent3)?.h ?? accent.h + fanOffset(slot);
				return fanFourthOffset(accent.h, flank(2), flank(3));
			};
			// INFO: `shade` and `duo` move lightness off the accent's, so the constant-L/C checks apply
			// only to the hue-rotating postures.
			const stepsLightness = strategy === "shade" || strategy === "duo";
			for (let n = 2; n <= 4; n++) {
				if (ctx.constraints[`--accent-${n}`]) continue;
				const value = ctx.register[`--accent-${n}`];
				if (!value) continue;
				const rotated = toOklchColor(value);
				const wantH = (((accent.h + fanOffset(n)) % 360) + 360) % 360;
				if (rotated.c >= HUE_STABLE_CHROMA) {
					let dh = Math.abs(rotated.h - wantH) % 360;
					if (dh > 180) dh = 360 - dh;
					if (dh > HUE_TOLERANCE) {
						return {
							name,
							ok: false,
							detail: `--accent-${n} h=${rotated.h.toFixed(1)} want ${wantH.toFixed(1)}`,
						};
					}
				}
				// INFO: a lightness-stepping strategy gamut-clamps chroma per rung, so only the shared-hue
				// check applies; constant-L/C is the hue-fan postures' promise.
				if (!stepsLightness) {
					if (Math.abs(rotated.l - accent.l) > LIGHTNESS_TOLERANCE) {
						return {
							name,
							ok: false,
							detail: `--accent-${n} l=${rotated.l.toFixed(3)} want ${accent.l.toFixed(3)}`,
						};
					}
					const maxChroma = clampToGamut({ l: accent.l, c: accent.c, h: wantH, alpha: 1 }).c;
					const expectedChroma = Math.min(accent.c, maxChroma);
					if (Math.abs(rotated.c - expectedChroma) > 0.02) {
						return {
							name,
							ok: false,
							detail: `--accent-${n} chroma ${rotated.c.toFixed(3)} want max-at-hue ${expectedChroma.toFixed(3)}`,
						};
					}
				}
			}
			return { name, ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			for (const name of ["--ring", "--ring-bg", "--scrim", "--selection", "--highlight"]) {
				const value = ctx.register[name];
				if (!value) continue;
				if (alpha(value) >= 1) {
					return {
						name: "ring/scrim/selection/highlight carry alpha < 1",
						ok: false,
						detail: `${name} alpha ${alpha(value)}`,
					};
				}
			}
			return { name: "ring/scrim/selection/highlight carry alpha < 1", ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			let prev = -Infinity;
			for (const step of TEXT_STEPS) {
				const rem = parseRem(ctx.register[`--text-${step}`]);
				if (Number.isNaN(rem)) {
					return {
						name: "type scale strictly increasing",
						ok: false,
						detail: `--text-${step} not a length`,
					};
				}
				if (rem <= prev) {
					return {
						name: "type scale strictly increasing",
						ok: false,
						detail: `--text-${step}=${rem} not > ${prev}`,
					};
				}
				prev = rem;
			}
			return { name: "type scale strictly increasing", ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			let prev = -Infinity;
			for (const step of WEIGHT_STEPS) {
				const w = Number.parseFloat(ctx.register[`--weight-${step}`] ?? "");
				if (Number.isNaN(w) || w <= prev) {
					return {
						name: "weights strictly increasing",
						ok: false,
						detail: `--weight-${step}=${w} not > ${prev}`,
					};
				}
				prev = w;
			}
			return { name: "weights strictly increasing", ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			let prev = -Infinity;
			for (const step of LEADING_STEPS) {
				const v = Number.parseFloat(ctx.register[`--leading-${step}`] ?? "");
				if (Number.isNaN(v) || v <= prev) {
					return {
						name: "leading strictly increasing",
						ok: false,
						detail: `--leading-${step}=${v} not > ${prev}`,
					};
				}
				prev = v;
			}
			return { name: "leading strictly increasing", ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			let prev = -Infinity;
			for (const step of RADIUS_STEPS) {
				const v = parseRem(ctx.register[`--radius-${step}`]);
				if (Number.isNaN(v) || v < prev - 1e-9) {
					return {
						name: "radius ladder non-decreasing",
						ok: false,
						detail: `--radius-${step}=${v} < ${prev}`,
					};
				}
				prev = v;
			}
			return { name: "radius ladder non-decreasing", ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			let prev = -Infinity;
			for (const step of BORDER_STEPS) {
				const v = parseRem(ctx.register[`--border-${step}`]);
				if (Number.isNaN(v) || v <= prev) {
					return {
						name: "borders strictly increasing",
						ok: false,
						detail: `--border-${step}=${v} not > ${prev}`,
					};
				}
				prev = v;
			}
			return { name: "borders strictly increasing", ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			let prev = -Infinity;
			for (const step of DURATION_STEPS) {
				const v = parseMs(ctx.register[`--duration-${step}`]);
				if (Number.isNaN(v) || v <= prev) {
					return {
						name: "durations strictly increasing",
						ok: false,
						detail: `--duration-${step}=${v} not > ${prev}`,
					};
				}
				prev = v;
			}
			return { name: "durations strictly increasing", ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			let prev = -Infinity;
			for (const level of ELEVATION_STEPS) {
				const v = shadowStrength(ctx.register[`--elevation-${level}`]);
				if (v < prev - 1e-9) {
					return {
						name: "elevation strength non-decreasing",
						ok: false,
						detail: `--elevation-${level}=${v} < ${prev}`,
					};
				}
				prev = v;
			}
			return { name: "elevation strength non-decreasing", ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			let prev = -Infinity;
			for (const step of SPACE_STEPS) {
				const v = parseRem(ctx.register[`--space-${step}`]);
				if (Number.isNaN(v) || v < prev - 1e-9) {
					return {
						name: "space ramp non-decreasing",
						ok: false,
						detail: `--space-${step}=${v} < ${prev}`,
					};
				}
				prev = v;
			}
			return { name: "space ramp non-decreasing", ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			for (const [hue, spec] of Object.entries(PALETTE_HUES)) {
				const stops = PALETTE_STOPS.filter((s) => s !== "contrast").map((stop) =>
					ctx.register[`--color-${hue}-${stop}`],
				);
				const ls = stops.map((v) => (v ? toOklchColor(v).l : Number.NaN));
				if (ls.some((l) => Number.isNaN(l))) {
					return {
						name: "palette ramps monotonic in OKLCH lightness",
						ok: false,
						detail: `--color-${hue} ramp has a non-color stop`,
					};
				}
				const ascending = (ls[ls.length - 1] as number) >= (ls[0] as number);
				for (let i = 1; i < ls.length; i++) {
					const prev = ls[i - 1] as number;
					const cur = ls[i] as number;
					const ok = ascending ? cur > prev + 1e-9 : cur < prev - 1e-9;
					if (!ok) {
						return {
							name: "palette ramps monotonic in OKLCH lightness",
							ok: false,
							detail: `--color-${hue} ramp l[${i}]=${cur} not strictly ${ascending ? ">" : "<"} ${prev}`,
						};
					}
				}
				const base = ctx.register[`--color-${hue}-base`];
				const contrastStop = ctx.register[`--color-${hue}-contrast`];
				if (base && contrastStop && contrast(base, contrastStop) < AA - 0.01) {
					return {
						name: "palette ramps monotonic in OKLCH lightness",
						ok: false,
						detail: `--color-${hue}-contrast on -base = ${contrast(base, contrastStop).toFixed(2)}`,
					};
				}
				// INFO: white/black keep `subtle` and `strong` at the same lightness end and are never a
				// tint+ink pair, so they're exempt from the readable-on-subtle rule.
				if (spec !== "white" && spec !== "black") {
					const subtle = ctx.register[`--color-${hue}-subtle`];
					const strong = ctx.register[`--color-${hue}-strong`];
					if (subtle && strong && contrast(subtle, strong) < AA - 0.01) {
						return {
							name: "palette ramps monotonic in OKLCH lightness",
							ok: false,
							detail: `--color-${hue}-strong on -subtle = ${contrast(subtle, strong).toFixed(2)}`,
						};
					}
				}
				if (typeof spec === "object" && base) {
					const o = toOklchColor(base);
					if (o.c >= HUE_STABLE_CHROMA) {
						let dh = Math.abs(o.h - spec.h) % 360;
						if (dh > 180) dh = 360 - dh;
						if (dh > 20) {
							return {
								name: "palette ramps monotonic in OKLCH lightness",
								ok: false,
								detail: `--color-${hue}-base h=${o.h.toFixed(1)} strayed from ${spec.h}`,
							};
						}
					}
				}
			}
			return { name: "palette ramps monotonic in OKLCH lightness", ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			const name = "every tone family clears AA (fg on solid, text on bg)";
			for (const tone of FULL_TONES) {
				const solid = ctx.register[`--${tone}`];
				const fg = ctx.register[`--${tone}-fg`];
				const bg = ctx.register[`--${tone}-bg`];
				const text = ctx.register[`--${tone}-text`];
				if (!solid || !fg || !bg || !text) {
					return { name, ok: false, detail: `--${tone} family is incomplete` };
				}
				if (contrast(solid, fg) < AA - 0.01) {
					return { name, ok: false, detail: `--${tone}-fg on --${tone} = ${contrast(solid, fg).toFixed(2)}` };
				}
				if (contrast(bg, text) < AA - 0.01) {
					return { name, ok: false, detail: `--${tone}-text on --${tone}-bg = ${contrast(bg, text).toFixed(2)}` };
				}
			}
			return { name, ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			const name = "code palette readable on --code-bg";
			const codeBg = ctx.register["--code-bg"];
			if (!codeBg) return { name, ok: false, detail: "--code-bg missing" };
			const readFloor = achievableFloor(AA, codeBg);
			const commentFloor = achievableFloor(3, codeBg);
			for (const role of [...CODE_VIVID_ROLES, "operator"]) {
				const v = ctx.register[`--code-${role}`];
				const ratio = v ? contrast(v, codeBg) : 0;
				if (ratio < readFloor - 0.05) {
					return { name, ok: false, detail: `--code-${role} on --code-bg = ${ratio.toFixed(2)} (floor ${readFloor.toFixed(2)})` };
				}
			}
			const commentRatio = contrast(ctx.register["--code-comment"] ?? "#000", codeBg);
			if (commentRatio < commentFloor - 0.05) {
				return { name, ok: false, detail: `--code-comment on --code-bg = ${commentRatio.toFixed(2)} (floor ${commentFloor.toFixed(2)})` };
			}
			return { name, ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			// INFO: OKLab distance, not WCAG contrast, which is blind to two equally-light hues; `variable`
			// is excluded as the plain-text baseline.
			const name = "code scopes mutually distinguishable";
			const MIN_DE = 0.006;
			const distinct = [...CODE_VIVID_ROLES, "comment"].map((r) => `--code-${r}`);
			for (let i = 0; i < distinct.length; i++) {
				for (let j = i + 1; j < distinct.length; j++) {
					const ni = distinct[i] as string;
					const nj = distinct[j] as string;
					const a = ctx.register[ni];
					const b = ctx.register[nj];
					if (!a || !b) continue;
					const d = oklabDistance(a, b);
					if (d < MIN_DE) {
						return { name, ok: false, detail: `${ni} vs ${nj} ΔE=${d.toFixed(4)} (min ${MIN_DE})` };
					}
				}
			}
			return { name, ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			const name = "terminal palette readable on --terminal-bg";
			const bg = ctx.register["--terminal-bg"];
			if (!bg) return { name, ok: false, detail: "--terminal-bg missing" };
			const readFloor = achievableFloor(AA, bg);
			const inks = [
				"--terminal-fg",
				...ANSI_CHROMATIC.map((n) => `--terminal-${n}`),
				...ANSI_CHROMATIC.map((n) => `--terminal-bright-${n}`),
			];
			for (const token of inks) {
				const v = ctx.register[token];
				const ratio = v ? contrast(v, bg) : 0;
				if (ratio < readFloor - 0.05) {
					return { name, ok: false, detail: `${token} on --terminal-bg = ${ratio.toFixed(2)} (floor ${readFloor.toFixed(2)})` };
				}
			}
			return { name, ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			// INFO: OKLab distance, not WCAG contrast; floored under the muted reality (warm red/magenta
			// converge to ~0.020) so it guards a real collapse, not warm-family closeness.
			const name = "terminal ANSI hues mutually distinguishable";
			const MIN_DE = 0.012;
			const slots = ANSI_CHROMATIC.map((n) => `--terminal-${n}`);
			for (let i = 0; i < slots.length; i++) {
				for (let j = i + 1; j < slots.length; j++) {
					const ni = slots[i] as string;
					const nj = slots[j] as string;
					const a = ctx.register[ni];
					const b = ctx.register[nj];
					if (!a || !b) continue;
					const d = oklabDistance(a, b);
					if (d < MIN_DE) {
						return { name, ok: false, detail: `${ni} vs ${nj} ΔE=${d.toFixed(4)} (min ${MIN_DE})` };
					}
				}
			}
			return { name, ok: true };
		},
		(ctx: InvariantContext): InvariantResult => {
			// INFO: OKLab distance catches two equally-light status hues reading as one; floored well
			// under the muted reality (~0.044) so it guards a real collapse, not taste.
			const name = "status roles mutually distinguishable";
			const MIN_DE = STATUS_SEPARATION;
			const roles = Object.keys(STATUS_TO_HUE).map((r) => `--${r}`);
			for (let i = 0; i < roles.length; i++) {
				for (let j = i + 1; j < roles.length; j++) {
					const ni = roles[i] as string;
					const nj = roles[j] as string;
					const a = ctx.register[ni];
					const b = ctx.register[nj];
					if (!a || !b) continue;
					const d = oklabDistance(a, b);
					if (d < MIN_DE) {
						return { name, ok: false, detail: `${ni} vs ${nj} ΔE=${d.toFixed(4)} (min ${MIN_DE})` };
					}
				}
			}
			return { name, ok: true };
		},
	];
}

export const PRODUCED_TOKENS = PRODUCES;
export const TOKEN_CATEGORIES = CATEGORIES;

/**
 * Builds an `Algorithm` from a preset and a pipeline factory. `buildPasses(preset, opts)`
 * returns the ordered passes for one derivation; `derive` runs them and returns the final
 * register, `deriveTraced` keeps every snapshot, and `passes` exposes a stable single-derive
 * pass list for introspection. For a single-pass family algorithm `lineage` is the honest
 * graph from {@link buildGraph}; for a multi-pass one it re-emits the final register as
 * value-only nodes so `resolveGraph(lineage(opts)) === derive(opts)` holds either way.
 */
export function makeXtylePipelineAlgorithm(
	input: PresetInput,
	buildPasses: (preset: PresetDefaults, opts: DeriveOptions) => Pass[],
): Algorithm {
	const preset = resolvePreset(input);
	const run = (opts: DeriveOptions): { register: TokenRegister; trace: TraceSnapshot[] } => {
		const passes = buildPasses(preset, opts);
		return runPipeline(passes, (passIndex) => buildPassContext(preset, opts, passIndex));
	};
	const singlePass = buildPasses(preset, {}).length === 1;
	return {
		id: preset.id,
		since: PACK_SINCE,
		declares: { focusRingFloor: preset.declaredFocusRingFloor, schemes: statedSchemes(preset) },
		produces: PRODUCES,
		producedSince: PRODUCED_SINCE,
		knobs: preset.knobs,
		knobSpecs: resolveKnobSpecs(preset.knobs, preset.knobSpecs),
		categories: CATEGORIES,
		derive: (opts: DeriveOptions = {}) => run(opts).register,
		lineage: (opts: DeriveOptions = {}) =>
			singlePass
				? buildGraph(preset, opts).map(({ name, value, refs }) =>
						refs && refs.length ? { name, value, refs } : { name, value },
					)
				: registerToNodes(run(opts).register),
		invariants: makeInvariants(preset),
		passes: buildPasses(preset, {}).map((pass) => ({ name: pass.name, run: pass.run })),
		deriveTraced: (opts: DeriveOptions = {}): DeriveTrace => run(opts),
	};
}

export function makeXtyleAlgorithm(input: PresetInput): Algorithm {
	return makeXtylePipelineAlgorithm(input, (p, opts) => [settlePass(p, opts)]);
}

export const SHARED_KNOBS = [
	"scheme",
	"surfaceRamp",
	"accentStrategy",
	"accentShiftStep",
	"accentSplit",
	"contrastBand",
	"vibrancy",
	"typeScale",
	"radiusScale",
	"density",
	"cues",
	"fonts",
	"anchors",
];

/**
 * The rendered *domain* of every knob the shared xtyle derivation reads — the kind, range, and
 * accepted values a consumer needs to build a control.
 *
 * Strictly the *shared* knobs: a knob only one algorithm reads belongs to that algorithm's own
 * `knobSpecs`, not here (`hour` is nxi-nite's, and lives there). A shared registry carrying a
 * single algorithm's domain would be the same hardcoded name-keyed table `knobSpecs` exists to
 * delete, moved one layer down.
 *
 * `fonts` and `anchors` carry `kind: "composite"` rather than a scalar domain: they are groups a
 * consumer expands into multiple controls (font stacks, anchor pickers), so their orchestration stays
 * with the consumer. They are declared here all the same, so that "this knob is a composite" is a fact
 * the algorithm states rather than a list of names the engine keeps. Cosmetic concerns (localized
 * labels, unit suffixes, digit precision) are deliberately not here — they belong to the consumer; the
 * `label` hints below are just defaults a consumer may override.
 */
export const SHARED_KNOB_SPECS: KnobSpec[] = [
	{
		name: "scheme",
		kind: "select",
		label: "Scheme",
		options: [
			{ value: "dark", label: "dark" },
			{ value: "light", label: "light" },
		],
	},
	{
		name: "contrastBand",
		kind: "select",
		label: "Contrast band",
		default: "aa",
		options: [
			{ value: "aa", label: "AA" },
			{ value: "aaa", label: "AAA" },
		],
	},
	{
		name: "density",
		kind: "select",
		label: "Density",
		default: "normal",
		options: [
			{ value: "compact", label: "compact" },
			{ value: "normal", label: "normal" },
			{ value: "comfortable", label: "comfortable" },
		],
	},
	{
		name: "cues",
		kind: "select",
		label: "Cues",
		default: "color",
		options: [
			{ value: "color", label: "color only" },
			{ value: "redundant", label: "redundant markers" },
		],
	},
	{
		name: "accentStrategy",
		kind: "select",
		label: "Accent strategy",
		options: [
			{ value: "fan", label: "fan (flanks + complement)" },
			{ value: "step", label: "step (even hue wheel)" },
			{ value: "shade", label: "shade (one hue, four depths)" },
			{ value: "duo", label: "duo (two brands + their shades)" },
		],
	},
	{ name: "vibrancy", kind: "range", label: "Vibrancy", min: 0, max: 1, step: 0.05, default: 0.5 },
	{ name: "typeScale", kind: "range", label: "Type scale", min: 1.05, max: 1.6, step: 0.01, default: 1.2 },
	{ name: "radiusScale", kind: "range", label: "Radius scale", min: 0, max: 3, step: 0.1, default: 1 },
	// INFO: slider defaults reference the engine's own constants; `surfaceRamp` is signed with a
	// scheme-derived sign, so it declares a per-scheme default.
	{
		name: "surfaceRamp",
		kind: "range",
		label: "Surface ramp",
		min: -0.06,
		max: 0.06,
		step: 0.005,
		default: DEFAULT_SURFACE_STEP,
		defaultByScheme: { dark: defaultSurfaceRamp("dark"), light: defaultSurfaceRamp("light") },
	},
	{ name: "accentSplit", kind: "range", label: "Accent split", min: 0, max: 90, step: 1, default: DEFAULT_ACCENT_SPLIT, unit: "°" },
	{ name: "accentShiftStep", kind: "range", label: "Accent shift step", min: 0, max: 180, step: 5, default: DEFAULT_SHIFT_STEP, unit: "°" },
	{ name: "anchors", kind: "composite", label: "Anchors" },
	{ name: "fonts", kind: "composite", label: "Fonts" },
];

const SHARED_KNOB_SPEC_BY_NAME = new Map(SHARED_KNOB_SPECS.map((spec) => [spec.name, spec]));

/**
 * Resolve a declared knob-name list to the render specs a consumer needs. A name matching the shared
 * registry gets its domain; a novel knob resolves from `extra` when the algorithm supplies its own
 * spec. This is the one place a knob name becomes a renderable domain, so both baked and hosted
 * facades — and a host facade rebuilding from a name list — agree.
 *
 * A name that resolves to nothing degrades to a `text` control rather than vanishing. An algorithm
 * that declares a knob it never described still *reads* that knob, so dropping it silently would
 * leave the one thing the author asked for unreachable, with nothing on screen to say why. A
 * permissive text field is the honest floor: the knob stays editable, and the missing domain shows up
 * as a crude control instead of an absent one. `undeclared` marks it, so a discovery surface can say
 * *why* it looks crude — a typo'd knob name surfaces as a named gap rather than a mystery text box.
 */
export function resolveKnobSpecs(names: readonly string[], extra: readonly KnobSpec[] = []): KnobSpec[] {
	const byName = new Map(extra.map((spec) => [spec.name, spec]));
	const out: KnobSpec[] = [];
	for (const name of names) {
		const spec = byName.get(name) ?? SHARED_KNOB_SPEC_BY_NAME.get(name) ?? { name, kind: "text" as const, undeclared: true };
		out.push(spec);
	}
	return out;
}

/** The schemes a preset states an anchor pair for: its own, plus any it named in `anchorsByScheme`. */
export function statedSchemes(preset: PresetDefaults): Scheme[] {
	const own = schemeOf(toOklchColor(preset.defaultAnchors.bg));
	const stated = Object.keys(preset.anchorsByScheme ?? {}) as Scheme[];
	return [...new Set([own, ...stated])];
}

export const DEFAULT_ANCHORS: PresetAnchors = {
	bg: "#25272e",
	fg: "#e2e0e0",
};

/**
 * The value each optional {@link PresetInput} field takes when a preset does not state one. Both
 * authoring tiers resolve against this table — the raw preset literal through {@link resolvePreset} and
 * the `XtyleAlgorithmSpec` through `toPreset` — so the two surfaces cannot drift, and a field added
 * here is inherited by existing presets rather than demanded of them.
 */
export const PRESET_DEFAULTS = {
	knobs: SHARED_KNOBS,
	defaultAnchors: DEFAULT_ANCHORS,
	contrastFloor: 4.7,
	declaredTextOnFillFloor: 4.5,
	declaredFocusRingFloor: 3,
	defaultVibrancy: 0.5,
	accentChromaMul: 1,
	statusChromaMul: 1,
	paletteChromaMul: 1,
	neutralChroma: 0.01,
	elevationStrengthMul: 1,
	elevationAlphaBoost: 0,
	accentTintChromaMul: 0.3,
} satisfies Omit<PresetDefaults, "id" | "knobSpecs" | "anchorsByScheme" | "accentStrategy" | "extreme">;

/**
 * Fills a {@link PresetInput} out to a total {@link PresetDefaults} against {@link PRESET_DEFAULTS}.
 * A field stated as `undefined` takes the default rather than passing `undefined` through, so an
 * optional property spread from a caller's own config cannot land as `NaN` in the derivation.
 */
export function resolvePreset(input: PresetInput): PresetDefaults {
	return {
		...input,
		id: input.id,
		knobs: input.knobs ?? PRESET_DEFAULTS.knobs,
		defaultAnchors: input.defaultAnchors ?? PRESET_DEFAULTS.defaultAnchors,
		contrastFloor: input.contrastFloor ?? PRESET_DEFAULTS.contrastFloor,
		declaredTextOnFillFloor: input.declaredTextOnFillFloor ?? PRESET_DEFAULTS.declaredTextOnFillFloor,
		declaredFocusRingFloor: input.declaredFocusRingFloor ?? PRESET_DEFAULTS.declaredFocusRingFloor,
		defaultVibrancy: input.defaultVibrancy ?? PRESET_DEFAULTS.defaultVibrancy,
		accentChromaMul: input.accentChromaMul ?? PRESET_DEFAULTS.accentChromaMul,
		statusChromaMul: input.statusChromaMul ?? PRESET_DEFAULTS.statusChromaMul,
		paletteChromaMul: input.paletteChromaMul ?? PRESET_DEFAULTS.paletteChromaMul,
		neutralChroma: input.neutralChroma ?? PRESET_DEFAULTS.neutralChroma,
		elevationStrengthMul: input.elevationStrengthMul ?? PRESET_DEFAULTS.elevationStrengthMul,
		elevationAlphaBoost: input.elevationAlphaBoost ?? PRESET_DEFAULTS.elevationAlphaBoost,
		accentTintChromaMul: input.accentTintChromaMul ?? PRESET_DEFAULTS.accentTintChromaMul,
	};
}
