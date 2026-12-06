import { XtyleElement, define, type StyleMode } from "./base.js";
import { FragmentHost, type FragmentIntent } from "./fragment-host.js";
import { NAME_ATTRIBUTES } from "./accessible-name.js";
import { manifest, fragmentSources } from "./fragments/keyboard/source.generated.js";
import { gridNav, type GridItem } from "./collection/grid-nav.js";
import {
	keyboardCharacters,
	keyboardHostCss,
	keyboardLength,
	parseKeyboardActions,
	parseKeyboardRows,
	resolveKeyboard,
	type KeyboardAction,
	type KeyboardActionInput,
	type KeyboardKey,
	type ResolvedKeyboard,
} from "../markup/keyboard.js";
import type { Size } from "../vocab.js";
import { resolveIntegerIn, resolveVocab, SIZES } from "../vocab.js";

/** What `input` and `done` carry: the text as it now stands. */
export interface KeyboardValueDetail {
	value: string;
}

/** What `action` carries: the id of the consumer's own action key, and the text as it stands. */
export interface KeyboardActionDetail {
	id: string;
	value: string;
}

const MAX_CHARACTERS = 100000;

/**
 * An on-screen keyboard for a player with only a gamepad, a TV remote, or a kiosk's arrow pad: a grid of
 * character keys that the arrow keys walk on one roving tab stop, an action row (Shift, Space, Back, Done
 * by default), and a readout of the text so far. Accept (Enter, or a click) types the focused key. A
 * physical keyboard still types straight in, and Backspace or Escape is the back action: it erases one
 * character, then raises `cancel` once nothing is left.
 */
export class XtyleKeyboard extends XtyleElement {
	static override readonly delegatesFocus = true;
	protected override get styleMode(): StyleMode {
		return "auto";
	}

	static formAssociated = true;

	private internals: ElementInternals | null = null;

	protected override formInternals(): ElementInternals | null {
		return this.internals;
	}

	private fragment = new FragmentHost(this.root, manifest, fragmentSources, "keyboard", {
		nameTarget: "[data-keys]",
		context: (handler) => (handler === "navKeydown" ? this.navContext() : undefined),
		applyIntent: (intent, event) => this.applyIntent(intent, event),
	});

	private rowsProp: string[] | null = null;
	private actionsProp: KeyboardAction[] | null = null;
	private resolved: ResolvedKeyboard = { rows: [], length: 0, full: false, ready: true };
	private active: string | null = null;
	private wired = false;
	private swallowSpaceUp = false;

	static get observedAttributes(): string[] {
		return [
			"value",
			"rows",
			"actions",
			"shift",
			"max-length",
			"min-length",
			"placeholder",
			"wrap",
			"size",
			"label",
			"disabled",
			"focusable",
			"cursor",
			"name",
			...NAME_ATTRIBUTES,
		];
	}

	constructor() {
		super();
		if (typeof this.attachInternals === "function") this.internals = this.attachInternals();
	}

	/** The text entered so far. Reflected to the `value` attribute, and posted under `name` in a `<form>`. */
	get value(): string {
		return this.getAttribute("value") ?? "";
	}
	set value(next: string | null | undefined) {
		this.reflectString("value", next == null ? "" : String(next));
	}

	/** The character keys, one string per row, so a game can lay out its own alphabet or a locale's. Set the property with an array, or the attribute with a JSON array or space-separated rows. */
	get rows(): string[] {
		return this.rowsProp ?? parseKeyboardRows(this.getAttribute("rows"));
	}
	set rows(next: readonly string[] | string | null | undefined) {
		this.rowsProp = next == null ? null : parseKeyboardRows(next);
		if (this.root.firstChild) this.render();
	}

	/** The action row: built-in ids (`shift`, `space`, `back`, `clear`, `done`), characters for keys that type them, and `{ id, label?, text? }` keys of your own. */
	get actions(): KeyboardAction[] {
		return this.actionsProp ?? parseKeyboardActions(this.getAttribute("actions"));
	}
	set actions(next: readonly KeyboardActionInput[] | string | null | undefined) {
		this.actionsProp = next == null ? null : parseKeyboardActions(next);
		if (this.root.firstChild) this.render();
	}

	/** Turns every letter over and relabels the keys. Shift toggles it, and it stays on until toggled again. */
	get shift(): boolean {
		return this.hasAttribute("shift");
	}
	set shift(value: boolean) {
		this.reflectBoolean("shift", value);
	}

	/** The most characters the text may hold. Once reached, the typing keys stay focusable but type nothing. */
	get maxLength(): number | null {
		return resolveIntegerIn(this.getAttribute("max-length"), 1, MAX_CHARACTERS, "keyboard max-length", "a whole number of characters");
	}
	set maxLength(value: number | null | undefined) {
		this.reflectString("max-length", value == null ? null : String(value));
	}

