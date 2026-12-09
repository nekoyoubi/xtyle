import { escapeAttr, escapeHtml } from "../escape.js";
import { frameArtHtml, frameTitleStyle, wornPaddingStyle, type WornFrameArtBindings } from "../frame-art.js";

interface OpsBuilder {
	replaceChildren(selector: string, html: string): void;
	setAttr(selector: string, attr: string, value: string): void;
	setText(selector: string, text: string): void;
}

interface DialogBindings {
	size?: string;
	heading?: string | null;
	label?: string | null;
	labelledby?: string | null;
	closeLabel?: string | null;
	noCloseButton?: boolean;
	hasHeader?: boolean;
	hasFooter?: boolean;
	elementId?: string;
	frame?: WornFrameArtBindings | null;
	framePadding?: string;
}

interface EventPayload {
	disabled?: boolean;
	ariaDisabled?: string;
}

interface Intent {
	requestClose?: boolean;
}

declare const hooks: {
	fragment: { [k: string]: (id: string, handler: (bindings: DialogBindings, ops: OpsBuilder) => void) => void };
};
declare const xript: { exports: { register(name: string, fn: (...args: unknown[]) => unknown): void } };

const CLOSE_ICON =
	'<svg viewBox="0 0 24 24" aria-hidden="true">' +
	'<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M6 6l12 12M18 6L6 18" /></svg>';

function dialogClass(b: DialogBindings): string {
	const size = b.size ?? "md";
	return [
		"xtyle-dialog",
		size !== "md" && `xtyle-dialog--${size}`,
		b.frame && "xtyle-dialog--framed",
		b.frame?.titled && "xtyle-dialog--frame-titled",
		b.frame && b.framePadding === "none" && "xtyle-dialog--frame-unpadded",
	]
		.filter(Boolean)
		.join(" ");
}

function titleId(b: DialogBindings): string {
	return `${b.elementId ?? "xtyle-dialog"}-title`;
}

function inner(b: DialogBindings): string {
	const heading = b.heading ?? null;
	const label = b.label ?? null;
	const labelledby = b.labelledby ?? null;
	const closeLabel = b.closeLabel ?? "Close";
	const showCloseButton = !b.noCloseButton;

	const labelAttr = labelledby
		? ` aria-labelledby="${escapeAttr(labelledby)}"`
		: heading
			? ` aria-labelledby="${titleId(b)}"`
			: label
				? ` aria-label="${escapeAttr(label)}"`
				: "";

	const closeButton = showCloseButton
		? `<button type="button" class="xtyle-dialog__close" part="close" aria-label="${escapeAttr(closeLabel)}">${CLOSE_ICON}</button>`
		: "";

	const titleText = b.frame?.titled ? `<span class="xtyle-dialog__title-text" data-dialog-title-text>${escapeHtml(heading ?? "")}</span>` : escapeHtml(heading ?? "");
	const titleStyle = frameTitle(b);
	const titleMarkup = heading ? `<h2 class="xtyle-dialog__title" id="${titleId(b)}"${titleStyle ? ` style="${escapeAttr(titleStyle)}"` : ""}>${titleText}</h2>` : "";
	const frame = b.frame ? `<span class="xtyle-dialog__frame xtyle-frame__layer" part="frame" aria-hidden="true">${frameArtHtml(b.frame)}</span>` : "";
	const surfaceStyle = frameSurface(b);

	const header =
		b.hasHeader !== false
			? `<header class="xtyle-dialog__header" part="header"><slot name="header">${titleMarkup}</slot>${closeButton}</header>`
			: "";

	const footer = b.hasFooter
		? `<footer class="xtyle-dialog__footer" part="footer" data-slot="footer"><slot name="footer"></slot></footer>`
		: "";

	return (
		`<dialog class="${dialogClass(b)}" part="dialog"${labelAttr}${surfaceStyle ? ` style="${escapeAttr(surfaceStyle)}"` : ""}>` +
		frame +
		header +
		`<div class="xtyle-dialog__body" part="body" data-slot><slot></slot></div>` +
		footer +
		`</dialog>`
	);
}

hooks.fragment.mount("dialog", (bindings, ops) => {
	ops.replaceChildren("[data-dialog]", inner(bindings));
});

function frameTitle(b: DialogBindings): string {
	return b.frame?.titled && b.frame.measured ? frameTitleStyle(b.frame.drawing?.title) : "";
}

function frameSurface(b: DialogBindings): string {
	return wornPaddingStyle(b.frame, b.framePadding);
}

hooks.fragment.update("dialog", (bindings, ops) => {
	ops.setAttr(".xtyle-dialog", "class", dialogClass(bindings));
	if (bindings.frame) {
		ops.setAttr(".xtyle-dialog", "style", frameSurface(bindings));
		ops.replaceChildren(".xtyle-dialog__frame", frameArtHtml(bindings.frame));
		ops.setAttr(".xtyle-dialog__title", "style", frameTitle(bindings));
	}
	if (bindings.heading) ops.setText(bindings.frame?.titled ? ".xtyle-dialog__title-text" : ".xtyle-dialog__title", bindings.heading);
	if (bindings.labelledby) ops.setAttr(".xtyle-dialog", "aria-labelledby", bindings.labelledby);
	else if (!bindings.heading && bindings.label) ops.setAttr(".xtyle-dialog", "aria-label", bindings.label);
	if (bindings.closeLabel) ops.setAttr(".xtyle-dialog__close", "aria-label", bindings.closeLabel);
});

xript.exports.register("requestClose", (payload: unknown): Intent => {
	const e = payload as EventPayload;
	if (e.disabled || e.ariaDisabled === "true") return {};
	return { requestClose: true };
});
