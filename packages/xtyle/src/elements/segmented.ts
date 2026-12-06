import { XtyleElement, define, readAttrOrProp, readBoolAttrOrProp, type StyleMode } from "./base.js";
import type { Size, FullTone } from "../index.js";
import { segmentedHostCss, normalizeSegments, selectedValue, type Segment, type SegmentInput } from "../markup/index.js";
import { FragmentHost, type FragmentIntent } from "./fragment-host.js";
import { manifest, fragmentSources } from "./fragments/segmented/source.generated.js";
import { resolveTone, resolveVocab, SEGMENTED_VARIANTS, SIZES } from "../vocab.js";
import { hiddenFromAssistiveTech } from "./accessible-name.js";

interface NavContext {
	enabledKeys: string[];
	selected: string;
}

export class XtyleSegmented extends XtyleElement {
	static override readonly delegatesFocus = true;
	protected override get styleMode(): StyleMode {
		return "auto";
	}

	static formAssociated = true;

	private internals: ElementInternals | null = null;

	protected override formInternals(): ElementInternals | null {
		return this.internals;
	}
	private elementId = `xtyle-segmented-${Math.random().toString(36).slice(2, 8)}`;
	private fragment = new FragmentHost(this.root, manifest, fragmentSources, "segmented", {
		nameTarget: '[role="radiogroup"]',
		hostName: false,
		context: (handler) => (handler === "navKeydown" || handler === "stepOption" ? this.navContext() : undefined),
		applyIntent: (intent, event) => this.applyIntent(intent, event),
	});

	static get observedAttributes(): string[] {
		return ["value", "options", "disabled", "size", "tone", "label", "labelledby", "aria-label", "name", "focusable", "cursor", "variant", "device", "prev-glyph", "next-glyph"];
	}

	constructor() {
		super();
		if (typeof this.attachInternals === "function") this.internals = this.attachInternals();
	}

	private settleHandle = 0;

	override connectedCallback(): void {
		super.connectedCallback();
		this.observeChildren();
		this.scheduleSettle();
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		if (this.settleHandle && typeof cancelAnimationFrame !== "undefined") cancelAnimationFrame(this.settleHandle);
		this.settleHandle = 0;
	}

	/** Re-assert the child→slot mapping once the DOM settles after connect: a framework re-render or a
	 * view-transition swap can connect this element before its `[slot="segment"]` children are in place,
	 * which would leave a segment unslotted and its content unstyled until the next render. A second pass
	 * on the next frame runs against the settled child set. */
	private scheduleSettle(): void {
		if (typeof requestAnimationFrame === "undefined") return;
		if (this.settleHandle) cancelAnimationFrame(this.settleHandle);
		this.settleHandle = requestAnimationFrame(() => {
			this.settleHandle = 0;
			if (this.isConnected && this.root.firstChild) this.render();
		});
	}

	private optionsProp: Segment[] | null = null;

	/** The light-DOM segment children — `[slot="segment"]` before the element reindexes them, and
	 * `[slot^="segment-"]` after — the rich-content authoring mode where each segment projects an
	 * icon or other framework-owned markup instead of a plain text label. */
	private get segChildren(): HTMLElement[] {
		return (Array.from(this.children) as HTMLElement[]).filter((el) => {
			const slot = el.getAttribute("slot");
			return slot === "segment" || (slot?.startsWith("segment-") ?? false);
		});
	}

	/** Derive segments from the light-DOM children: `value` / `label` / `disabled` read off each child
	 * (attributes, or the DOM properties a framework may set instead), plus the `slot` name the fill
	 * projects the child's content through. Selection, roving tabindex, and the form value are then
	 * identical to the `options` path — the segments just carry a slot instead of a text label. */
	private childSegments(): Segment[] {
		return this.segChildren.map((child, i) => {
			const value = readAttrOrProp(child, "value") ?? String(i);
			const label = readAttrOrProp(child, "label") ?? child.getAttribute("aria-label") ?? value;
			const disabled = readBoolAttrOrProp(child, "disabled") || child.getAttribute("aria-disabled") === "true";
			const seg: Segment = { value, label, slot: `segment-${i}` };
			if (disabled) seg.disabled = true;
			const title = readAttrOrProp(child, "title");
			if (title) seg.title = title;
			return seg;
		});
	}

	/** Options as the comma-string shorthand (`label:value` pairs or bare labels), or a structured
	 * `{ value, label }[]` set through the JS property for labels that differ from their value or carry
	 * commas / colons the shorthand can't survive. Light-DOM `[slot="segment"]` children win over both
	 * when present, so a rich-content bar can still fall back to the `options` shorthand. */
	private get segments(): Segment[] {
		const fromChildren = this.childSegments();
		if (fromChildren.length > 0) return fromChildren;
		return this.optionsProp ?? normalizeSegments(this.getAttribute("options"));
	}

