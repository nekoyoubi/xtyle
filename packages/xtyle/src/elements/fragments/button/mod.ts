import { escapeAttr } from "../escape.js";
import { partList } from "../part-states.js";
import { frameArtHtml, frameClearance, frameInsetStyle, type WornFrameArtBindings } from "../frame-art.js";

const FRAME_STATES = ["hover", "focus", "pressed", "disabled"] as const;

function frameLayers(b: ButtonBindings): string {
	if (!b.frame) return "";
	const layers = [`<span class="xtyle-button__frame xtyle-frame__layer" part="frame" aria-hidden="true" data-frame-state="base">${frameArtHtml(b.frame)}</span>`];
	for (const state of FRAME_STATES) {
		const own = b.frame.states?.[state];
		if (own) layers.push(`<span class="xtyle-button__frame xtyle-frame__layer" part="frame" aria-hidden="true" data-frame-state="${state}">${frameArtHtml(own)}</span>`);
	}
	return layers.join("");
}

interface OpsBuilder {
	replaceChildren(selector: string, html: string): void;
	setAttr(selector: string, attr: string, value: string): void;
}

interface ButtonBindings {
	variant?: string;
	tone?: string;
	size?: string;
	align?: string;
	type?: string;
	href?: string | null;
	disabled?: boolean;
	loading?: boolean;
	block?: boolean;
	wrap?: boolean;
	hold?: number;
	iconOnly?: boolean;
	pressed?: boolean | null;
	selected?: boolean | null;
	focusable?: boolean;
	cursor?: boolean;
	unavailable?: boolean;
	ariaLabel?: string | null;
	ariaLabelledby?: string | null;
	frame?: WornFrameArtBindings | null;
	framePadding?: string;
}

function frameStyle(b: ButtonBindings): string {
	return b.frame && b.framePadding !== "none" ? frameInsetStyle(frameClearance(b.frame)) : "";
}

function styleAttr(b: ButtonBindings): string {
	const style = frameStyle(b);
	return style ? ` style="${escapeAttr(style)}"` : "";
}

function buttonPart(b: ButtonBindings): string {
	const blocked = (b.disabled ?? false) || (b.loading ?? false);
	return partList("button", { pressed: b.pressed === true, selected: b.selected === true, disabled: blocked || b.unavailable === true });
}

declare const hooks: {
	fragment: { [k: string]: (id: string, handler: (bindings: ButtonBindings, ops: OpsBuilder) => void) => void };
};

function buttonClass(b: ButtonBindings): string {
	const variant = b.variant ?? "solid";
	const tone = b.tone ?? "accent";
	const size = b.size ?? "md";
	const align = b.align ?? "center";
	return [
		"xtyle-button",
		`xtyle-button--${variant}`,
		`xtyle-button--${tone}`,
		size !== "md" && `xtyle-button--${size}`,
		align !== "center" && `xtyle-button--align-${align}`,
		b.block && "xtyle-button--block",
		b.wrap && "xtyle-button--wrap",
		b.hold && "xtyle-button--hold",
		b.iconOnly && "xtyle-button--icon",
		b.loading && "xtyle-button--loading",
		b.frame && "xtyle-button--framed",
		...FRAME_STATES.map((state) => b.frame?.states?.[state] && `xtyle-button--frame-${state}`),
	]
		.filter(Boolean)
		.join(" ");
}

function inner(b: ButtonBindings): string {
	const spinner = b.loading ? '<span class="xtyle-button__spinner" part="spinner" aria-hidden="true"></span>' : "";
	const hold = b.hold
		? '<span class="xtyle-button__hold" part="hold" aria-hidden="true"></span><span class="xtyle-button__hold-count" part="hold-count" aria-hidden="true"></span>'
		: "";
	return (
		frameLayers(b) +
		hold +
		'<span class="xtyle-button__icon" part="icon-start" data-slot="icon-start"><slot name="icon-start"></slot></span>' +
		'<span class="xtyle-button__label" part="label" data-slot><slot></slot></span>' +
		'<span class="xtyle-button__icon" part="icon-end" data-slot="icon-end"><slot name="icon-end"></slot></span>' +
		spinner
	);
}

