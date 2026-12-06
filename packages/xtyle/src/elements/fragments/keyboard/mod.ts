import { escapeAttr, escapeHtml } from "../escape.js";
import { escapeSelectorValue } from "../selector-escape.js";
import { gridNav, type GridItem } from "../../collection/grid-nav.js";
import { partList } from "../part-states.js";

interface OpsBuilder {
	replaceChildren(selector: string, html: string): void;
	setAttr(selector: string, attr: string, value: string): void;
	setText(selector: string, text: string): void;
}

interface Key {
	key: string;
	kind: string;
	label: string;
	row: number;
	col: number;
	disabled: boolean;
	pressed?: boolean;
}

interface KeyboardBindings {
	rows?: Key[][];
	value?: string;
	placeholder?: string;
	size?: string;
	label?: string;
	active?: string | null;
	focusable?: boolean;
	cursor?: boolean;
	disabled?: boolean;
}

interface EventPayload {
	dataset?: Record<string, string>;
	key?: string;
	disabled?: boolean;
	ariaDisabled?: string;
}

interface NavContext {
	rows: GridItem[][];
	wrap: boolean;
}

interface KeyIntent {
	focus?: string;
	activate?: string;
	preventDefault?: boolean;
}

declare const hooks: {
	fragment: { [k: string]: (id: string, handler: (bindings: KeyboardBindings, ops: OpsBuilder) => void) => void };
};
declare const xript: { exports: { register(name: string, fn: (...args: unknown[]) => unknown): void } };

const ACTION_KINDS = ["shift", "space", "back", "clear", "done", "custom"];

function rootClass(b: KeyboardBindings): string {
	const size = b.size ?? "md";
	return ["xtyle-keyboard", size !== "md" && `xtyle-keyboard--${size}`, b.disabled && "xtyle-keyboard--disabled"].filter(Boolean).join(" ");
}

function keyClass(k: Key): string {
	if (k.kind === "char") return "xtyle-keyboard__key";
	return `xtyle-keyboard__key xtyle-keyboard__key--action xtyle-keyboard__key--${k.kind}`;
}

function keyPart(k: Key): string {
	const disabled = k.disabled;
	switch (k.kind) {
		case "shift":
			return partList("shift", { pressed: !!k.pressed, disabled });
		case "space":
			return partList("space", { disabled });
		case "back":
			return partList("back", { disabled });
		case "clear":
			return partList("clear", { disabled });
		case "done":
			return partList("done", { disabled });
		case "custom":
			return partList("action", { disabled });
		default:
			return partList("key", { disabled });
	}
}

function tabStop(k: Key, b: KeyboardBindings): string {
	return b.focusable !== false && !b.disabled && k.key === b.active ? "0" : "-1";
}

function underCursor(k: Key, b: KeyboardBindings): boolean {
	return !!b.cursor && !b.disabled && k.key === b.active;
}

function keyHtml(k: Key, b: KeyboardBindings): string {
	const pressed = k.kind === "shift" ? ` aria-pressed="${k.pressed ? "true" : "false"}"` : "";
	const disabled = b.disabled ? " disabled" : "";
	const cursor = underCursor(k, b) ? ' data-cursor="true"' : "";
	return (
		`<button type="button" class="${keyClass(k)}" part="${keyPart(k)}" data-key="${escapeAttr(k.key)}" data-row="${k.row}" data-col="${k.col}"` +
		` tabindex="${tabStop(k, b)}" aria-disabled="${k.disabled ? "true" : "false"}"${pressed}${disabled}${cursor}>${escapeHtml(k.label)}</button>`
	);
}

function rowHtml(row: Key[], b: KeyboardBindings): string {
	const actions = row.length > 0 && row.every((k) => ACTION_KINDS.includes(k.kind));
	const cls = actions ? "xtyle-keyboard__row xtyle-keyboard__row--actions" : "xtyle-keyboard__row";
	return `<div class="${cls}" part="row">${row.map((k) => keyHtml(k, b)).join("")}</div>`;
}

function paintReadout(b: KeyboardBindings, ops: OpsBuilder): void {
	const value = b.value ?? "";
	const empty = value === "";
	ops.setAttr("[data-readout]", "class", empty ? "xtyle-keyboard__readout xtyle-keyboard__readout--empty" : "xtyle-keyboard__readout");
	ops.setText("[data-readout]", empty ? (b.placeholder ?? "") : value);
}

function paintFrame(b: KeyboardBindings, ops: OpsBuilder): void {
	ops.setAttr(".xtyle-keyboard", "class", rootClass(b));
	ops.setAttr("[data-keys]", "aria-label", b.label ?? "Keyboard");
}

hooks.fragment.mount("keyboard", (bindings, ops) => {
	paintFrame(bindings, ops);
	paintReadout(bindings, ops);
	ops.replaceChildren("[data-keys]", (bindings.rows ?? []).map((row) => rowHtml(row, bindings)).join(""));
});

hooks.fragment.update("keyboard", (bindings, ops) => {
	paintFrame(bindings, ops);
	paintReadout(bindings, ops);
	for (const row of bindings.rows ?? []) {
		for (const k of row) {
			const sel = `.xtyle-keyboard__key[data-key="${escapeSelectorValue(k.key)}"]`;
			ops.setText(sel, k.label);
			ops.setAttr(sel, "part", keyPart(k));
			ops.setAttr(sel, "tabindex", tabStop(k, bindings));
			ops.setAttr(sel, "aria-disabled", k.disabled ? "true" : "false");
			ops.setAttr(sel, "data-cursor", underCursor(k, bindings) ? "true" : "");
			if (k.kind === "shift") ops.setAttr(sel, "aria-pressed", k.pressed ? "true" : "false");
		}
	}
});

xript.exports.register("pressKey", (payload: unknown): KeyIntent => {
	const e = payload as EventPayload;
	if (e.disabled || e.ariaDisabled === "true") return {};
	const key = e.dataset?.key;
	return key ? { activate: key } : {};
});

xript.exports.register("navKeydown", (payload: unknown, context: unknown): KeyIntent => {
	const e = payload as EventPayload;
	const ctx = context as NavContext | undefined;
	if (!ctx) return {};
	const move = gridNav(ctx.rows, e.dataset?.key ?? null, e.key ?? "", { wrap: ctx.wrap, homeEnd: true });
	if (move.activate) return {};
	return move.handled ? { focus: move.focus, preventDefault: true } : {};
});
