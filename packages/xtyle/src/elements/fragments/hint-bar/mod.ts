import { escapeAttr, escapeHtml } from "../escape.js";
import { partList } from "../part-states.js";

interface OpsBuilder {
	replaceChildren(selector: string, html: string): void;
	setAttr(selector: string, attr: string, value: string): void;
	setText(selector: string, text: string): void;
}

interface HintCap {
	text?: string;
	device?: string;
	glyph?: string;
}

interface Hint {
	index: number;
	label: string;
	available: boolean;
	caps?: HintCap[];
}

interface HintBarBindings {
	hints?: Hint[];
	size?: string;
	tone?: string | null;
	justify?: string;
	interactive?: boolean;
	label?: string;
	unavailableLabel?: string;
}

declare const hooks: {
	fragment: { [k: string]: (id: string, handler: (bindings: HintBarBindings, ops: OpsBuilder) => void) => void };
};

function barClass(b: HintBarBindings): string {
	const size = b.size ?? "md";
	const justify = b.justify ?? "start";
	return [
		"xtyle-hint-bar",
		size !== "md" && `xtyle-hint-bar--${size}`,
		justify !== "start" && `xtyle-hint-bar--justify-${justify}`,
		b.interactive && "xtyle-hint-bar--interactive",
	]
		.filter(Boolean)
		.join(" ");
}

function hintClass(hint: Hint): string {
	return hint.available ? "xtyle-hint-bar__hint" : "xtyle-hint-bar__hint xtyle-hint-bar__hint--unavailable";
}

function hintPart(hint: Hint): string {
	return partList("hint", { disabled: !hint.available });
}

function capHtml(cap: HintCap, b: HintBarBindings): string {
	const size = ` size="${escapeAttr(b.size ?? "md")}"`;
	const tone = b.tone ? ` tone="${escapeAttr(b.tone)}"` : "";
	if (cap.glyph && cap.device) {
		return `<xtyle-kbd${size}${tone} device="${escapeAttr(cap.device)}" glyph="${escapeAttr(cap.glyph)}"></xtyle-kbd>`;
	}
	return `<xtyle-kbd${size}${tone}>${escapeHtml(cap.text ?? "")}</xtyle-kbd>`;
}

function hintBody(hint: Hint, b: HintBarBindings): string {
	const caps = hint.caps ?? [];
	const keys = caps.length
		? `<span class="xtyle-hint-bar__keys" part="keys">${caps.map((cap) => capHtml(cap, b)).join("")}</span>`
		: "";
	const state = `<span class="xtyle-hint-bar__state" part="state" data-hint-state="${hint.index}">${stateText(hint, b)}</span>`;
	return `${keys}<span class="xtyle-hint-bar__label" part="label">${escapeHtml(hint.label)}</span>${state}`;
}

function stateText(hint: Hint, b: HintBarBindings): string {
	return hint.available ? "" : `, ${escapeHtml(b.unavailableLabel ?? "unavailable")}`;
}

function hintHtml(hint: Hint, b: HintBarBindings): string {
	const index = ` data-hint-index="${hint.index}"`;
	if (b.interactive) {
		const disabled = ` aria-disabled="${hint.available ? "false" : "true"}"`;
		return `<button type="button" class="${hintClass(hint)}" part="${hintPart(hint)}"${index}${disabled}>${hintBody(hint, b)}</button>`;
	}
	return `<span class="${hintClass(hint)}" part="${hintPart(hint)}" role="listitem"${index}>${hintBody(hint, b)}</span>`;
}

function paintBar(b: HintBarBindings, ops: OpsBuilder): void {
	ops.setAttr(".xtyle-hint-bar", "class", barClass(b));
	ops.setAttr(".xtyle-hint-bar", "role", b.interactive ? "group" : "list");
	ops.setAttr("[data-hint-bar]", "aria-label", b.label ?? "Controls");
}

function paintAvailability(b: HintBarBindings, ops: OpsBuilder): void {
	for (const hint of b.hints ?? []) {
		const entry = `.xtyle-hint-bar__hint[data-hint-index="${hint.index}"]`;
		ops.setAttr(entry, "class", hintClass(hint));
		ops.setAttr(entry, "part", hintPart(hint));
		if (b.interactive) ops.setAttr(entry, "aria-disabled", hint.available ? "false" : "true");
		ops.setText(`.xtyle-hint-bar__state[data-hint-state="${hint.index}"]`, hint.available ? "" : `, ${b.unavailableLabel ?? "unavailable"}`);
	}
}

hooks.fragment.mount("hint-bar", (bindings, ops) => {
	paintBar(bindings, ops);
	ops.replaceChildren("[data-hint-bar]", (bindings.hints ?? []).map((hint) => hintHtml(hint, bindings)).join(""));
});

hooks.fragment.update("hint-bar", (bindings, ops) => {
	paintBar(bindings, ops);
	paintAvailability(bindings, ops);
});
