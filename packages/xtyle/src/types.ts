import type { ThemeFontFace } from "./theme-fonts.js";
import type { ThemeFrames } from "./theme-frames.js";

export type TokenName = string;

export type TokenRegister = Record<TokenName, string>;

/** The three colors most commonly provided up front — purely a convenience grouping for the CLI's
 * flags and the gauntlet's seed reporting. Not a derive input: every value reaches `derive` through
 * the one token channel (`--bg-0` / `--fg-0` / `--accent`), with nothing privileged about the trio. */
export interface Seeds {
	bg?: string;
	fg?: string;
	accent?: string;
}

export type Scheme = "dark" | "light";

export type Density = "compact" | "normal" | "comfortable";

export interface FontStacks {
	sans?: string;
	mono?: string;
	display?: string;
}

/**
 * How `--accent-2/3/4` relate to `--accent` — the one input that reshapes the accent family itself
 * rather than tuning it.
 *
 * - `fan` — 2/3 flank the accent by ∓`accentSplit`, 4 is its complement. Constant lightness/chroma.
 * - `step` — each accent is one `accentShiftStep` rotation past the last, an even walk of the wheel.
 * - `shade` — one hue in four depths: 2/3/4 hold the accent's hue and step its lightness.
 * - `duo` — two brand anchors. `--accent` and `--accent-2` are both *inputs*; 3 and 4 are their
 *   shades, placed against the pair's mean lightness so the two ramps read as one system.
 */
export type AccentStrategy = "fan" | "step" | "shade" | "duo";

export interface Knobs {
	scheme?: Scheme;
	accentShiftStep?: number;
	accentSplit?: number;
	/** Which accent family to build — see {@link AccentStrategy}. Unset takes the algorithm's own taste. */
	accentStrategy?: AccentStrategy;
	/**
	 * Signed per-step lightness delta the surface stack walks from `--bg-0`: positive ascends the
	 * ramp (each surface lighter than the last), negative descends it (each darker). Governs the whole
	 * stack — `--body-bg`, `--bg-1/2/3`, and `--bg-sunken` — off one number, so flipping the ramp's
	 * direction no longer means hand-pinning every surface. Unset resolves to the algorithm's
	 * scheme-derived default (dark ascends, light descends), so out-of-box output is unchanged.
	 */
	surfaceRamp?: number;
	contrastBand?: "aa" | "aaa" | number;
	vibrancy?: number;
	typeScale?: number;
	radiusScale?: number;
	density?: Density | number;
	cues?: "color" | "redundant";
	fonts?: FontStacks;
	[knob: string]: unknown;
}

/**
 * Author-pinned token values. Honored verbatim in the output, and — where the
 * algorithm supports it — fed back in as derivation inputs so dependent tokens
 * re-solve around the pin (e.g. pinning `--bg-0` re-derives `--fg-0` to keep
 * contrast). Pinning a token the algorithm itself derives is an explicit opt-out
 * of that token's own invariant.
 */
export type Constraints = TokenRegister;

/**
 * @deprecated Pass `constraints` instead. This is a rename, not a second kind of input:
 * `derive` rewrites `bg` → `--bg-0`, `fg` → `--fg-0`, `accent` → `--accent` and spreads
 * `overrides` verbatim, so `{ anchors: { accent } }` and `{ constraints: { "--accent": … } }`
 * derive identically. An explicit `constraints` entry for the same token wins.
 *
 * The name is the hazard: "anchor" reads as a soft seed the algorithm derives *around*,
 * while a constraint reads as a hard pin. They are the same hard pin. Because both collapse
 * into one channel, nothing downstream can tell an author's deliberate value from one that
 * rode along from a default — a distinction consumers have had to recover by guessing from
 * contrast. Prefer `constraints`, which says what it does.
 *
 * `PresetAnchors` is a different thing and keeps the word honestly: an *algorithm's* own
 * starting colors, not a caller's input.
 */
