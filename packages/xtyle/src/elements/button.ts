import { XtyleElement, define, type StyleMode } from "./base.js";
import type { ButtonVariant, ButtonAlign, Size, FullTone } from "../index.js";
import { buttonHostCss } from "../markup/index.js";
import type { ButtonSize } from "../markup/button.js";
import { FragmentHost } from "./fragment-host.js";
import { forwardAccessibleDescription, hiddenFromAssistiveTech } from "./accessible-name.js";
import { manifest, fragmentSources } from "./fragments/button/source.generated.js";
import { resolveTone, resolveVocab, BUTTON_VARIANTS, BUTTON_SIZES, BUTTON_ALIGNS } from "../vocab.js";
import { FrameWear, readFramePadding, type FramePadding, type WornFrameBindings } from "./frame-wear.js";


export class XtyleButton extends XtyleElement {
	static override readonly delegatesFocus = true;
	static formAssociated = true;

	private fragment = new FragmentHost(this.root, manifest, fragmentSources, "button", {
		applyIntent: () => {},
		afterApply: () => {
			forwardAccessibleDescription(this, this.root.querySelector(".xtyle-button"));
			this.wear.watch({ surface: this.frameSurface() });
		},
	});
	private wear = new FrameWear(this, {
		target: "button",
		states: true,
		defaults: { padding: 0 },
		onChange: () => {
			if (this.isConnected && this.root.firstChild) this.render();
		},
	});
	private wornFrame: WornFrameBindings | null = null;

	override connectedCallback(): void {
		this.wear.connect();
		super.connectedCallback();
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		this.wear.disconnect();
	}

	/** A theme frame to wear, by name, on any variant. A `slice` frame is drawn as `border-image` by the theme's
	 * skin, its `states` drawing hover, press, focus and disabled; a procedural kind is drawn for the button's box,
	 * a state the frame names drawing over it in that state. Left out, a solid button wears whatever frame the theme
	 * targets at `button` (and `button:hover`, …). */
	get frame(): string {
		return this.getAttribute("frame") ?? "";
	}
	set frame(value: string | null | undefined) {
		this.reflectString("frame", value);
	}

	/** Whether a procedural frame pads the button to clear it. `auto` (the default) grows each side's padding to
	 * the frame's clearance where that is more than the size's own; `none` draws the frame and adds nothing. Either
	 * way `--xtyle-button-frame-padding` replaces the result. */
	get framePadding(): FramePadding {
		return readFramePadding(this, "button");
	}
	set framePadding(value: FramePadding) {
		this.setAttribute("frame-padding", value);
	}

	private frameSurface(): HTMLElement | null {
		return this.root.querySelector<HTMLElement>(".xtyle-button");
	}

	private ariaLabelValue: string | null = null;
	private ariaLabelledbyValue: string | null = null;
	private internals: ElementInternals | null = null;

	constructor() {
		super();
		if ("attachInternals" in this) {
			try {
				this.internals = this.attachInternals();
			} catch {
				this.internals = null;
			}
		}
		this.addEventListener("click", (event) => this.gateHoldClick(event), { capture: true });
		this.addEventListener("click", (event) => this.submitAcrossShadow(event));
		this.addEventListener("pointerdown", (event) => {
			if (this.hold > 0 && event.button === 0) this.push();
		});
		for (const type of ["pointerup", "pointerleave", "pointercancel"]) this.addEventListener(type, () => this.release());
		this.addEventListener("keydown", (event) => {
			if (this.hold <= 0 || (event.key !== "Enter" && event.key !== " ")) return;
			event.preventDefault();
			if (!event.repeat) this.push();
		});
		this.addEventListener("keyup", (event) => {
			if (this.hold > 0 && (event.key === "Enter" || event.key === " ")) this.release();
		});
		this.addEventListener("blur", () => this.release());
	}

	/** How long, in milliseconds, the button has to be held before it fires. `0` (the default) fires on a press. */
	get hold(): number {
		const parsed = Number.parseFloat(this.getAttribute("hold") ?? "0");
		return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
	}
	set hold(value: number) {
		if (value > 0) this.setAttribute("hold", String(value));
		else this.removeAttribute("hold");
	}

	private holdStarted: number | null = null;
	private holdFrame = 0;
	private holdPassing = false;

	/**
	 * Starts a hold, the way a pointer or Enter/Space does, for a game driving the button from its own
	 * confirm key. Pair with {@link release}. Does nothing on a button without `hold`, or a blocked one.
	 */
	push(): void {
		if (this.hold <= 0 || this.holdStarted !== null || this.disabled || this.loading || this.unavailable) return;
		this.holdStarted = performance.now();
		this.emitOwn("holdstart", null, { hold: this.hold });
		this.holdFrame = requestAnimationFrame(this.holdTick);
	}

