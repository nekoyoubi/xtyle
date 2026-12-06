import { XtyleElement, define, type StyleMode } from "./base.js";
import type { FullTone } from "../index.js";
import { progressHostCss } from "../markup/index.js";
import { rampColor, rampGradientStops, resolveOptionalPaletteName, paletteRegisterTokens, type Palette } from "../series.js";
import { readLiveRegister } from "./live-register.js";
import { FragmentHost } from "./fragment-host.js";
import { manifest, fragmentSources } from "./fragments/progress/source.generated.js";
import {
	resolveTone,
	resolveOptionalTone,
	PROGRESS_VARIANTS,
	PROGRESS_SIZES,
	PROGRESS_ORIENTS,
	PROGRESS_LINECAPS,
	PROGRESS_RAMP_MODES,
	PROGRESS_VALUE_FORMATS,
	PROGRESS_VALUE_POSITIONS,
	resolveVocab,
} from "../vocab.js";
import { hiddenFromAssistiveTech } from "./accessible-name.js";

export type ProgressVariant = (typeof PROGRESS_VARIANTS)[number];
export type ProgressSize = (typeof PROGRESS_SIZES)[number];
export type ProgressOrient = (typeof PROGRESS_ORIENTS)[number];
export type ProgressLinecap = (typeof PROGRESS_LINECAPS)[number];
export type ProgressValueFormat = "percent" | "value" | "value-max";
export type ProgressPulse = "fast" | "slow" | null;
export type ProgressRampMode = "solid" | "gradient";

export class XtyleProgress extends XtyleElement {
	protected override get styleMode(): StyleMode {
		return "auto";
	}

	protected override get resolvesThemeAtRuntime(): boolean {
		return true;
	}

	private fragment = new FragmentHost(this.root, manifest, fragmentSources, "progress", {
		applyIntent: () => {},
	});

	protected override get childAttributes(): readonly string[] {
		return [...super.childAttributes, "below", "tone", "pulse"];
	}

	override connectedCallback(): void {
		super.connectedCallback();
		this.observeChildren();
	}

	static get observedAttributes(): string[] {
		return ["variant", "tone", "size", "value", "min", "max", "indeterminate", "show-value", "value-format", "unit", "colorize-value", "value-position", "meter", "ramp", "ramp-mode", "reverse", "track", "thickness", "linecap", "orient", "label", "reading", "note", "aria-label", "aria-valuetext", "secondary", "secondary-tone"];
	}

	/** The visible caption above the bar. Distinct from `aria-label`, which names the control for a screen
	 * reader and renders nothing: two bars stacked in a panel are told apart by AT and not by eye unless
	 * one of them says what it is. Setting `label` alone also names the control, so the string is written
	 * once; an explicit `aria-label` still wins. */
	get label(): string {
		return this.getAttribute("label") ?? "";
	}
	set label(value: string | null) {
		this.reflectString("label", value);
	}

	/** A free-form reading on the caption line, opposite the label. Independent of `value-format`, because
	 * a meter's most useful reading is often not a number the component could have computed (`8/20`,
	 * `even`, `46 left`). */
	get reading(): string {
		return this.getAttribute("reading") ?? "";
	}
	set reading(value: string | null) {
		this.reflectString("reading", value);
	}

	/** A line of prose under the bar, explaining what the reading means. */
	get note(): string {
		return this.getAttribute("note") ?? "";
	}
	set note(value: string | null) {
		this.reflectString("note", value);
	}

	/** Which axis the bar fills along. `vertical` grows the indicator up the block axis natively, so a
	 * standing gauge needs no rotation: a rotated element keeps its pre-rotation layout box, and no
	 * percentage resolves against the side you can see. Linear only; a ring has no axis to stand up. */
	get orient(): ProgressOrient {
		return resolveVocab(this.getAttribute("orient"), PROGRESS_ORIENTS, "horizontal", "progress orient");
	}
	set orient(value: ProgressOrient) {
		this.setAttribute("orient", value);
	}

	get variant(): ProgressVariant {
		return resolveVocab(this.getAttribute("variant"), PROGRESS_VARIANTS, "linear", "progress variant");
	}
	set variant(value: ProgressVariant) {
		this.setAttribute("variant", value);
	}

	get tone(): FullTone {
		return resolveTone(this.getAttribute("tone"), "accent");
	}
	set tone(value: FullTone) {
		this.setAttribute("tone", value);
	}

	get size(): ProgressSize {
		return resolveVocab(this.getAttribute("size"), PROGRESS_SIZES, "md", "progress size");
	}
	set size(value: ProgressSize) {
		this.setAttribute("size", value);
	}