export interface AnchorSeed {
	bg?: string;
	fg?: string;
	accent?: string;
	overrides?: Record<string, string>;
}

export interface DeriveOptions {
	knobs?: Knobs;
	constraints?: Constraints;
	/** @deprecated An alias for three `constraints` keys; see {@link AnchorSeed}. Still accepted so
	 * stored invocations keep deriving, but new callers should pass `constraints`. */
	anchors?: AnchorSeed;
	/**
	 * Flip the theme between light and dark by swapping the paired `--bg-*`/`--fg-*` inputs before
	 * deriving, so one anchor set yields both modes. It is an input transform, not a `scheme` override:
	 * `scheme` re-lights a fixed anchor (a dark bg forced light lands on mid-gray), whereas `invert`
	 * exchanges what is background and what is foreground, then derives normally on the swapped bg.
	 */
	invert?: boolean;
}

/**
 * The shape of a token's value, used to apply the right validity and structural
 * check per token. Color tokens parse as OKLCH; the rest never do — `--font-sans`,
 * `--duration-fast`, `--text-lg`, `--elevation-2` are font / duration / length /
 * shadow strings and would throw or NaN if parsed as a color.
 */
export type TokenCategory =
	| "color"
	| "length"
	| "number"
	| "font"
	| "shadow"
	| "duration"
	| "easing"
	| "keyword";

export type TokenCategories = Record<TokenName, TokenCategory>;

export interface InvariantContext {
	register: TokenRegister;
	knobs: Knobs;
	scheme: Scheme;
	categories: TokenCategories;
	constraints: Constraints;
}

export interface InvariantResult {
	name: string;
	ok: boolean;
	detail?: string;
}

export type Invariant = (ctx: InvariantContext) => InvariantResult;

export interface TokenLineageNode {
	name: TokenName;
	value?: string;
	refs?: TokenName[];
}

/**
 * The inputs a pass reads about the current derivation, resolved once from the
 * provided token values and knobs. Distinct from {@link DeriveOptions} (the raw,
 * partially-specified request): a `PassContext` is the resolved view — `scheme`
 * decided, the pinned constraints isolated so a pass can leave them verbatim.
 * `passIndex` is the pass's zero-based position in the pipeline.
 */
export interface PassContext {
	knobs: Knobs;
	scheme: Scheme;
	pinned: Constraints;
	passIndex: number;
}

/**
 * One named stage in an algorithm's derivation pipeline. `run` receives the
 * register produced so far and returns the register after this stage. The first
 * pass receives an empty register and produces the base; each later pass transforms
 * the register it is handed. Passes are pure register→register transforms — the
 * aesthetic decisions a pass encodes are algorithm policy, never engine mechanism.
 */
export interface Pass {
	name: string;
	run: (register: TokenRegister, ctx: PassContext) => TokenRegister;
}

/** A single pass's output, captured for tracing. */
export interface TraceSnapshot {
	name: string;
	register: TokenRegister;
}

/** The result of a traced derivation: the final register plus every intermediate snapshot. */
export interface DeriveTrace {
	register: TokenRegister;
	trace: TraceSnapshot[];
}

/**
 * How a knob's control is rendered — the algorithm's *domain*, not the site's cosmetics.
 *
 * `composite` is the odd one: it declares that a knob is a *group* the consumer assembles into a
 * cluster of its own (a font stack, an anchor picker) rather than a single scalar control. Saying so
 * is the algorithm's job, not the engine's — an algorithm with its own composite knob (a palette
 * array, a per-role font map) must be able to state that, or it gets rendered as a scalar it isn't.
 */
export type KnobKind = "select" | "range" | "text" | "composite";

/** One option a `select` knob accepts. `label` is an optional display hint; a consumer may override it. */
export interface KnobOption {
	value: string;
	label?: string;
}

