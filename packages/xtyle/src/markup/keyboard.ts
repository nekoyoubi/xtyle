import { KEYBOARD_ACTIONS } from "../vocab.js";

export type KeyboardActionId = (typeof KEYBOARD_ACTIONS)[number];

/** One key on a keyboard's action row. */
export interface KeyboardAction {
	/** A built-in id (`shift`, `space`, `back`, `clear`, `done`) for that key's behavior, or an id of your own, handed back in the `action` event. */
	id: string;
	/** The key's face. Defaults to the built-in's own word, else the `text` it types, else the `id`. */
	label?: string;
	/** Text the key types, for a key such as a dash. A key with an id of your own and no `text` raises `action` instead. */
	text?: string;
}

/** An action as a keyboard accepts it: a built-in id, a character for a key that types it, or a full {@link KeyboardAction}. */
export type KeyboardActionInput = string | KeyboardAction;

/** The rows a keyboard lays out when none are given: the alphabet in three rows, then the digits. */
export const KEYBOARD_DEFAULT_ROWS: readonly string[] = ["ABCDEFGHIJ", "KLMNOPQRST", "UVWXYZ", "1234567890"];

/** The action row a keyboard draws when none is given. */
export const KEYBOARD_DEFAULT_ACTIONS: readonly KeyboardActionId[] = ["shift", "space", "back", "done"];

/** What kind of key a resolved key is: a character from `rows`, a built-in action, or an action of the consumer's own. */
export type KeyboardKeyKind = "char" | KeyboardActionId | "custom";

/** One key after the keyboard has decided what it draws, which is what the fill renders. */
export interface KeyboardKey {
	/** The key's identity in the grid, stable across renders while the layout holds. */
	key: string;
	kind: KeyboardKeyKind;
	label: string;
	row: number;
	/** The center of the key's column, in widths of one character key, for moving between rows. */
	col: number;
	/** Can't be taken right now (the text is full, or too short for Done); stays focusable. */
	disabled: boolean;
	/** Shift, while it is on. */
	pressed?: boolean;
	/** What the key types when activated. */
	text?: string;
	/** An action of the consumer's own: the id the `action` event reports. */
	action?: string;
}

/** The inputs a keyboard is resolved from. */
export interface KeyboardState {
	rows: readonly string[];
	actions: readonly KeyboardAction[];
	value: string;
	shift: boolean;
	maxLength: number | null;
	minLength: number;
}

/** A keyboard after resolution: its keys row by row, the action row last, and where the text stands against its limits. */
export interface ResolvedKeyboard {
	rows: KeyboardKey[][];
	length: number;
	full: boolean;
	ready: boolean;
}

const BUILT_IN_LABELS: Record<KeyboardActionId, string> = {
	shift: "Shift",
	space: "Space",
	back: "Back",
	clear: "Clear",
	done: "Done",
};

const isBuiltIn = (id: string): id is KeyboardActionId => (KEYBOARD_ACTIONS as readonly string[]).includes(id);

/** How many characters a value holds, counting by code point, so an astral character counts once. */
export function keyboardLength(value: string): number {
	return Array.from(value).length;
}

/** A character with its case swapped, or the character itself when it has no single-character other case. */
export function turnOver(char: string): string {
	const upper = char.toUpperCase();
	const lower = char.toLowerCase();
	if (char === upper && lower !== upper && keyboardLength(lower) === 1) return lower;
	if (char === lower && upper !== lower && keyboardLength(upper) === 1) return upper;
	return char;
}

function parseJsonArray(raw: string, what: string): unknown[] | null {
	try {
		const parsed: unknown = JSON.parse(raw);
		return Array.isArray(parsed) ? parsed : null;
	} catch {
		console.warn(`xtyle-keyboard: \`${what}\` is not valid JSON; using the default.`);
		return null;
	}
}

/**
 * Reads `rows`: an array of strings, each one row of character keys, or the attribute form of one (a
 * JSON array, or rows separated by spaces). Anything that yields no rows falls back to
 * {@link KEYBOARD_DEFAULT_ROWS}.
 */
export function parseKeyboardRows(input: unknown): string[] {
	let list: unknown[] | null = null;
	if (Array.isArray(input)) list = input;
	else if (typeof input === "string") {
		const raw = input.trim();
		list = raw.startsWith("[") ? parseJsonArray(raw, "rows") : raw.split(/\s+/);
	}
	const rows = (list ?? []).filter((row): row is string => typeof row === "string" && row !== "");
	return rows.length > 0 ? rows : [...KEYBOARD_DEFAULT_ROWS];
}