	/** Project each light-DOM child through its own named slot so live framework content stays mounted
	 * and reactive — mirrors the fill's `<slot name="segment-${i}">` by index. */
	private assignSegmentSlots(): void {
		this.segChildren.forEach((child, i) => child.setAttribute("slot", `segment-${i}`));
	}

	get options(): Segment[] {
		return this.segments;
	}
	set options(value: SegmentInput | null | undefined) {
		this.optionsProp = value == null ? null : normalizeSegments(value);
		if (this.root.firstChild) this.render();
	}

	get value(): string {
		return selectedValue(this.segments, this.getAttribute("value"));
	}
	set value(next: string) {
		this.setAttribute("value", next);
	}

	get disabled(): boolean {
		return this.hasAttribute("disabled");
	}
	set disabled(value: boolean) {
		this.reflectBoolean("disabled", value);
	}

	/** Whether the app's own keyboard cursor rests on this group: draws the focus ring on the selected segment without moving focus. */
	get cursor(): boolean {
		return this.hasAttribute("cursor");
	}
	set cursor(value: boolean) {
		this.reflectBoolean("cursor", value);
	}

	/** `row` (default) shows every option; `cycle` shows the chosen one between prev/next steps, with a dot per option. */
	get variant(): (typeof SEGMENTED_VARIANTS)[number] {
		return resolveVocab(this.getAttribute("variant"), SEGMENTED_VARIANTS, "row", "segmented variant");
	}
	set variant(value: (typeof SEGMENTED_VARIANTS)[number]) {
		this.setAttribute("variant", value);
	}

	get size(): Size {
		return resolveVocab(this.getAttribute("size"), SIZES, "md", "segmented size");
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

	attributeChangedCallback(): void {
		if (this.root.firstChild) this.render();
	}

	private get bindings(): Record<string, unknown> {
		return {
			segments: this.segments,
			value: this.getAttribute("value"),
			disabled: this.disabled,
			focusable: this.focusable,
			cursor: this.cursor,
			size: this.size,
			tone: this.tone,
			label: this.getAttribute("label"),
			labelledby: this.getAttribute("labelledby"),
			ariaLabel: this.getAttribute("aria-label"),
			elementId: this.elementId,
			variant: this.variant,
			device: this.getAttribute("device"),
			prevGlyph: this.getAttribute("prev-glyph"),
			nextGlyph: this.getAttribute("next-glyph"),
		};
	}

	/** Structural state ops can't patch incrementally: the option set and the `disabled` boolean
	 * attr on each button, plus whether the label span exists. A change here rebuilds; a selection
	 * move is a cheap patch that keeps the focused node. */
	private shapeSignature(): string {
		const segs = JSON.stringify(this.segments);
		const naming = `${this.getAttribute("label")}|${this.getAttribute("labelledby")}|${this.getAttribute("aria-label")}`;
		return `${this.disabled}|${naming}|${segs}|${this.variant}|${this.getAttribute("device")}|${this.getAttribute("prev-glyph")}|${this.getAttribute("next-glyph")}`;
	}

	private syncForm(): void {
		this.internals?.setFormValue(this.value);
	}

	private navContext(): NavContext {
		const enabledKeys = this.disabled ? [] : this.segments.filter((s) => !s.disabled).map((s) => s.value);
		return { enabledKeys, selected: this.value };
	}

	private applyIntent(intent: FragmentIntent, event: Event): void {
		if (intent.preventDefault) event.preventDefault();
		if (intent.select !== undefined && intent.select !== this.value) {
			this.value = intent.select;
			this.emitOwn("change", event, { value: this.value });
			this.syncForm();
		}
		if (intent.focus !== undefined) {
			const option = this.root.querySelector<HTMLElement>(
				`[role="radio"][data-value="${CSS.escape(intent.focus)}"]`,
			);
			option?.focus();
		}
	}

	private warnIfUnnamed(): void {
		if (hiddenFromAssistiveTech(this)) return;
		if (!this.getAttribute("label") && !this.getAttribute("labelledby") && !this.getAttribute("aria-label")) {
			console.warn(
				"xtyle-segmented: no accessible name. Provide a `label`, `labelledby`, or `aria-label` so the group is announced.",
			);
		}
	}

	protected template(): string {
		return "";
	}

	protected override render(): void {
		this.assignSegmentSlots();
		this.adoptComponentSheet();
		this.fragment.ensureScaffold(segmentedHostCss);
		this.fragment.reshapeIfChanged(this.shapeSignature());
		this.fragment.update(this.bindings);
		this.warnIfUnnamed();
		this.syncForm();
		this.verifyFormName();
	}
}

define("xtyle-segmented", XtyleSegmented);