	get min(): number {
		return Number(this.getAttribute("min") ?? 0);
	}
	set min(value: number) {
		this.setAttribute("min", String(value));
	}

	get max(): number {
		return Number(this.getAttribute("max") ?? 100);
	}
	set max(value: number) {
		this.setAttribute("max", String(value));
	}

	/** A second span, read on the same range as `value`: above it, a pending amount drawn on from the fill in a
	 * quieter tone; below it, the part that would be lost, hatched, with the fill stopping at it. `null` draws none. */
	get secondary(): number | null {
		const raw = this.getAttribute("secondary");
		if (raw === null || raw === "") return null;
		const parsed = Number(raw);
		return Number.isFinite(parsed) ? parsed : null;
	}
	set secondary(value: number | null | undefined) {
		if (value === null || value === undefined) this.removeAttribute("secondary");
		else this.setAttribute("secondary", String(value));
	}

	get value(): number {
		return Number(this.getAttribute("value") ?? 0);
	}
	set value(value: number) {
		this.setAttribute("value", String(value));
	}

	get indeterminate(): boolean {
		return this.hasAttribute("indeterminate");
	}
	set indeterminate(value: boolean) {
		this.reflectBoolean("indeterminate", value);
	}

	get showValue(): boolean {
		return this.hasAttribute("show-value");
	}
	set showValue(value: boolean) {
		this.reflectBoolean("show-value", value);
	}

	get valueFormat(): ProgressValueFormat {
		return resolveVocab(this.getAttribute("value-format"), PROGRESS_VALUE_FORMATS, "percent", "progress value format");
	}
	set valueFormat(value: ProgressValueFormat) {
		this.setAttribute("value-format", value);
	}

	/** A unit appended to the `value` / `value-max` readout (e.g. `GB`); the `percent` format ignores it. */
	get unit(): string {
		return this.getAttribute("unit") ?? "";
	}
	set unit(value: string) {
		this.setAttribute("unit", value);
	}

	get colorizeValue(): boolean {
		return this.hasAttribute("colorize-value");
	}
	set colorizeValue(value: boolean) {
		this.reflectBoolean("colorize-value", value);
	}

	get valuePosition(): "end" | "inset" {
		return resolveVocab(this.getAttribute("value-position"), PROGRESS_VALUE_POSITIONS, "end", "progress value position");
	}
	set valuePosition(value: "end" | "inset") {
		this.setAttribute("value-position", value);
	}

	/** Report as a `meter` (a measurement against a capacity, e.g. disk used) rather than the default
	 * `progressbar` (a task advancing). Flips the ARIA role; the visual treatment is unchanged. */
	get meter(): boolean {
		return this.hasAttribute("meter");
	}
	set meter(value: boolean) {
		this.reflectBoolean("meter", value);
	}

	/** Color the fill by its own value along a ramp instead of a flat tone: a built-in `Palette`
	 * (`intensity` / `thermal` / `severity` / …), a JSON array of stop colors (`["#00f","#f00"]`), or a
	 * comma-separated stop list (`var(--info),var(--danger)`). Absent leaves the tone in charge. */
	get ramp(): Palette | string[] | null {
		const raw = this.getAttribute("ramp");
		if (!raw) return null;
		if (raw.startsWith("[")) {
			try {
				const parsed = JSON.parse(raw) as string[];
				return Array.isArray(parsed) && parsed.length ? parsed : null;
			} catch {
				return null;
			}
		}
		if (raw.includes(",")) {
			const stops = raw.split(",").map((s) => s.trim()).filter(Boolean);
			return stops.length ? stops : null;
		}
		return resolveOptionalPaletteName(raw, "progress ramp");
	}
	set ramp(value: Palette | string[] | null) {
		if (value === null) this.removeAttribute("ramp");
		else this.setAttribute("ramp", Array.isArray(value) ? JSON.stringify(value) : value);
	}

	/** How a `ramp` paints: `solid` (one color sampled at the current value off the live cascade) or
	 * `gradient` (the whole scale as a pure-CSS sweep clipped to the fill, SSR-safe, linear only). */
	get rampMode(): ProgressRampMode {
		return resolveVocab(this.getAttribute("ramp-mode"), PROGRESS_RAMP_MODES, "solid", "progress ramp mode");
	}
	set rampMode(value: ProgressRampMode) {
		this.setAttribute("ramp-mode", value);
	}

	get reverse(): boolean {
		return this.hasAttribute("reverse");
	}
	set reverse(value: boolean) {
		this.reflectBoolean("reverse", value);
	}