function toAction(entry: unknown): KeyboardAction | null {
	if (typeof entry === "string") {
		if (entry === "") return null;
		return isBuiltIn(entry) ? { id: entry } : { id: entry, text: entry };
	}
	if (typeof entry === "object" && entry !== null && typeof (entry as KeyboardAction).id === "string") {
		const { id, label, text } = entry as KeyboardAction;
		const action: KeyboardAction = { id };
		if (typeof label === "string") action.label = label;
		if (typeof text === "string" && text !== "") action.text = text;
		return action;
	}
	return null;
}

/**
 * Reads `actions`: an array of built-in ids, characters, and `{ id, label?, text? }` objects, or the
 * attribute form of one (a JSON array, or a comma-separated list). An absent value gives
 * {@link KEYBOARD_DEFAULT_ACTIONS}; an empty one gives no action row.
 */
export function parseKeyboardActions(input: unknown): KeyboardAction[] {
	if (input === null || input === undefined) return KEYBOARD_DEFAULT_ACTIONS.map((id) => ({ id }));
	let list: unknown[] | null = null;
	if (Array.isArray(input)) list = input;
	else if (typeof input === "string") {
		const raw = input.trim();
		list = raw.startsWith("[") ? parseJsonArray(raw, "actions") : raw === "" ? [] : raw.split(",").map((each) => each.trim());
	}
	if (list === null) return KEYBOARD_DEFAULT_ACTIONS.map((id) => ({ id }));
	return list.map(toAction).filter((action): action is KeyboardAction => action !== null);
}

/** Every character the keyboard can type, in either case, which is what a physical keyboard may type into it. */
export function keyboardCharacters(rows: readonly string[], actions: readonly KeyboardAction[]): Set<string> {
	const chars = new Set<string>();
	for (const row of rows) {
		for (const char of Array.from(row)) {
			chars.add(char);
			chars.add(turnOver(char));
		}
	}
	for (const action of actions) {
		if (action.id === "space") chars.add(" ");
		else if (!isBuiltIn(action.id) && action.text && keyboardLength(action.text) === 1) chars.add(action.text);
	}
	return chars;
}

function actionKey(action: KeyboardAction, index: number, row: number, col: number, state: { full: boolean; ready: boolean; empty: boolean; shift: boolean }): KeyboardKey {
	const base = { key: `a${index}`, row, col };
	if (isBuiltIn(action.id)) {
		const label = action.label ?? BUILT_IN_LABELS[action.id];
		switch (action.id) {
			case "shift":
				return { ...base, kind: "shift", label, disabled: false, pressed: state.shift };
			case "space":
				return { ...base, kind: "space", label, disabled: state.full, text: " " };
			case "clear":
				return { ...base, kind: "clear", label, disabled: state.empty };
			case "done":
				return { ...base, kind: "done", label, disabled: !state.ready };
			default:
				return { ...base, kind: "back", label, disabled: false };
		}
	}
	if (action.text) return { ...base, kind: "custom", label: action.label ?? action.text, disabled: state.full, text: action.text };
	return { ...base, kind: "custom", label: action.label ?? action.id, disabled: false, action: action.id };
}

function actionWeight(action: KeyboardAction): number {
	return action.id === "space" ? 2 : 1;
}

/**
 * Lays the keyboard out: one row of character keys per entry in `rows`, centered under the widest, with
 * Shift applied to their faces, then the action row spread across the same width. Marks what can't be
 * taken right now: every typing key once the text reaches `maxLength`, Clear while it is empty, and Done
 * while it is shorter than `minLength`.
 */
export function resolveKeyboard(state: KeyboardState): ResolvedKeyboard {
	const length = keyboardLength(state.value);
	const full = state.maxLength !== null && length >= state.maxLength;
	const ready = length >= state.minLength;
	const charRows = state.rows.map((row) => Array.from(row));
	const width = Math.max(1, ...charRows.map((row) => row.length));
	const rows: KeyboardKey[][] = charRows.map((chars, row) => {
		const offset = (width - chars.length) / 2;
		return chars.map((char, index) => {
			const label = state.shift ? turnOver(char) : char;
			return { key: `r${row}c${index}`, kind: "char", label, row, col: offset + index + 0.5, disabled: full, text: label };
		});
	});
	if (state.actions.length > 0) {
		const total = state.actions.reduce((sum, action) => sum + actionWeight(action), 0);
		const row = rows.length;
		let start = 0;
		const flags = { full, ready, empty: length === 0, shift: state.shift };
		rows.push(
			state.actions.map((action, index) => {
				const weight = actionWeight(action);
				const col = ((start + weight / 2) * width) / total;
				start += weight;
				return actionKey(action, index, row, col, flags);
			}),
		);
	}
	return { rows, length, full, ready };
}

/** The host-layout rule for a keyboard: the one `:host` rule, shared by the element's scaffold and the SSR declarative shadow root. */
export const keyboardHostCss = ":host { display: inline-block; }";
