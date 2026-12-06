import { XtyleElement, define, type StyleMode } from "./base.js";
import { FragmentHost } from "./fragment-host.js";
import { NAME_ATTRIBUTES } from "./accessible-name.js";
import { manifest, fragmentSources } from "./fragments/hint-bar/source.generated.js";
import {
	hintBarHostCss,
	parseHints,
	resolveHints,
	type HintBarHint,
	type HintBarJustify,
	type HintBarTone,
	type ResolvedHint,
} from "../markup/hint-bar.js";
import type { Size } from "../vocab.js";
import { resolveOptionalTone, resolveVocab, HINT_BAR_JUSTIFIES, KBD_DEVICES, SIZES } from "../vocab.js";
import type { KbdDevice } from "./kbd.js";

/** What a `hint` event carries: the activated entry's `id` (or `null`), its index in `hints`, and its label. */
export interface HintBarHintDetail {
	id: string | null;
	index: number;
	label: string;
}

/**
 * The strip of input prompts along the bottom of a game screen: `[A] Make  [X] Make all  [B] Back`.
 * Each entry draws its keys or gamepad glyph as `<xtyle-kbd>` caps beside what it does, and an
 * unavailable entry stays in place, dimmed, so the bar never reflows as a selection moves. A legend by
 * default; with `interactive`, each entry is a button that raises `hint`.
 */
export class XtyleHintBar extends XtyleElement {
	protected override get styleMode(): StyleMode {
		return "auto";
	}

	private fragment = new FragmentHost(this.root, manifest, fragmentSources, "hint-bar", {
		nameTarget: "[data-hint-bar]",
		applyIntent: () => {},
	});

	private hintsProp: HintBarHint[] | null = null;
	private resolved: ResolvedHint[] = [];
	private wired = false;

	static get observedAttributes(): string[] {
		return ["hints", "device", "size", "tone", "justify", "interactive", "label", "unavailable-label", ...NAME_ATTRIBUTES];
	}

	/** The prompts, each `{ label, keys?, glyph?, device?, available?, id? }`. Set the property with a real array, or the attribute with JSON for a static page. */
	get hints(): HintBarHint[] {
		return this.hintsProp ?? (parseHints(this.getAttribute("hints")) as HintBarHint[]);
	}
	set hints(next: HintBarHint[] | null | undefined) {
		this.hintsProp = next ?? null;
		if (this.root.firstChild) this.render();
	}

	/** The device every hint's `glyph` is drawn for unless the hint names its own. `keyboard` (the default) draws each hint's `keys`. */
	get device(): KbdDevice {
		return resolveVocab(this.getAttribute("device"), KBD_DEVICES, "keyboard", "hint-bar device");
	}
	set device(value: KbdDevice | null | undefined) {
		this.reflectString("device", value);
	}

	get size(): Size {
		return resolveVocab(this.getAttribute("size"), SIZES, "md", "hint-bar size");
	}
	set size(value: Size | null | undefined) {
		this.reflectString("size", value);
	}

	get tone(): HintBarTone | null {
		return resolveOptionalTone<HintBarTone>(this.getAttribute("tone"));
	}
	set tone(value: HintBarTone | null | undefined) {
		this.reflectString("tone", value);
	}

	get justify(): HintBarJustify {
		return resolveVocab(this.getAttribute("justify"), HINT_BAR_JUSTIFIES, "start", "hint-bar justify");
	}
	set justify(value: HintBarJustify | null | undefined) {
		this.reflectString("justify", value);
	}

	/** Makes each entry a button that raises `hint` on a click or Enter/Space. Off, the bar is a legend the game's own input drives. */
	get interactive(): boolean {
		return this.hasAttribute("interactive");
	}
	set interactive(value: boolean) {
		this.reflectBoolean("interactive", value);
	}

	get label(): string {
		return this.getAttribute("label") ?? "Controls";
	}
	set label(value: string | null | undefined) {
		this.reflectString("label", value);
	}

	get unavailableLabel(): string {
		return this.getAttribute("unavailable-label") ?? "unavailable";
	}
	set unavailableLabel(value: string | null | undefined) {
		this.reflectString("unavailable-label", value);
	}

	attributeChangedCallback(): void {
		if (this.root.firstChild) this.render();
	}

	private shapeSignature(): string {
		return JSON.stringify({
			hints: this.resolved.map(({ index, id, label, caps }) => ({ index, id, label, caps })),
			size: this.size,
			tone: this.tone,
			interactive: this.interactive,
		});
	}

	protected template(): string {
		return "";
	}

	protected override render(): void {
		this.resolved = resolveHints(this.hints, this.device);
		this.adoptComponentSheet();
		this.fragment.ensureScaffold(hintBarHostCss);
		this.fragment.reshapeIfChanged(this.shapeSignature());
		this.fragment.update({
			hints: this.resolved,
			size: this.size,
			tone: this.tone,
			justify: this.justify,
			interactive: this.interactive,
			label: this.label,
			unavailableLabel: this.unavailableLabel,
		});
		this.wire();
	}

	private wire(): void {
		if (this.wired) return;
		this.wired = true;
		this.addEventListener("click", (event) => this.activate(event));
	}

	private activate(event: Event): void {
		if (!this.interactive) return;
		const entry = event
			.composedPath()
			.find((node): node is HTMLElement => node instanceof HTMLElement && node.hasAttribute("data-hint-index"));
		if (!entry) return;
		const index = Number(entry.getAttribute("data-hint-index"));
		const hint = this.resolved.find((each) => each.index === index);
		if (!hint?.available) return;
		const detail: HintBarHintDetail = { id: hint.id, index: hint.index, label: hint.label };
		this.emitOwn("hint", event, detail);
	}
}

define("xtyle-hint-bar", XtyleHintBar);
