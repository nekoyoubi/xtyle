import { XtyleElement, define, type StyleMode } from "./base.js";
import { ratingGap, ratingGlyphs, ratingUnits, ratingValueText, type RatingGlyphs, type RatingLayout, type RatingUnit } from "../markup/rating.js";
import { readLiveRegister } from "./live-register.js";
import { PALETTE_TOKENS, resolvePaletteName, type Palette } from "../series.js";
import { FragmentHost } from "./fragment-host.js";
import { manifest, fragmentSources } from "./fragments/rating/source.generated.js";
import { startDrag } from "./gesture.js";
import { flowKey } from "./flow-key.js";
import { RATING_LAYOUTS, SIZES, resolveOptionalTone, resolveVocab } from "../vocab.js";

/** The neutral track/surface color (the `e` "empty" nibble, shared with the Progress groove); also every
 * register token the icon marks read, so a browser-only consumer can reconstruct the minimal register the
 * silhouette + palette colors need. */
const RATING_TOKENS: readonly string[] = ["--neutral-bg", ...PALETTE_TOKENS];

function clamp(min: number, max: number, v: number): number {
	return v < min ? min : v > max ? max : v;
}

/**
 * A rating control, and the rank pips games draw. The element works out a state for each of the `max`
 * units (`filled`, `partial`, `empty`, `open`, `locked`, `gain`, `loss`) and the fill draws each one with
 * the icon for its state, so a fractional value shows an exact partial icon and a mod filling
 * `component.rating` can redraw any state, restructure the row, or clip a partial unit some other way. The
 * element keeps the behavior: pointer and keyboard input, the hover preview, the committed value, the
 * ARIA it carries as the host, and the hidden input that posts the value in a `<form>`. Read-only by
 * opt-in (`readonly`) it is a display; interactive (the default) it is a real slider — focusable,
 * arrow-key and pointer driven, emitting `input` / `change`. Client-rendered: the element's text is the
 * no-JS fallback and the accessible label.
 */
export class XtyleRating extends XtyleElement {
	/** Rating is the host: the element itself carries `role="slider"`, sizes the glyphs, and is the box a
	 * pointer position is measured against, so it always renders into its own light DOM (never a shadow
	 * scaffold) and the fill's rows lay out as its own children. */
	protected override get styleMode(): StyleMode {
		return "scoped";
	}

	/** Bakes palette colors from the live cascade, so it re-resolves on a live theme swap. */
	protected override get resolvesThemeAtRuntime(): boolean {
		return true;
	}

	private fragment = new FragmentHost(this.root, manifest, fragmentSources, "rating", {
		applyIntent: () => {},
		afterApply: () => this.adoptFill(),
	});

	static get observedAttributes(): string[] {
		return [
			"value",
			"max",
			"size",
			"icon",
			"empty-icon",
			"open-icon",
			"locked-icon",
			"gain-icon",
			"loss-icon",
			"open",
			"locked",
			"pending",
			"open-mark",
			"tones",
			"open-tone",
			"gap",
			"layout",
			"colors",
			"tone",
			"readonly",
			"allow-half",
			"allowhalf",
			"name",
			"label",
		];
	}

	protected template(): string {
		return "";
	}

	private captured = false;
	private painted = false;
	private fallbackLabel = "";
	private unitNodes: HTMLElement[] = [];
	private hiddenInput: HTMLInputElement | null = null;
	private dragging = false;
	private bound = false;

	get value(): number {
		const parsed = Number.parseFloat(this.getAttribute("value") ?? "0");
		return Number.isFinite(parsed) ? parsed : 0;
	}
	set value(value: number) {
		this.setAttribute("value", String(value));
	}

	get max(): number {
		const parsed = Number.parseInt(this.getAttribute("max") ?? "5", 10);
		return Number.isFinite(parsed) && parsed > 0 ? parsed : 5;
	}
	set max(value: number) {
		this.setAttribute("max", String(value));
	}

	get readonly(): boolean {
		return this.hasAttribute("readonly");
	}
	get allowHalf(): boolean {
		return this.hasAttribute("allow-half") || this.hasAttribute("allowhalf");
	}
	private get icon(): string {
		return this.getAttribute("icon") || "star";
	}
	private get palette(): Palette {
		return resolvePaletteName(this.getAttribute("colors"), "accents", "rating colors");
	}
	private get step(): number {
		return this.allowHalf ? 0.5 : 1;
	}

	private count(name: string): number {
		const parsed = Number.parseInt(this.getAttribute(name) ?? "0", 10);
		return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
	}

	/** How many units after the filled ones are available to take now; they draw as `open`. */
	get open(): number {
		return this.count("open");
	}
	set open(value: number) {
		this.setAttribute("open", String(value));
	}

	/** How many units at the end can't be reached yet; they draw as `locked`. */
	get locked(): number {
		return this.count("locked");
	}
	set locked(value: number) {
		this.setAttribute("locked", String(value));
	}

	/** A previewed change to `value`: positive marks the units it would fill as `gain`, negative marks the
	 * filled units it would take away as `loss`. The value itself doesn't move. */
	get pending(): number {
		const parsed = Number.parseFloat(this.getAttribute("pending") ?? "0");
		return Number.isFinite(parsed) ? parsed : 0;
	}
	set pending(value: number) {
		this.setAttribute("pending", String(value));
	}