	/** Lets go of a hold. Before the time is up it cancels with a `holdcancel` event; after, the press already fired. */
	release(): void {
		if (this.holdStarted === null) return;
		const progress = Math.min(1, (performance.now() - this.holdStarted) / this.hold);
		this.stopHold();
		if (progress < 1) this.emitOwn("holdcancel", null, { progress });
	}

	private holdTick = (): void => {
		if (this.holdStarted === null) return;
		const elapsed = performance.now() - this.holdStarted;
		const progress = Math.min(1, elapsed / this.hold);
		const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
		this.style.setProperty("--xtyle-button-hold-progress", still ? "0" : String(progress));
		const count = this.root.querySelector<HTMLElement>('[part~="hold-count"]');
		if (count) count.textContent = still ? `${Math.max(0, (this.hold - elapsed) / 1000).toFixed(1)}s` : "";
		if (progress >= 1) {
			this.stopHold();
			this.fireHeld();
			return;
		}
		this.holdFrame = requestAnimationFrame(this.holdTick);
	};

	private stopHold(): void {
		cancelAnimationFrame(this.holdFrame);
		this.holdStarted = null;
		this.style.removeProperty("--xtyle-button-hold-progress");
		const count = this.root.querySelector<HTMLElement>('[part~="hold-count"]');
		if (count) count.textContent = "";
	}

	private fireHeld(): void {
		const control = this.root.querySelector<HTMLElement>('[part~="button"]');
		this.holdPassing = true;
		try {
			(control ?? this).click();
		} finally {
			this.holdPassing = false;
		}
	}

	private gateHoldClick(event: Event): void {
		if (this.hold <= 0 || this.holdPassing) return;
		event.preventDefault();
		event.stopImmediatePropagation();
	}

	protected override formInternals(): ElementInternals | null {
		return this.internals;
	}

	protected override get styleMode(): StyleMode {
		return "auto";
	}

	static get observedAttributes(): string[] {
		return ["variant", "tone", "size", "align", "type", "form", "href", "disabled", "loading", "block", "wrap", "hold", "icon-only", "pressed", "selected", "focusable", "cursor", "unavailable", "frame", "frame-padding", "aria-label", "aria-labelledby", "aria-description", "aria-describedby", "aria-disabled"];
	}

	private get submitsThroughHost(): boolean {
		return this.isShadow() || this.hasAttribute("form");
	}

	private submitAcrossShadow(event: Event): void {
		const type = this.getAttribute("type");
		if (type !== "submit" && type !== "reset") return;
		if (this.unavailable) {
			if (!this.submitsThroughHost) event.preventDefault();
			return;
		}
		if (!this.submitsThroughHost || this.href != null || this.disabled || this.loading) return;
		const form = this.internals?.form;
		if (!form) return;
		queueMicrotask(() => {
			if (event.defaultPrevented) return;
			if (type === "submit") form.requestSubmit();
			else form.reset();
		});
	}

	get variant(): ButtonVariant {
		return resolveVocab(this.getAttribute("variant"), BUTTON_VARIANTS, "solid", "button variant");
	}
	set variant(value: ButtonVariant) {
		this.setAttribute("variant", value);
	}

	get tone(): FullTone {
		return resolveTone(this.getAttribute("tone"), "accent");
	}
	set tone(value: FullTone) {
		this.setAttribute("tone", value);
	}

	get size(): ButtonSize {
		return resolveVocab(this.getAttribute("size"), BUTTON_SIZES, "md", "button size");
	}
	set size(value: ButtonSize) {
		this.setAttribute("size", value);
	}

	get align(): ButtonAlign {
		return resolveVocab(this.getAttribute("align"), BUTTON_ALIGNS, "center", "button align");
	}
	set align(value: ButtonAlign) {
		this.setAttribute("align", value);
	}

	get disabled(): boolean {
		return this.hasAttribute("disabled");
	}
	set disabled(value: boolean) {
		this.reflectBoolean("disabled", value);
	}

	get loading(): boolean {
		return this.hasAttribute("loading");
	}
	set loading(value: boolean) {
		this.reflectBoolean("loading", value);
	}

	get block(): boolean {
		return this.hasAttribute("block");
	}
	set block(value: boolean) {
		this.reflectBoolean("block", value);
	}

	get wrap(): boolean {
		return this.hasAttribute("wrap");
	}
	set wrap(value: boolean) {
		this.reflectBoolean("wrap", value);
	}

	get iconOnly(): boolean {
		return this.hasAttribute("icon-only");
	}
	set iconOnly(value: boolean) {
		this.reflectBoolean("icon-only", value);
	}

	get pressed(): boolean | null {
		const value = this.getAttribute("pressed");
		if (value === null) return null;
		return value !== "false";
	}
	set pressed(value: boolean | null) {
		if (value === null) this.removeAttribute("pressed");
		else this.setAttribute("pressed", String(value));
	}