/**
 * The valid-input *domain* an algorithm declares for one knob: kind, range, and options.
 * This is the algorithm's contract (what values it accepts and how they're shaped), distinct
 * from a consumer's cosmetic concerns (a localized label, a unit suffix, digit precision), which
 * stay with the consumer. A consumer renders a knob's control from this declaration, so a novel
 * algorithm's knob self-renders instead of vanishing for want of a hardcoded UI entry, and a headless
 * caller checks a value against it rather than passing whatever it was handed.
 *
 * A group a consumer expands into a cluster of its own (an anchor picker, a font stack) declares
 * `kind: "composite"` and carries a spec like any other knob. Only the *scalar* control is absent;
 * the declaration is not, or an algorithm's own composite knob would have no way to say what it is.
 */
export interface KnobSpec {
	/** The knob name — a `Knobs` key, matched against {@link Algorithm.knobs}. */
	name: string;
	kind: KnobKind;
	/** A short human label hint. A consumer may override for localization; falls back to a humanized `name`. */
	label?: string;
	/** Logical grouping for a consumer that sections its controls. Defaults to `name`. */
	group?: string;
	/**
	 * The value the knob takes when first switched on from its default. Superseded by
	 * {@link defaultByScheme} wherever that is present — a consumer that resolves a scheme must prefer
	 * it, and this remains only for one that cannot.
	 */
	default?: string | number;
	/**
	 * A default that depends on the resolved scheme, superseding {@link default} for the matching one.
	 * `surfaceRamp` is why this exists: the surface stack ascends under a dark scheme and descends
	 * under a light one, so a single static number necessarily seeds the wrong *sign* on half of all
	 * themes — a control that opens on a value the derivation would never have produced, and that
	 * silently inverts every surface the moment it is switched on.
	 *
	 * Keyed by the scheme the theme **actually derived under**, not by the `scheme` *knob*: the scheme
	 * can just as well fall out of a `--bg-0` override, or out of the algorithm's own default, and a
	 * consumer that keys this off `knobs.scheme` gets it wrong every time it was not the knob that
	 * decided. Read it off the derived register.
	 */
	defaultByScheme?: Partial<Record<Scheme, string | number>>;
	/**
	 * Set when the engine synthesized this spec because the algorithm declared the knob but never
	 * described it. The control degrades to `text` so the knob stays reachable; this says the crude
	 * control is a *gap in the declaration*, not a deliberate free-text domain — so a discovery surface
	 * can name it, and a typo'd knob name surfaces as a gap rather than a mystery text box.
	 */
	undeclared?: boolean;
	/** `range` domain. */
	min?: number;
	max?: number;
	step?: number;
	/** `select` domain — the accepted values. */
	options?: KnobOption[];
	/** A unit suffix intrinsic to the value (e.g. `°` for a hue step). */
	unit?: string;
	/**
	 * A live source this knob can follow. The algorithm itself stays pure and never reads a clock; this
	 * says which outside value a consumer may feed it, so `followClock` and a theme scope given the knob
	 * value `"live"` can drive it without knowing the algorithm by name. `hour`, the local time of day as
	 * a fractional hour from 0 to 24, ships built in; `registerLiveSource` adds others.
	 */
	live?: LiveKnobSource;
}

/** The name of an outside value a knob can declare it follows: `hour`, or one added with `registerLiveSource`. See {@link KnobSpec.live}. */
export type LiveKnobSource = "hour" | (string & {});

/**
 * The floors an algorithm states as its own policy, so a grader holds it to what it promised rather
 * than to a number the engine picked. Every entry is the algorithm's opinion; the engine only carries
 * it. An absent entry means the algorithm has said nothing and a grader falls back to the standard.
 */