	/** The fewest characters Done accepts. Below it, Done stays focusable and does nothing. */
	get minLength(): number {
		return resolveIntegerIn(this.getAttribute("min-length"), 0, MAX_CHARACTERS, "keyboard min-length", "a whole number of characters") ?? 0;
	}
	set minLength(value: number | null | undefined) {
		this.reflectString("min-length", value == null ? null : String(value));
	}

	/** What the readout shows while the text is empty. */
	get placeholder(): string {
		return this.getAttribute("placeholder") ?? "";
	}
	set placeholder(value: string | null | undefined) {
		this.reflectString("placeholder", value);
	}

	/** Stepping past an edge of the grid comes round to the other side of the same row or column, rather than stopping. */
	get wrap(): boolean {
		return this.hasAttribute("wrap");
	}
	set wrap(value: boolean) {
		this.reflectBoolean("wrap", value);
	}

	get size(): Size {
		return resolveVocab(this.getAttribute("size"), SIZES, "md", "keyboard size");
	}
	set size(value: Size | null | undefined) {
		this.reflectString("size", value);
	}

	/** The accessible name of the key grid. */
	get label(): string {
		return this.getAttribute("label") ?? "Keyboard";
	}
	set label(value: string | null | undefined) {
		this.reflectString("label", value);
	}

	get disabled(): boolean {
		return this.hasAttribute("disabled");
	}
	set disabled(value: boolean) {
		this.reflectBoolean("disabled", value);
	}

	/** Whether the app's own keyboard cursor rests on this keyboard: draws the focus ring on the cursor's key without moving focus, for a game driving it through `press()`. */
	get cursor(): boolean {
		return this.hasAttribute("cursor");
	}
	set cursor(value: boolean) {
		this.reflectBoolean("cursor", value);
	}

	attributeChangedCallback(): void {
		if (this.root.firstChild) this.render();
	}

	protected template(): string {
		return "";
	}

	private keys(): KeyboardKey[] {
		return this.resolved.rows.flat();
	}

	private resolveActive(): string | null {
		const keys = this.keys();
		if (this.active !== null && keys.some((k) => k.key === this.active)) return this.active;
		return keys[0]?.key ?? null;
	}

	private shapeSignature(): string {
		const layout = this.resolved.rows.map((row) => row.map((k) => `${k.key}:${k.kind}:${k.col}`).join(","));
		return `${this.disabled}|${layout.join("/")}`;
	}

	protected override render(): void {
		this.resolved = resolveKeyboard({
			rows: this.rows,
			actions: this.actions,
			value: this.value,
			shift: this.shift,
			maxLength: this.maxLength,
			minLength: this.minLength,
		});
		this.active = this.resolveActive();
		this.adoptComponentSheet();
		this.fragment.ensureScaffold(keyboardHostCss);
		this.fragment.reshapeIfChanged(this.shapeSignature());
		this.fragment.update({
			rows: this.resolved.rows,
			value: this.value,
			placeholder: this.placeholder,
			size: this.size,
			label: this.label,
			active: this.active,
			focusable: this.focusable,
			cursor: this.cursor,
			disabled: this.disabled,
		});
		this.wire();
		this.internals?.setFormValue(this.value);
		this.verifyFormName();
	}

	private wire(): void {
		if (this.wired) return;
		this.wired = true;
		this.addEventListener("keydown", (event) => this.onKeydown(event));
		this.addEventListener("keyup", (event) => this.onKeyup(event));
		this.addEventListener("focusin", (event) => this.onFocusin(event));
	}

	private navContext(): { rows: GridItem[][]; wrap: boolean } {
		const byRow = new Map<number, GridItem[]>();
		for (const el of Array.from(this.root.querySelectorAll<HTMLElement>("[data-key]"))) {
			const key = el.getAttribute("data-key");
			if (!key) continue;
			const row = Number(el.getAttribute("data-row") ?? 0);
			const col = Number(el.getAttribute("data-col"));
			const item: GridItem = { key, skip: (el as HTMLButtonElement).disabled === true || el.hidden };
			if (Number.isFinite(col)) item.col = col;
			const list = byRow.get(row) ?? [];
			list.push(item);
			byRow.set(row, list);
		}
		const rows = [...byRow.keys()].sort((a, b) => a - b).map((row) => byRow.get(row) ?? []);
		return { rows, wrap: this.wrap };
	}