	get selected(): boolean | null {
		const value = this.getAttribute("selected");
		if (value === null) return null;
		return value !== "false";
	}
	set selected(value: boolean | null) {
		if (value === null) this.removeAttribute("selected");
		else this.setAttribute("selected", String(value));
	}

	/**
	 * Whether the button can't be used right now but should stay reachable: it reads and looks disabled
	 * (`aria-disabled` on the inner control) while staying in the tab order, so a keyboard or
	 * screen-reader user can land on it and hear why. Clicks still fire for the app to explain itself;
	 * it never submits or resets a form. `aria-disabled="true"` on the host means the same.
	 */
	get unavailable(): boolean {
		return this.hasAttribute("unavailable") || this.getAttribute("aria-disabled") === "true";
	}
	set unavailable(value: boolean) {
		this.reflectBoolean("unavailable", value);
	}

	/** Whether the app's own keyboard cursor rests on this button: draws the focus ring without moving focus. */
	get cursor(): boolean {
		return this.hasAttribute("cursor");
	}
	set cursor(value: boolean) {
		this.reflectBoolean("cursor", value);
	}

	get href(): string | null {
		return this.getAttribute("href");
	}

	attributeChangedCallback(name?: string): void {
		// INFO: `aria-label`/`aria-labelledby` are invalid on the roleless host and never reach the
		// inner control, so capture them off the host and forward them onto the `<button>`/`<a>`
		if (name === "aria-label" || name === "aria-labelledby") {
			const value = this.getAttribute(name);
			if (value !== null) {
				if (name === "aria-label") this.ariaLabelValue = value;
				else this.ariaLabelledbyValue = value;
				this.removeAttribute(name);
				return;
			}
		}
		if (this.root.firstChild) this.render();
	}

	private get bindings(): Record<string, unknown> {
		return {
			variant: this.variant,
			tone: this.tone,
			size: this.size,
			align: this.align,
			type: this.submitsThroughHost ? "button" : (this.getAttribute("type") ?? "button"),
			href: this.href,
			disabled: this.disabled,
			loading: this.loading,
			block: this.block,
			wrap: this.wrap,
			hold: this.hold,
			iconOnly: this.iconOnly,
			pressed: this.pressed,
			selected: this.selected,
			focusable: this.focusable,
			cursor: this.cursor,
			unavailable: this.unavailable,
			ariaLabel: this.ariaLabelValue ?? (this.ariaLabelledbyValue ? null : this.slottedName()),
			ariaLabelledby: this.ariaLabelledbyValue,
			frame: this.wornFrame,
			framePadding: this.framePadding,
		};
	}

	/** A signature of the state ops can't express incrementally — the tag (`href`) and the
	 * blocked state (`disabled` / `loading`, which add a boolean attr a `setAttr` can't remove).
	 * When it changes, the structure is rebuilt rather than patched. */
	private shapeSignature(): string {
		const frame = this.wornFrame ? `framed:${Object.keys(this.wornFrame.states).join(",")}` : "";
		return `${this.href != null}|${this.disabled || this.loading}|${this.hold > 0}|${frame}`;
	}

	private warnIfUnnamed(): void {
		if (hiddenFromAssistiveTech(this)) return;
		// INFO: on upgrade, attributes fire in DOM order, so this can run before `aria-label` is
		// captured onto `ariaLabelValue`; honor the live attribute too or it warns spuriously mid-upgrade
		const named =
			this.ariaLabelValue ||
			this.ariaLabelledbyValue ||
			this.getAttribute("aria-label") ||
			this.getAttribute("aria-labelledby");
		if (this.iconOnly && !named) {
			console.warn(
				"xtyle-button: an icon-only button has no accessible name. Provide an `aria-label` so it is announced.",
			);
		}
	}

	protected template(): string {
		return "";
	}

	protected override render(): void {
		this.adoptComponentSheet();
		this.fragment.ensureScaffold(buttonHostCss);
		this.wornFrame = this.hasAttribute("frame") || this.variant === "solid" ? this.wear.bindings({ surface: this.frameSurface() }, false) : null;
		this.fragment.reshapeIfChanged(this.shapeSignature());
		this.fragment.update(this.bindings);
		this.wireLabelSlot();
		this.warnIfUnnamed();
	}

	private wiredLabelSlot: HTMLSlotElement | null = null;
	private wireLabelSlot(): void {
		const slot = this.root.querySelector<HTMLSlotElement>("slot:not([name])");
		if (!slot || slot === this.wiredLabelSlot) return;
		this.wiredLabelSlot = slot;
		slot.addEventListener("slotchange", () => this.fragment.update(this.bindings));
	}
}

define("xtyle-button", XtyleButton);