	private get layout(): RatingLayout {
		return resolveVocab(this.getAttribute("layout"), RATING_LAYOUTS, "row", "rating layout");
	}

	private get unitTones(): Array<string | null> {
		const raw = this.getAttribute("tones");
		if (!raw) return [];
		return raw.split(",").map((entry) => {
			const name = entry.trim();
			return name ? resolveOptionalTone<string>(name) : null;
		});
	}

	private units(value: number): RatingUnit[] {
		return ratingUnits({ value, max: this.max, open: this.open, locked: this.locked, pending: this.pending, tones: this.unitTones });
	}

	connectedCallback(): void {
		// INFO: capture the fallback label before the base's first render replaces the light-DOM children
		const first = !this.captured;
		if (first) {
			this.fallbackLabel = (this.textContent ?? "").trim();
			this.captured = true;
		}
		super.connectedCallback();
		// INFO: the base renders (and binds) only on first connect, so re-render on reconnect to rebind
		if (!first) this.render();
	}

	disconnectedCallback(): void {
		this.unbind();
		this.watchFormReset(null);
		super.disconnectedCallback();
	}

	private resetForm: HTMLFormElement | null = null;
	private readonly onFormReset = (): void => queueMicrotask(() => this.formResetCallback());

	private watchFormReset(form: HTMLFormElement | null): void {
		if (form === this.resetForm) return;
		this.resetForm?.removeEventListener("reset", this.onFormReset);
		this.resetForm = form;
		form?.addEventListener("reset", this.onFormReset);
	}

	attributeChangedCallback(): void {
		if (this.captured) this.render();
	}

	private register(): Record<string, string> {
		return readLiveRegister(this, RATING_TOKENS, () => {
			if (this.captured) this.render();
		});
	}

	private label(value: number): string {
		return this.getAttribute("label") || this.fallbackLabel || this.valueText(value);
	}

	private valueText(value: number): string {
		return ratingValueText(value, this.max, this.open);
	}

	private glyphs(): RatingGlyphs {
		return ratingGlyphs(
			{
				icon: this.icon,
				emptyIcon: this.getAttribute("empty-icon"),
				openIcon: this.getAttribute("open-icon"),
				lockedIcon: this.getAttribute("locked-icon"),
				gainIcon: this.getAttribute("gain-icon"),
				lossIcon: this.getAttribute("loss-icon"),
			},
			{ register: this.register(), scheme: this.palette },
		);
	}

	private adoptFill(): void {
		this.unitNodes = [...this.querySelectorAll<HTMLElement>("[data-unit]")];
	}

	protected override render(): void {
		const max = this.max;
		const value = clamp(0, max, this.value);
		const size = resolveVocab(this.getAttribute("size"), SIZES, "md", "rating size");

		this.classList.add("xtyle-rating");
		this.classList.toggle("xtyle-rating--sm", size === "sm");
		this.classList.toggle("xtyle-rating--lg", size === "lg");
		this.classList.toggle("xtyle-rating--wrap", this.layout === "wrap");
		this.classList.toggle("xtyle-rating--ring", this.layout === "ring");
		this.classList.toggle("xtyle-rating--interactive", !this.readonly);
		const tone = resolveOptionalTone<string>(this.getAttribute("tone"));
		this.style.setProperty("--rating-fill", tone ? `var(--${tone})` : "");
		const openTone = resolveOptionalTone<string>(this.getAttribute("open-tone"));
		this.style.setProperty("--rating-open", openTone ? `var(--${openTone})` : "");
		const gap = ratingGap(this.getAttribute("gap"), this.icon);
		this.style.setProperty("--xtyle-rating-gap", gap);

		// INFO: SSR bakes glyphs against the default register, so an adopted SSR scaffold must rebuild once
		// against the live cascade or a dark theme keeps the wrong (light) `--neutral-bg` track color
		const adoptedSsr = !this.painted && this.querySelector("[data-root]") !== null;
		this.painted = true;

		const glyphs = this.glyphs();
		this.adoptComponentSheet();
		this.fragment.ensureScaffold("");
		if (adoptedSsr) this.fragment.remount();
		this.fragment.update({
			units: this.units(value),
			glyphs,
			openMark: this.getAttribute("open-mark") ?? "+",
			layout: this.layout,
			size,
		});

		this.applyA11y(value);
		this.syncHidden(value);
		if (this.readonly) this.unbind();
		else this.bind();
	}

	private applyA11y(value: number): void {
		if (this.readonly) {
			this.removeAttribute("tabindex");
			this.removeAttribute("aria-valuemin");
			this.removeAttribute("aria-valuemax");
			this.removeAttribute("aria-valuenow");
			this.removeAttribute("aria-valuetext");
			this.setAttribute("role", "img");
			this.setAttribute("aria-label", this.label(value));
		} else {
			this.setAttribute("role", "slider");
			this.setAttribute("tabindex", "0");
			this.setAttribute("aria-valuemin", "0");
			this.setAttribute("aria-valuemax", String(this.max));
			this.setAttribute("aria-valuenow", String(value));
			this.setAttribute("aria-valuetext", this.valueText(value));
			this.setAttribute("aria-label", this.label(value));
		}
	}