	private keyElement(key: string): HTMLElement | null {
		return this.root.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`);
	}

	private applyIntent(intent: FragmentIntent, event: Event): void {
		if (intent.preventDefault) event.preventDefault();
		if (intent.focus !== undefined) this.moveTo(intent.focus);
		if (intent.activate !== undefined) this.activate(intent.activate);
	}

	private moveTo(key: string, focus: FocusOptions = {}): void {
		this.active = key;
		this.render();
		this.keyElement(key)?.focus(focus);
	}

	private activate(id: string): void {
		const key = this.keys().find((k) => k.key === id);
		if (!key || key.disabled || this.disabled) return;
		if (this.active !== id) {
			this.active = id;
			this.render();
		}
		switch (key.kind) {
			case "shift":
				this.shift = !this.shift;
				return;
			case "back":
				this.back();
				return;
			case "clear":
				if (this.value !== "") this.commit("");
				return;
			case "done":
				this.emitOwn("done", null, { value: this.value } satisfies KeyboardValueDetail);
				return;
			default:
				if (key.action !== undefined) {
					this.emitOwn("action", null, { id: key.action, value: this.value } satisfies KeyboardActionDetail);
					return;
				}
				this.type(key.text ?? "");
		}
	}

	private commit(next: string): void {
		this.value = next;
		this.emitOwn("input", null, { value: next } satisfies KeyboardValueDetail);
	}

	private type(text: string): void {
		const max = this.maxLength;
		const current = this.value;
		const room = max === null ? Infinity : Math.max(0, max - keyboardLength(current));
		const typed = Array.from(text).slice(0, room).join("");
		if (typed === "") return;
		this.commit(current + typed);
	}

	private back(): boolean {
		const current = this.value;
		if (current === "") {
			this.emitOwn("cancel");
			return false;
		}
		this.commit(Array.from(current).slice(0, -1).join(""));
		return true;
	}

	/**
	 * Drives the keyboard without DOM key events, for a game whose input layer turns a stick and a confirm
	 * button into actions. Takes the keys a physical keyboard would: the arrows, `Home` and `End` walk the
	 * grid, `Enter` or `" "` activates the key under the cursor, `Backspace` or `Escape` is the back action,
	 * and a single character the layout carries types it. A walk moves DOM focus along when focus is already
	 * inside the keyboard; otherwise it moves only the cursor, which `cursor` draws. Answers whether the
	 * press did anything.
	 */
	press(key: string): boolean {
		if (this.disabled || !this.root.firstChild) return false;
		if (key === "Backspace" || key === "Escape") {
			this.back();
			return true;
		}
		if (key === "Enter" || key === " " || key === "Spacebar") {
			const active = this.resolveActive();
			const target = active === null ? undefined : this.keys().find((k) => k.key === active);
			if (!target || target.disabled) return false;
			this.activate(target.key);
			return true;
		}
		const { rows, wrap } = this.navContext();
		const move = gridNav(rows, this.resolveActive(), key, { wrap, homeEnd: true });
		if (move.handled) {
			if (move.focus === undefined) return false;
			if (this.holdsFocus()) {
				this.moveTo(move.focus, { focusVisible: true } as FocusOptions);
			} else {
				this.active = move.focus;
				this.render();
			}
			return true;
		}
		return this.typeCharacter(key);
	}

	private holdsFocus(): boolean {
		if (this.shadowRoot?.activeElement) return true;
		const active = document.activeElement;
		return active !== null && this.contains(active);
	}

	private typeCharacter(key: string): boolean {
		if (keyboardLength(key) !== 1 || !keyboardCharacters(this.rows, this.actions).has(key)) return false;
		const before = this.value;
		this.type(key);
		return this.value !== before;
	}

	private onKeydown(event: KeyboardEvent): void {
		if (event.defaultPrevented || this.disabled || event.ctrlKey || event.metaKey || event.altKey) return;
		const { key } = event;
		if (key === "Backspace" || key === "Escape") {
			const erased = this.back();
			if (erased || key === "Backspace") event.preventDefault();
			return;
		}
		if (keyboardLength(key) !== 1 || !keyboardCharacters(this.rows, this.actions).has(key)) return;
		event.preventDefault();
		if (key === " ") this.swallowSpaceUp = true;
		this.type(key);
	}

	private onKeyup(event: KeyboardEvent): void {
		if (event.key !== " " || !this.swallowSpaceUp) return;
		this.swallowSpaceUp = false;
		event.preventDefault();
	}

	private onFocusin(event: FocusEvent): void {
		const origin = event.composedPath()[0];
		if (!(origin instanceof HTMLElement)) return;
		const key = origin.getAttribute("data-key");
		if (key && key !== this.active && this.keys().some((k) => k.key === key)) {
			this.active = key;
			this.render();
		}
	}
}

define("xtyle-keyboard", XtyleKeyboard);
