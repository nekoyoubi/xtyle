import { escapeAttr, escapeHtml } from "../escape.js";
import { escapeSelectorValue } from "../selector-escape.js";
import { linearNav } from "../../collection/nav-reducer.js";
import { partList } from "../part-states.js";

interface OpsBuilder {
	replaceChildren(selector: string, html: string): void;
	setAttr(selector: string, attr: string, value: string): void;
}

interface Segment {
	value: string;
	label: string;
	disabled?: boolean;
	badge?: string;
	slot?: string;
	title?: string;
	tone?: string;
}

interface SegmentedBindings {
	segments?: Segment[];
	value?: string | null;
	disabled?: boolean;
	focusable?: boolean;
	cursor?: boolean;
	size?: string;
	tone?: string;
	label?: string | null;
	labelledby?: string | null;
	ariaLabel?: string | null;
	elementId?: string;
	variant?: string;
	device?: string | null;
	prevGlyph?: string | null;
	nextGlyph?: string | null;
}

interface EventPayload {
	dataset?: Record<string, string>;
	key?: string;
	disabled?: boolean;
	ariaDisabled?: string;
}

interface NavContext {
	enabledKeys: string[];
	selected?: string;
}

interface SelectIntent {
	select?: string;
	focus?: string;
	preventDefault?: boolean;
}

declare const hooks: {
	fragment: { [k: string]: (id: string, handler: (bindings: SegmentedBindings, ops: OpsBuilder) => void) => void };
};
declare const xript: { exports: { register(name: string, fn: (...args: unknown[]) => unknown): void } };

function selectedValue(bindings: SegmentedBindings): string {
	const segments = bindings.segments ?? [];
	const requested = bindings.value ?? null;
	if (requested != null && segments.some((s) => s.value === requested && !s.disabled)) return requested;
	const firstEnabled = segments.find((s) => !s.disabled) ?? segments[0];
	return firstEnabled?.value ?? "";
}

function rootClass(bindings: SegmentedBindings): string {
	const size = bindings.size ?? "md";
	const tone = bindings.tone ?? "accent";
	return [
		"xtyle-segmented",
		`xtyle-segmented--${tone}`,
		size !== "md" && `xtyle-segmented--${size}`,
		bindings.disabled && "xtyle-segmented--disabled",
		bindings.variant === "cycle" && "xtyle-segmented--cycle",
	]
		.filter(Boolean)
		.join(" ");
}

function options(bindings: SegmentedBindings, selected: string): string {
	const segments = bindings.segments ?? [];
	const groupDisabled = bindings.disabled ?? false;
	return segments
		.map((seg) => {
			const segDisabled = groupDisabled || !!seg.disabled;
			const isOn = seg.value === selected;
			const tabindex = bindings.focusable === false || segDisabled ? "-1" : isOn ? "0" : "-1";
			const disabledAttr = segDisabled ? " disabled" : "";
			const cursorAttr = bindings.cursor && isOn ? ' data-cursor="true"' : "";
			const badge = seg.badge ? `<span class="xtyle-segmented__badge" part="badge">${escapeHtml(seg.badge)}</span>` : "";
			// INFO: a slotted segment's body is an icon (not text), so it needs an aria-label for its
			// accessible name and a title tooltip; a text segment needs neither unless a title is given
			const ariaLabel = seg.slot ? ` aria-label="${escapeAttr(seg.label)}"` : "";
			const tooltip = seg.title ?? (seg.slot ? seg.label : undefined);
			const titleAttr = tooltip ? ` title="${escapeAttr(tooltip)}"` : "";
			const named = `${ariaLabel}${titleAttr}`;
			const body = seg.slot ? `<slot name="${escapeAttr(seg.slot)}"></slot>` : escapeHtml(seg.label);
			const optionClass = seg.slot ? "xtyle-segmented__option xtyle-segmented__option--icon" : "xtyle-segmented__option";
			return (
				`<button class="${optionClass}" part="${partList("option", { checked: isOn, disabled: segDisabled })}" type="button" role="radio" ` +
				`aria-checked="${String(isOn)}" tabindex="${tabindex}" data-value="${escapeAttr(seg.value)}"${cursorAttr}${named}${disabledAttr}>${body}${badge}</button>`
			);
		})
		.join("");
}

function fieldInner(bindings: SegmentedBindings, selected: string): string {
	const labelText = bindings.label ?? null;
	const labelledby = bindings.labelledby ?? null;
	const ariaLabel = bindings.ariaLabel ?? null;
	const labelId = `${bindings.elementId ?? "xtyle-segmented"}-label`;
	const groupName = labelledby
		? ` aria-labelledby="${escapeAttr(labelledby)}"`
		: labelText
			? ` aria-labelledby="${escapeAttr(labelId)}"`
			: ariaLabel
				? ` aria-label="${escapeAttr(ariaLabel)}"`
				: "";
	const label = labelText
		? `<span class="xtyle-segmented__label" part="label" id="${escapeAttr(labelId)}">${escapeHtml(labelText)}</span>`
		: "";
	if (bindings.variant !== "cycle") {
		return `${label}<div class="${rootClass(bindings)}" part="segmented" role="radiogroup"${groupName}>${options(bindings, selected)}</div>`;
	}
	return (
		`${label}<div class="${rootClass(bindings)}" part="segmented">` +
		cycleStep(bindings, -1) +
		`<div class="xtyle-segmented__current" part="current" role="radiogroup"${groupName}>${options(bindings, selected)}</div>` +
		cycleStep(bindings, 1) +
		`<div class="xtyle-segmented__dots" part="dots" aria-hidden="true">${dots(bindings, selected)}</div>` +
		`</div>`
	);
}

