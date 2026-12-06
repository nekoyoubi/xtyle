import { XtyleElement, define, type StyleMode } from "./base.js";
import type { FullTone } from "../vocab.js";
import { textHostCss } from "../markup/index.js";
import { FragmentHost } from "./fragment-host.js";
import { manifest, fragmentSources } from "./fragments/text/source.generated.js";
import { fitText, type FitTextHandle } from "../fit-text.js";
import { resolveTone, EMPHASIS_TONES, resolveVocab, TEXT_TAGS, TEXT_SIZES, TEXT_WEIGHTS, TEXT_LEADINGS, TEXT_FITS } from "../vocab.js";

export type TextAs = "p" | "span";
export type TextSize = "xs" | "sm" | "body" | "lg";
export type TextWeight = "normal" | "medium" | "semibold" | "bold";
export type TextLeading = "tight" | "snug" | "loose";
export type TextFit = "none" | "shrink";
export type TextTone = "default" | "muted" | "subtle" | FullTone;

export class XtyleText extends XtyleElement {
	protected override get styleMode(): StyleMode {
		return "auto";
	}

	private fragment = new FragmentHost(this.root, manifest, fragmentSources, "text", {
		applyIntent: () => {},
	});

	static get observedAttributes(): string[] {
		return ["as", "size", "weight", "leading", "tone", "mono", "fit", "fit-min", "fit-step", "fit-within", "fit-within-min", "fit-fallbacks"];
	}

	get as(): TextAs {
		return resolveVocab(this.getAttribute("as"), TEXT_TAGS, "p", "text tag");
	}
	set as(value: TextAs) {
		this.setAttribute("as", value);
	}

	get size(): TextSize {
		return resolveVocab(this.getAttribute("size"), TEXT_SIZES, "body", "text size");
	}
	set size(value: TextSize) {
		this.setAttribute("size", value);
	}

	get weight(): TextWeight {
		return resolveVocab(this.getAttribute("weight"), TEXT_WEIGHTS, "normal", "text weight");
	}
	set weight(value: TextWeight) {
		this.setAttribute("weight", value);
	}

	get leading(): TextLeading {
		return resolveVocab(this.getAttribute("leading"), TEXT_LEADINGS, "snug", "text leading");
	}
	set leading(value: TextLeading) {
		this.setAttribute("leading", value);
	}

	get tone(): TextTone {
		return resolveTone(this.getAttribute("tone"), "default", EMPHASIS_TONES);
	}
	set tone(value: TextTone) {
		this.setAttribute("tone", value);
	}

	get mono(): boolean {
		return this.hasAttribute("mono");
	}
	set mono(value: boolean) {
		this.reflectBoolean("mono", value);
	}

	/**
	 * `shrink` fits the text to its box: its size steps down to `fitMin`, then each of `fitFallbacks` is
	 * tried, then the box shrinks to `fitWithinMin`, and a `crowded` event fires if nothing fits.
	 */
	get fit(): TextFit {
		return resolveVocab(this.getAttribute("fit"), TEXT_FITS, "none", "text fit");
	}
	set fit(value: TextFit) {
		this.setAttribute("fit", value);
	}

	/** The smallest scale `fit="shrink"` goes to, as a fraction of the text's own size. */
	get fitMin(): number {
		const value = Number(this.getAttribute("fit-min"));
		return Number.isFinite(value) && value > 0 ? value : 0.6;
	}
	set fitMin(value: number) {
		this.setAttribute("fit-min", String(value));
	}

	/** How far each `fit="shrink"` step shrinks the scale. */
	get fitStep(): number {
		const value = Number(this.getAttribute("fit-step"));
		return Number.isFinite(value) && value > 0 ? value : 0.05;
	}
	set fitStep(value: number) {
		this.setAttribute("fit-step", String(value));
	}

