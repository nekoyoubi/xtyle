import type { FrameDrawing } from "../../../frames/types.js";
import { escapeAttr, escapeHtml } from "../escape.js";
import { frameArtHtml, framePaddingStyle, frameRectStyle, frameTitleStyle } from "../frame-art.js";

interface OpsBuilder {
	replaceChildren(selector: string, html: string): void;
	setAttr(selector: string, attr: string, value: string): void;
	setText(selector: string, text: string): void;
	addClass(selector: string, className: string): void;
	removeClass(selector: string, className: string): void;
}

interface FrameBindings {
	uid?: string;
	kind?: string;
	titled?: boolean;
	heading?: string | null;
	label?: string | null;
	measured?: boolean;
	width?: number;
	height?: number;
	drawing?: FrameDrawing | null;
	fallback?: string | null;
	hasActions?: boolean;
}

declare const hooks: {
	fragment: { [k: string]: (id: string, handler: (bindings: FrameBindings, ops: OpsBuilder) => void) => void };
};

function uid(b: FrameBindings): string {
	return escapeAttr(b.uid ?? "xtyle-frame");
}

function rootClass(b: FrameBindings): string {
	return ["xtyle-frame", b.measured ? "xtyle-frame--measured" : "xtyle-frame--unmeasured", b.titled && "xtyle-frame--titled", b.hasActions && "xtyle-frame--actions"]
		.filter(Boolean)
		.join(" ");
}

function stateClasses(b: FrameBindings, ops: OpsBuilder, root: string): void {
	const states: Array<[string, boolean]> = [
		["xtyle-frame--measured", b.measured === true],
		["xtyle-frame--unmeasured", b.measured !== true],
		["xtyle-frame--titled", b.titled === true],
		["xtyle-frame--actions", b.hasActions === true],
	];
	for (const [name, on] of states) {
		if (on) ops.addClass(root, name);
		else ops.removeClass(root, name);
	}
}

function titleStyle(b: FrameBindings): string {
	return b.measured && b.titled ? frameTitleStyle(b.drawing?.title) : "";
}

function actionsStyle(b: FrameBindings): string {
	return b.measured ? frameRectStyle(b.drawing?.footer) : "";
}

function title(b: FrameBindings): string {
	if (!b.heading) return "";
	const id = uid(b);
	return (
		`<span class="xtyle-frame__title" part="title" id="${id}-title" data-frame-title="${id}" style="${escapeAttr(titleStyle(b))}">` +
		`<span class="xtyle-frame__title-text" part="title-text" data-frame-title-text="${id}">${escapeHtml(b.heading)}</span></span>`
	);
}

function inner(b: FrameBindings): string {
	const id = uid(b);
	const lead = b.titled ? "" : title(b);
	return (
		`<span class="xtyle-frame__layer" part="layer" data-frame-art="${id}">${frameArtHtml(b)}</span>` +
		(b.titled ? title(b) : "") +
		`<div class="xtyle-frame__content" part="content" data-frame-content="${id}" style="${escapeAttr(framePaddingStyle(b.drawing))}">${lead}<div class="xtyle-frame__body" part="body" data-slot><slot></slot></div></div>` +
		`<div class="xtyle-frame__actions" part="actions" data-frame-actions="${id}" style="${escapeAttr(actionsStyle(b))}"${b.hasActions ? "" : " hidden"}>` +
		`<span class="xtyle-frame__actions-row" part="actions-row" data-frame-actions-row="${id}" data-slot="actions"><slot name="actions"></slot></span></div>`
	);
}

function name(b: FrameBindings, ops: OpsBuilder, root: string): void {
	ops.setAttr(root, "role", b.heading || b.label ? "group" : "");
	ops.setAttr(root, "aria-labelledby", b.heading ? `${b.uid ?? "xtyle-frame"}-title` : "");
	ops.setAttr(root, "aria-label", !b.heading && b.label ? b.label : "");
}

hooks.fragment.mount("frame", (bindings, ops) => {
	const root = `[data-frame="${uid(bindings)}"]`;
	ops.setAttr("[data-frame]", "data-frame", bindings.uid ?? "xtyle-frame");
	ops.setAttr(root, "class", rootClass(bindings));
	ops.setAttr(root, "data-kind", bindings.kind ?? "");
	name(bindings, ops, root);
	ops.replaceChildren(root, inner(bindings));
});

hooks.fragment.update("frame", (bindings, ops) => {
	const id = uid(bindings);
	const root = `[data-frame="${id}"]`;
	stateClasses(bindings, ops, root);
	ops.setAttr(root, "data-kind", bindings.kind ?? "");
	name(bindings, ops, root);
	ops.replaceChildren(`[data-frame-art="${id}"]`, frameArtHtml(bindings));
	ops.setAttr(`[data-frame-content="${id}"]`, "style", framePaddingStyle(bindings.drawing));
	ops.setAttr(`[data-frame-title="${id}"]`, "style", titleStyle(bindings));
	ops.setText(`[data-frame-title-text="${id}"]`, bindings.heading ?? "");
	ops.setAttr(`[data-frame-actions="${id}"]`, "style", actionsStyle(bindings));
	ops.setAttr(`[data-frame-actions="${id}"]`, "hidden", bindings.hasActions ? "" : "hidden");
});