function cycleStep(bindings: SegmentedBindings, direction: -1 | 1): string {
	const glyph = direction < 0 ? bindings.prevGlyph : bindings.nextGlyph;
	const device = bindings.device;
	const body =
		glyph && device && device !== "keyboard"
			? `<xtyle-kbd device="${escapeAttr(device)}" glyph="${escapeAttr(glyph)}" size="sm"></xtyle-kbd>`
			: direction < 0
				? "&#8249;"
				: "&#8250;";
	const disabled = bindings.disabled ? " disabled" : "";
	return `<button class="xtyle-segmented__step xtyle-segmented__step--${direction < 0 ? "prev" : "next"}" ${direction < 0 ? 'part="step-prev"' : 'part="step-next"'} type="button" tabindex="-1" data-step="${direction}" aria-label="${direction < 0 ? "Previous" : "Next"}"${disabled}>${body}</button>`;
}

function dots(bindings: SegmentedBindings, selected: string): string {
	return (bindings.segments ?? [])
		.map((seg) => {
			const tone = seg.tone ? ` style="--xtyle-segmented-dot:var(--${escapeAttr(seg.tone)})"` : "";
			const on = seg.value === selected ? ' data-on="true"' : "";
			return `<span class="xtyle-segmented__dot" part="${partList("dot", { checked: seg.value === selected, disabled: !!seg.disabled })}" data-value="${escapeAttr(seg.value)}"${on}${tone}></span>`;
		})
		.join("");
}

/** Build the whole structure once: the expensive `replaceChildren` rebuild. */
hooks.fragment.mount("segmented", (bindings, ops) => {
	const selected = selectedValue(bindings);
	ops.replaceChildren("[data-control]", fieldInner(bindings, selected));
});

/** A selection change: patch state on the existing nodes, never rebuild them. */
hooks.fragment.update("segmented", (bindings, ops) => {
	const selected = selectedValue(bindings);
	const groupDisabled = bindings.disabled ?? false;
	ops.setAttr('[part="segmented"]', "class", rootClass(bindings));
	for (const seg of bindings.segments ?? []) {
		const segDisabled = groupDisabled || !!seg.disabled;
		const isOn = seg.value === selected;
		const sel = `[role="radio"][data-value="${escapeSelectorValue(seg.value)}"]`;
		ops.setAttr(sel, "aria-checked", String(isOn));
		ops.setAttr(sel, "tabindex", bindings.focusable === false || segDisabled ? "-1" : isOn ? "0" : "-1");
		ops.setAttr(sel, "data-cursor", bindings.cursor && isOn ? "true" : "");
		ops.setAttr(`.xtyle-segmented__option[data-value="${escapeSelectorValue(seg.value)}"]`, "part", partList("option", { checked: isOn, disabled: segDisabled }));
		if (bindings.variant === "cycle") {
			const dot = `.xtyle-segmented__dot[data-value="${escapeSelectorValue(seg.value)}"]`;
			ops.setAttr(dot, "data-on", isOn ? "true" : "");
			ops.setAttr(dot, "part", partList("dot", { checked: isOn, disabled: !!seg.disabled }));
		}
	}
});

xript.exports.register("stepOption", (payload: unknown, context: unknown): SelectIntent => {
	const e = payload as EventPayload;
	if (e.disabled) return {};
	const ctx = context as NavContext;
	const keys = ctx.enabledKeys ?? [];
	if (!keys.length) return {};
	const at = Math.max(0, keys.indexOf(ctx.selected ?? ""));
	const step = Number(e.dataset?.step ?? "1") < 0 ? -1 : 1;
	const next = keys[(at + step + keys.length) % keys.length] as string;
	return { select: next, focus: next };
});

xript.exports.register("selectOption", (payload: unknown): SelectIntent => {
	const e = payload as EventPayload;
	if (e.disabled || e.ariaDisabled === "true") return {};
	const value = e.dataset?.value;
	return value ? { select: value, focus: value } : {};
});

xript.exports.register("navKeydown", (payload: unknown, context: unknown): SelectIntent => {
	const e = payload as EventPayload;
	if (e.disabled || e.ariaDisabled === "true") return {};
	const ctx = context as NavContext;
	const navItems = (ctx.enabledKeys ?? []).map((key) => ({ key }));
	// INFO: a radiogroup activates on move, so a focus step is always also a selection
	const move = linearNav(navItems, e.dataset?.value ?? "", e.key ?? "", { orientation: "both", wrap: true, homeEnd: true });
	return move.focus !== undefined ? { select: move.focus, focus: move.focus, preventDefault: true } : {};
});