function buttonHtml(b: ButtonBindings): string {
	const blocked = (b.disabled ?? false) || (b.loading ?? false);
	const pressed = b.pressed ?? null;
	const ariaPressed = pressed === null ? "" : ` aria-pressed="${String(pressed)}"`;
	const selected = b.selected ?? null;
	const ariaCurrent = selected ? ' aria-current="true"' : "";
	const tabAttr = b.focusable === false ? ' tabindex="-1"' : "";
	const cursorAttr = b.cursor ? ' data-cursor="true"' : "";
	const name = b.ariaLabelledby
		? ` aria-labelledby="${escapeAttr(b.ariaLabelledby)}"`
		: b.ariaLabel
			? ` aria-label="${escapeAttr(b.ariaLabel)}"`
			: "";
	const body = inner(b);
	const part = buttonPart(b);
	if (b.href != null) {
		const hrefAttr = blocked ? "" : ` href="${escapeAttr(b.href)}"`;
		const ariaDisabled = blocked || b.unavailable ? ' aria-disabled="true"' : "";
		const ariaBusy = b.loading ? ' aria-busy="true"' : "";
		return `<a part="${part}" class="${buttonClass(b)}"${styleAttr(b)}${hrefAttr}${ariaDisabled}${ariaBusy}${ariaPressed}${ariaCurrent}${tabAttr}${cursorAttr}${name} role="button">${body}</a>`;
	}
	const disabledAttr = blocked ? " disabled" : "";
	const ariaDisabled = !blocked && b.unavailable ? ' aria-disabled="true"' : "";
	const ariaBusy = b.loading ? ' aria-busy="true"' : "";
	const type = b.type ?? "button";
	return `<button part="${part}" class="${buttonClass(b)}"${styleAttr(b)} type="${escapeAttr(type)}"${disabledAttr}${ariaDisabled}${ariaBusy}${ariaPressed}${ariaCurrent}${tabAttr}${cursorAttr}${name}>${body}</button>`;
}

hooks.fragment.mount("button", (bindings, ops) => {
	ops.replaceChildren("[data-button]", buttonHtml(bindings));
});

hooks.fragment.update("button", (bindings, ops) => {
	ops.setAttr(".xtyle-button", "class", buttonClass(bindings));
	ops.setAttr(".xtyle-button", "part", buttonPart(bindings));
	ops.setAttr(".xtyle-button", "style", frameStyle(bindings));
	ops.setAttr('button[part~="button"]', "type", bindings.type ?? "button");
	if (bindings.pressed != null) ops.setAttr('[part~="button"]', "aria-pressed", String(bindings.pressed));
	if (bindings.selected != null) ops.setAttr('[part~="button"]', "aria-current", bindings.selected ? "true" : "false");
	if (bindings.ariaLabelledby == null) ops.setAttr('[part~="button"]', "aria-label", bindings.ariaLabel ?? "");
	ops.setAttr('[part~="button"]', "tabindex", bindings.focusable === false ? "-1" : "");
	ops.setAttr('[part~="button"]', "data-cursor", bindings.cursor ? "true" : "");
	if (bindings.frame) {
		ops.replaceChildren('.xtyle-button__frame[data-frame-state="base"]', frameArtHtml(bindings.frame));
		for (const state of FRAME_STATES) {
			const own = bindings.frame.states?.[state];
			if (own) ops.replaceChildren(`.xtyle-button__frame[data-frame-state="${state}"]`, frameArtHtml(own));
		}
	}
	const blocked = (bindings.disabled ?? false) || (bindings.loading ?? false);
	if (!blocked) ops.setAttr('[part~="button"]', "aria-disabled", bindings.unavailable ? "true" : "");
});