	/** The unfilled groove behind the indicator: absent leaves the default `--neutral-bg` rail, `none`
	 * drops it entirely (a ring reporting a window that may not exist reads better with no groove), and
	 * a tone paints it that tone's `-bg`. */
	get track(): "none" | FullTone | null {
		const raw = this.getAttribute("track");
		if (raw === null) return null;
		if (raw === "none") return "none";
		return resolveTone(raw, "neutral");
	}
	set track(value: "none" | FullTone | null) {
		if (value === null) this.removeAttribute("track");
		else this.setAttribute("track", value);
	}

	/** How heavy the meter reads, independent of its box. A unitless number is in ring units (the ring
	 * is a 40-unit viewBox at `r=16`), so the weight scales with the diameter; a CSS length (`6px`,
	 * `0.25rem`) is absolute, holding the same apparent weight at any size. Circular only. */
	get thickness(): string | null {
		return this.getAttribute("thickness");
	}
	set thickness(value: string | number | null) {
		if (value === null) this.removeAttribute("thickness");
		else this.setAttribute("thickness", String(value));
	}

	/** How a circular arc ends: `butt` stops exactly at the value, `round` adds a half-stroke cap past
	 * each end. Defaults to `butt` on a `meter`, whose reading should be exact, and `round` otherwise. */
	get linecap(): ProgressLinecap {
		return resolveVocab(this.getAttribute("linecap"), PROGRESS_LINECAPS, this.meter ? "butt" : "round", "progress linecap");
	}
	set linecap(value: ProgressLinecap | null) {
		if (value === null) this.removeAttribute("linecap");
		else this.setAttribute("linecap", value);
	}

	private get ariaRole(): string {
		return this.meter ? "meter" : "progressbar";
	}

	private fraction(): number {
		const span = this.max - this.min;
		if (!Number.isFinite(span) || span <= 0) return 0;
		const clamped = Math.min(Math.max(this.value, this.min), this.max);
		return (clamped - this.min) / span;
	}

	/** Reads the palette stop tokens off the live cascade so a solid fill's color tracks the theme. An
	 * authored stop list can name tokens no built-in palette does, so its own are read alongside them. */
	private paletteRegister(scheme: Palette | string[]): Record<string, string> {
		return readLiveRegister(this, paletteRegisterTokens(scheme), () => {
			if (this.root.firstChild) this.render();
		});
	}

	/** Circular rings only take a solid ramp; a stroke gradient would need a per-instance SVG def. */
	private effectiveRampMode(): ProgressRampMode {
		return this.rampMode === "gradient" && this.variant !== "circular" ? "gradient" : "solid";
	}

	private rampBindings(scheme: Palette | string[]): Record<string, unknown> {
		const reverse = this.reverse;
		if (this.effectiveRampMode() === "gradient") {
			return { ramp: true, rampMode: "gradient", rampStops: rampGradientStops(scheme, { reverse }) };
		}
		const color = rampColor(scheme, this.fraction(), this.paletteRegister(scheme), { reverse });
		if (color === "currentColor") return {};
		return { ramp: true, rampMode: "solid", rampColor: color };
	}

	/** The `<threshold>` config elements — direct children of the host, never displayed. Read live off
	 * the host's own children: they sit there as hidden direct children under SSR-light and as
	 * unprojected light children under a shadow render alike. The captured-group read is a fallback for
	 * a forced-light host whose scaffold paint relocated them out of the element. */
	private thresholdEls(): Element[] {
		const live = Array.from(this.children).filter((el) => el.tagName === "THRESHOLD");
		if (live.length) return live;
		return this.fragment.slottedNodes("").filter((n): n is Element => n instanceof Element && n.tagName === "THRESHOLD");
	}

	/** Declarative `<threshold below tone pulse>` children, sorted by their ceiling. The active band is the
	 * first whose `below` percent the current value falls under; it overrides the tone and may pulse. */
	private thresholds(): { below: number; tone: FullTone | null; pulse: ProgressPulse }[] {
		return this.thresholdEls()
			.map((el) => {
				const belowRaw = el.getAttribute("below");
				const below = belowRaw === null || belowRaw === "" ? Number.POSITIVE_INFINITY : Number(belowRaw);
				const pulseRaw = el.getAttribute("pulse");
				return {
					below: Number.isNaN(below) ? Number.POSITIVE_INFINITY : below,
					tone: resolveOptionalTone<FullTone>(el.getAttribute("tone")),
					pulse: (pulseRaw === "fast" || pulseRaw === "slow" ? pulseRaw : null) as ProgressPulse,
				};
			})
			.sort((a, b) => a.below - b.below);
	}