	/** A selector for the box `fit="shrink"` fits inside, matched from the parent outward. Defaults to the parent. */
	get fitWithin(): string | null {
		return this.getAttribute("fit-within");
	}
	set fitWithin(value: string | null) {
		if (value) this.setAttribute("fit-within", value);
		else this.removeAttribute("fit-within");
	}

	/** The smallest scale the box itself shrinks to once the text and its fallbacks are spent. `1` leaves the box alone. */
	get fitWithinMin(): number {
		const value = Number(this.getAttribute("fit-within-min"));
		return Number.isFinite(value) && value > 0 ? Math.min(1, value) : 1;
	}
	set fitWithinMin(value: number) {
		this.setAttribute("fit-within-min", String(value));
	}

	/** Shorter strings tried in order once the text is at `fitMin` and still overflows; the attribute takes a JSON array. */
	get fitFallbacks(): string[] {
		try {
			const parsed: unknown = JSON.parse(this.getAttribute("fit-fallbacks") ?? "[]");
			return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === "string") : [];
		} catch {
			return [];
		}
	}
	set fitFallbacks(value: string[]) {
		if (value.length) this.setAttribute("fit-fallbacks", JSON.stringify(value));
		else this.removeAttribute("fit-fallbacks");
	}

	/** Measures the fit again on the next frame, for a change in the box its observers can't see. */
	refit(): void {
		this.fitHandle?.refit();
	}

	private fitHandle: FitTextHandle | null = null;
	private fitKey = "";
	private fitTarget: HTMLElement | null = null;

	private fitBox(): Element | null {
		const parent = this.parentElement;
		const selector = this.fitWithin;
		if (!parent || !selector) return parent;
		try {
			return parent.closest(selector) ?? parent;
		} catch {
			return parent;
		}
	}

	private fitContent(): HTMLElement {
		return this.isShadow() ? this : (this.root.querySelector<HTMLElement>(".xtyle-text") ?? this);
	}

	private syncFit(): void {
		const active = this.isConnected && this.fit === "shrink";
		const target = active ? this.fitContent() : null;
		const box = active ? this.fitBox() : null;
		const key = active
			? [this.fitMin, this.fitStep, this.fitWithinMin, this.getAttribute("fit-within"), JSON.stringify(this.fitFallbacks)].join("|")
			: "";
		if (key === this.fitKey && target === this.fitTarget) return;
		this.fitHandle?.();
		this.fitHandle = null;
		this.fitKey = key;
		this.fitTarget = target;
		if (!target || !box) return;
		this.fitHandle = fitText(target, {
			min: this.fitMin,
			step: this.fitStep,
			within: box,
			withinMin: this.fitWithinMin,
			fallbacks: this.fitFallbacks,
			onCrowded: (result) => this.emitOwn("crowded", null, result),
			write: (_target, scale) => {
				if (scale === 1) this.style.removeProperty("--xtyle-fit");
				else this.style.setProperty("--xtyle-fit", String(scale));
			},
		});
	}

	override connectedCallback(): void {
		super.connectedCallback();
		this.syncFit();
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		this.syncFit();
	}

	attributeChangedCallback(): void {
		if (this.root.firstChild) this.render();
	}

	private get bindings(): Record<string, unknown> {
		return {
			as: this.as,
			size: this.size,
			weight: this.weight,
			leading: this.leading,
			tone: this.tone,
			mono: this.mono,
		};
	}

	/** A signature of the state ops can't express incrementally — the element tag (`as`), which a
	 * `setAttr` class patch can't switch. When it changes, the structure is rebuilt rather than patched. */
	private shapeSignature(): string {
		return this.as;
	}

	protected template(): string {
		return "";
	}

	protected override render(): void {
		this.adoptComponentSheet();
		this.fragment.ensureScaffold(textHostCss);
		this.fragment.reshapeIfChanged(this.shapeSignature());
		this.fragment.update(this.bindings);
		this.syncFit();
	}
}

define("xtyle-text", XtyleText);