export interface AlgorithmDeclarations {
	/**
	 * The contrast `--ring` is promised to read at against every surface it can be drawn on. Declaring
	 * *below* the 3:1 of WCAG 2.2 SC 1.4.11 is allowed and is a real position for a posture to take —
	 * `auditRegister` reports the standard alongside whatever it graded, so a lower floor reads as a
	 * stated trade rather than as a pass.
	 */
	focusRingFloor?: number;
	/**
	 * The schemes this algorithm states an anchor pair for. A grader reads it to know whether the
	 * other half is a theme the algorithm answers for or just a lightness flip of the one it does.
	 *
	 * Absent or single-entry means one stated half. The other still derives and is still reachable;
	 * the algorithm just never claimed it.
	 */
	schemes?: Scheme[];
}

export interface Algorithm {
	id: string;
	/** The xtyle version this algorithm first shipped in. Absent reads as the floor. */
	since?: string;
	/** What this algorithm promises about its own output, for a grader to hold it to. */
	declares?: AlgorithmDeclarations;
	produces: TokenName[];
	/**
	 * When a token arrived, keyed by token name, for the ones that did not arrive at the beginning.
	 * Sparse: an absent token has been produced for as long as the record goes back. This is what
	 * lets a consumer ask whether the version they are pinned to can express a given token, rather
	 * than deriving a theme and discovering the gap in the output.
	 */
	producedSince?: Readonly<Record<string, string>>;
	knobs: string[];
	/**
	 * The rendered domain of each knob this algorithm reads — kind, range, options — so a consumer's
	 * editing surface renders from the algorithm's own declaration rather than a hardcoded table.
	 * Groups a consumer expands itself (`anchors`, `fonts`) declare `kind: "composite"` and carry no
	 * scalar domain, so a consumer can tell a composite from a scalar without knowing their names.
	 * Resolved from the shared registry for blessed knobs; a novel knob supplies its own.
	 */
	knobSpecs: KnobSpec[];
	categories: TokenCategories;
	derive(opts: DeriveOptions): TokenRegister;
	/**
	 * The honest derivation graph for a given input: the same nodes `derive` resolves,
	 * with each token's `refs` naming what it derives from. `resolveGraph(lineage(opts))`
	 * reproduces `derive(opts)`. Built for inspectors and the CLI to read lineage as data.
	 */
	lineage(opts?: DeriveOptions): TokenLineageNode[];
	invariants: Invariant[];
	/**
	 * The ordered, named stages `derive` threads the register through. Absent means the
	 * algorithm is implicitly a single-pass pipeline whose one pass is `derive`. On a
	 * baked algorithm each pass's `run` is callable; on a host facade the passes are
	 * name-only stubs (closures cannot cross the sandbox — use `deriveTraced` for layers).
	 */
	passes?: Pass[];
	/**
	 * Like `derive`, but retains every intermediate register snapshot. The last
	 * snapshot's register equals `derive(opts)`. Absent on a bare 1-pass algorithm,
	 * in which case the engine's top-level `deriveTraced` synthesizes a single snapshot.
	 */
	deriveTraced?(opts: DeriveOptions): DeriveTrace;
}

export type EmitFormat = "css" | "json" | "prism" | "monaco" | "terminal" | "godot";

export interface EmitOptions {
	/** The selector the token block is written to. Defaults to `:root`. */
	selector?: string;
	/**
	 * Theme the scrollbars. On by default: a derived theme owns the app's chrome, and scrollbars are
	 * part of it. Set false to leave them to the browser; `apply()` takes the same option, so the two
	 * paths always agree on the theme's footprint.
	 */
	scrollbars?: boolean;
	/** The faces the theme brings, for a format that carries fonts (`godot`). */
	fonts?: readonly ThemeFontFace[];
	/** The theme's frames, for a format that draws them (`godot`). */
	frames?: ThemeFrames;
	/** Where a relative font or frame source lands in a Godot project. Defaults to `res://`. */
	resRoot?: string;
}

export type Emitter = (register: TokenRegister, opts?: EmitOptions) => string;

export interface CoverageResult {
	covered: boolean;
	missing: TokenName[];
}