	/** The hidden input is plumbing, not chrome: it never renders, so it stays out of the fill and is
	 * appended to the host itself, where a `<form>` collects it. */
	private syncHidden(value: number): void {
		const name = this.getAttribute("name");
		if (!name || this.readonly) {
			this.hiddenInput?.remove();
			this.hiddenInput = null;
			this.watchFormReset(null);
			return;
		}
		if (!this.hiddenInput) {
			this.hiddenInput =
				this.querySelector<HTMLInputElement>(`input[type="hidden"][name="${CSS.escape(name)}"]`) ??
				document.createElement("input");
			this.hiddenInput.type = "hidden";
		}
		this.hiddenInput.name = name;
		this.hiddenInput.value = String(value);
		this.appendChild(this.hiddenInput);
		this.watchFormReset(this.hiddenInput.form);
	}

	private preview(value: number | null): void {
		const current = clamp(0, this.max, this.value);
		for (const node of this.unitNodes) {
			const index = Number(node.dataset.index);
			const at = index + 1;
			const state =
				value === null ? null : at <= value && at > current ? "gain" : at > value && at <= Math.ceil(current) ? "loss" : null;
			if (state) node.setAttribute("data-preview", state);
			else node.removeAttribute("data-preview");
		}
	}

	/** Snap a raw position up to the unit it lands in: anywhere on the Nth icon rates N (a half step
	 * rates the near half). `ceil`, not `round`, so the left edge of an icon still counts that whole icon. */
	private snap(raw: number): number {
		return clamp(0, this.max, Math.ceil(raw / this.step) * this.step);
	}

	/** Commit a value: snap to step, reflect it, and fire `input` (always) and `change` (on commit). */
	private commit(raw: number, changed: boolean): void {
		const value = this.snap(raw);
		this.value = value;
		this.dispatchEvent(new CustomEvent("input", { detail: { value }, bubbles: true }));
		if (changed) this.dispatchEvent(new CustomEvent("change", { detail: { value }, bubbles: true }));
	}

	private valueAt(clientX: number, clientY: number): number {
		const unit = this.unitAt(clientX, clientY);
		if (unit) {
			const rect = unit.getBoundingClientRect();
			const within = rect.width > 0 ? clamp(0, 1, (clientX - rect.left) / rect.width) : 1;
			return Number(unit.dataset.index) + within;
		}
		const rect = this.getBoundingClientRect();
		if (rect.width === 0) return 0;
		return clamp(0, 1, (clientX - rect.left) / rect.width) * this.max;
	}

	private unitAt(clientX: number, clientY: number): HTMLElement | null {
		const hit = typeof document.elementFromPoint === "function" ? document.elementFromPoint(clientX, clientY) : null;
		const unit = hit?.closest<HTMLElement>("[data-unit]");
		return unit && this.contains(unit) ? unit : null;
	}

	private onPointerDown = (e: PointerEvent): void => {
		if (this.readonly) return;
		this.dragging = true;
		this.commit(this.valueAt(e.clientX, e.clientY), true);
		startDrag(e, {
			axes: "x",
			onMove: (_, moved) => this.commit(this.valueAt(moved.clientX, moved.clientY), false),
			onEnd: () => {
				this.dragging = false;
				this.dispatchEvent(new CustomEvent("change", { detail: { value: this.value }, bubbles: true }));
			},
		});
	};
	private onPointerMove = (e: PointerEvent): void => {
		if (this.readonly || this.dragging) return;
		this.preview(this.snap(this.valueAt(e.clientX, e.clientY)));
	};
	private onPointerLeave = (): void => {
		if (!this.dragging) this.preview(null);
	};
	private onKeyDown = (e: KeyboardEvent): void => {
		if (this.readonly) return;
		const v = clamp(0, this.max, this.value);
		let next: number | null = null;
		const key = flowKey(e.key, this);
		if (key === "ArrowRight" || key === "ArrowUp") next = v + this.step;
		else if (key === "ArrowLeft" || key === "ArrowDown") next = v - this.step;
		else if (e.key === "Home") next = 0;
		else if (e.key === "End") next = this.max;
		if (next === null) return;
		e.preventDefault();
		this.commit(next, true);
	};

	private bind(): void {
		if (this.bound) return;
		this.bound = true;
		this.addEventListener("pointerdown", this.onPointerDown);
		this.addEventListener("pointermove", this.onPointerMove);
		this.addEventListener("pointerleave", this.onPointerLeave);
		this.addEventListener("keydown", this.onKeyDown);
	}
	private unbind(): void {
		if (!this.bound) return;
		this.bound = false;
		this.removeEventListener("pointerdown", this.onPointerDown);
		this.removeEventListener("pointermove", this.onPointerMove);
		this.removeEventListener("pointerleave", this.onPointerLeave);
		this.removeEventListener("keydown", this.onKeyDown);
	}
}

define("xtyle-rating", XtyleRating);