	private activeThreshold(): { below: number; tone: FullTone | null; pulse: ProgressPulse } | null {
		const bands = this.thresholds();
		if (bands.length === 0) return null;
		const span = this.max - this.min;
		const pct = span > 0 ? ((Math.min(Math.max(this.value, this.min), this.max) - this.min) / span) * 100 : 0;
		return bands.find((band) => pct < band.below) ?? null;
	}

	get effectiveTone(): FullTone {
		return this.activeThreshold()?.tone ?? this.tone;
	}

	private effectivePulse(): ProgressPulse {
		if (this.indeterminate) return null;
		return this.activeThreshold()?.pulse ?? null;
	}

	attributeChangedCallback(): void {
		if (this.root.firstChild) this.render();
	}

	private get bindings(): Record<string, unknown> {
		return {
			variant: this.variant,
			tone: this.effectiveTone,
			size: this.size,
			value: this.value,
			min: this.min,
			max: this.max,
			indeterminate: this.indeterminate,
			showValue: this.showValue,
			valueFormat: this.valueFormat,
			unit: this.getAttribute("unit") ?? undefined,
			colorizeValue: this.colorizeValue,
			valuePosition: this.valuePosition,
			pulse: this.effectivePulse(),
			track: this.track,
			thickness: this.thickness,
			linecap: this.linecap,
			secondary: this.secondary,
			secondaryTone: resolveOptionalTone<string>(this.getAttribute("secondary-tone")),
			orient: this.orient,
			label: this.getAttribute("label"),
			reading: this.getAttribute("reading"),
			note: this.getAttribute("note"),
			hasLabel: this.fragment.hasSlotted("label"),
			hasReading: this.fragment.hasSlotted("reading"),
			hasNote: this.fragment.hasSlotted("note"),
			role: this.ariaRole,
			ariaLabel: this.accessibleName,
			ariaLabelledby: this.accessibleName === null ? this.getAttribute("aria-labelledby") : null,
			ariaValuetext: this.getAttribute("aria-valuetext") ?? (this.reading || null),
			...(this.ramp ? this.rampBindings(this.ramp) : {}),
		};
	}

	/** An explicit `aria-label` wins; a visible `label` names the control when there is no other name, so
	 * a caption does not have to be written twice to be announced. */
	private get accessibleName(): string | null {
		const explicit = this.getAttribute("aria-label");
		if (explicit !== null) return explicit;
		if (this.getAttribute("aria-labelledby") !== null) return null;
		return this.label || null;
	}

	/** A signature of the state ops can't patch incrementally — the variant (linear vs circular
	 * are entirely different element trees), the indeterminate flag (it drops `aria-valuenow` and the
	 * indicator's inline size, which `setAttr` can't remove), `show-value` (it adds/removes the
	 * readout node), and the accessible name (switching between `aria-label` and `aria-labelledby`,
	 * or dropping the name entirely, requires removing an attribute, which `setAttr` can't do). When
	 * it changes, the structure is rebuilt rather than patched. */
	private shapeSignature(): string {
		const name = this.accessibleName;
		const labelledby = this.getAttribute("aria-labelledby");
		const named = name !== null ? `l:${name}` : labelledby !== null ? `b:${labelledby}` : "";
		const caption = `${this.label || this.fragment.hasSlotted("label") ? "L" : ""}${this.reading || this.fragment.hasSlotted("reading") ? "R" : ""}${this.note || this.fragment.hasSlotted("note") ? "N" : ""}`;
		return `${this.variant}|${this.orient}|${this.indeterminate}|${this.showValue}|${caption}|${named}`;
	}

	private warnIfUnnamed(): void {
		if (hiddenFromAssistiveTech(this)) return;
		if (this.accessibleName === null && !this.getAttribute("aria-labelledby")) {
			console.warn(
				`xtyle-progress: a ${this.ariaRole} has no accessible name. Provide a \`label\` or an \`aria-label\` so it is announced.`,
			);
		}
	}

	protected template(): string {
		return "";
	}

	private checkVocab(): void {
		void this.rampMode;
	}

	protected override render(): void {
		this.adoptComponentSheet();
		this.fragment.ensureScaffold(progressHostCss);
		this.fragment.reshapeIfChanged(this.shapeSignature());
		this.fragment.update(this.bindings);
		this.warnIfUnnamed();
		this.checkVocab();
	}
}

define("xtyle-progress", XtyleProgress);
