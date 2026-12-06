import { XtyleElement, define, type StyleMode } from "./base.js";
import type { Size, FullTone } from "../index.js";
import { switchHostCss } from "../markup/index.js";
import { FragmentHost, type FragmentIntent } from "./fragment-host.js";
import { NAME_ATTRIBUTES, hasHostName, hiddenFromAssistiveTech } from "./accessible-name.js";
import { manifest, fragmentSources } from "./fragments/switch/source.generated.js";
import { ORIENTATIONS, resolveTone, resolveVocab, SWITCH_LABEL_SIDES, SWITCH_SHAPES, SWITCH_SIZES } from "../vocab.js";

export class XtyleSwitch extends XtyleElement {
	static override readonly delegatesFocus = true;
	static formAssociated = true;

	protected override get styleMode(): StyleMode {
		return "auto";
	}

	private internals: ElementInternals | null = null;

	protected override formInternals(): ElementInternals | null {
		return this.internals;
	}
	private elementId = `xtyle-switch-${Math.random().toString(36).slice(2, 8)}`;
	private fragment = new FragmentHost(this.root, manifest, fragmentSources, "switch", {
		nameTarget: '[role="switch"]',
		applyIntent: (intent, event) => this.applyIntent(intent, event),
	});

	static get observedAttributes(): string[] {
		return ["checked", "disabled", "size", "tone", "shape", "orientation", "reverse", "label-side", "spread", "label", "labelledby", "on-label", "off-label", "label-on", "label-off", "name", "value", "focusable", "cursor", ...NAME_ATTRIBUTES];
	}

	constructor() {
		super();
		if (typeof this.attachInternals === "function") {
			this.internals = this.attachInternals();
		}
	}

	get checked(): boolean {
		return this.hasAttribute("checked");
	}
	set checked(value: boolean) {
		this.reflectBoolean("checked", value);
	}

	get disabled(): boolean {
		return this.hasAttribute("disabled");
	}
	set disabled(value: boolean) {
		this.reflectBoolean("disabled", value);
	}

	/** Whether the app's own keyboard cursor rests on this switch: draws the focus ring without moving focus. */
	get cursor(): boolean {
		return this.hasAttribute("cursor");
	}
	set cursor(value: boolean) {
		this.reflectBoolean("cursor", value);
	}

	get size(): Size {
		return resolveVocab(this.getAttribute("size"), SWITCH_SIZES, "md", "switch size");
	}
	set size(value: Size) {
		this.setAttribute("size", value);
	}

	get tone(): FullTone {
		return resolveTone(this.getAttribute("tone"), "accent");
	}
	set tone(value: FullTone) {
		this.setAttribute("tone", value);
	}

	get shape(): "pill" | "square" {
		return resolveVocab(this.getAttribute("shape"), SWITCH_SHAPES, "pill", "switch shape");
	}
	set shape(value: "pill" | "square") {
		this.setAttribute("shape", value);
	}

	get orientation(): "horizontal" | "vertical" {
		return resolveVocab(this.getAttribute("orientation"), ORIENTATIONS, "horizontal", "switch orientation");
	}
	set orientation(value: "horizontal" | "vertical") {
		this.setAttribute("orientation", value);
	}

	get reverse(): boolean {
		return this.hasAttribute("reverse");
	}
	set reverse(value: boolean) {
		this.reflectBoolean("reverse", value);
	}

	get labelSide(): "start" | "end" {
		return resolveVocab(this.getAttribute("label-side"), SWITCH_LABEL_SIDES, "start", "switch label side");
	}
	set labelSide(value: "start" | "end") {
		this.setAttribute("label-side", value);
	}

	get spread(): boolean {
		return this.hasAttribute("spread");
	}
	set spread(value: boolean) {
		this.reflectBoolean("spread", value);
	}

	get value(): string {
		return this.getAttribute("value") ?? "on";
	}
	set value(value: string | null | undefined) {
		this.reflectString("value", value);
	}

	attributeChangedCallback(): void {
		if (this.root.firstChild) this.render();
	}

	private get bindings(): Record<string, unknown> {
		return {
			checked: this.checked,
			disabled: this.disabled,
			focusable: this.focusable,
			cursor: this.cursor,
			size: this.size,
			tone: this.tone,
			shape: this.shape,
			orientation: this.orientation,
			reverse: this.reverse,
			labelSide: this.labelSide,
			spread: this.spread,
			label: this.getAttribute("label"),
			labelledby: this.getAttribute("labelledby"),
			onLabel: this.stateLabel("on"),
			offLabel: this.stateLabel("off"),
			elementId: this.elementId,
		};
	}

	/** `on-label`/`off-label` are the original host-side names. A fragment can't declare a prop
	 * matching /^on/ — that shape is reserved for declarative event binding — so `label-on` and
	 * `label-off` are the fragment-facing spellings. Both are read; the newer name wins. */
	private stateLabel(side: "on" | "off"): string | null {
		return this.getAttribute(`label-${side}`) ?? this.getAttribute(`${side}-label`);
	}

	/** Structural state ops can't patch incrementally: the `disabled` boolean attr and whether
	 * the label / state spans exist. A change here rebuilds; a `checked` toggle is a cheap patch. */
	private shapeSignature(): string {
		const hasState = this.stateLabel("on") != null || this.stateLabel("off") != null;
		return `${this.disabled}|${this.getAttribute("label") != null}|${hasState}`;
	}

	private syncForm(): void {
		if (!this.internals) return;
		this.internals.setFormValue(this.checked ? this.value : null);
	}

	private warnIfUnnamed(): void {
		if (hiddenFromAssistiveTech(this)) return;
		const hasName =
			this.getAttribute("labelledby") ||
			this.getAttribute("label") ||
			this.stateLabel("on") ||
			this.stateLabel("off") ||
			hasHostName(this);
		if (!hasName) {
			console.warn(
				"xtyle-switch: no accessible name. Provide a `label`, `labelledby`, or `label-on`/`label-off` so the toggle is announced.",
			);
		}
	}

	private applyIntent(intent: FragmentIntent, event: Event): void {
		if (intent.preventDefault) event.preventDefault();
		if (!intent.toggleChecked) return;
		this.checked = !this.checked;
		this.emitOwn("change", event, { checked: this.checked, value: this.value });
		this.syncForm();
	}

	protected template(): string {
		return "";
	}

	protected override render(): void {
		this.adoptComponentSheet();
		this.fragment.ensureScaffold(switchHostCss);
		this.fragment.reshapeIfChanged(this.shapeSignature());
		this.fragment.update(this.bindings);
		this.warnIfUnnamed();
		this.syncForm();
		this.verifyFormName();
	}
}

define("xtyle-switch", XtyleSwitch);
