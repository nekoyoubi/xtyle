import { escapeAttr, escapeHtml } from "../escape.js";
import { frameArtHtml, frameRectStyle, frameTitleStyle, wornPaddingStyle, type WornFrameArtBindings } from "../frame-art.js";

import { renderIcon } from "../../../icons";

interface OpsBuilder {
	replaceChildren(selector: string, html: string): void;
	setAttr(selector: string, attr: string, value: string): void;
	toggle(selector: string, condition: boolean): void;
}

interface PanelBindings {
	heading?: string | null;
	level?: number;
	variant?: string;
	open?: boolean;
	scrollable?: boolean;
	fill?: boolean;
	hasActions?: boolean;
	hasFooter?: boolean;
	titleId?: string;
	label?: string | null;
	markerIcon?: string;
	markerBody?: string | null;
	frame?: WornFrameArtBindings | null;
	framePadding?: string;
}

interface Intent {
	toggleOpen?: boolean;
}

declare const hooks: {
	fragment: { [k: string]: (id: string, handler: (bindings: PanelBindings, ops: OpsBuilder) => void) => void };
};
declare const xript: { exports: { register(name: string, fn: (...args: unknown[]) => unknown): void } };

// INFO: the inline glyph is the zero-JS fallback before `<xtyle-icon>` upgrades; once it does, the
// icon's shadow root has no `<slot>`, so this light child stops rendering
function marker(b: PanelBindings): string {
	const name = b.markerIcon ?? "chevron-right";
	return (
		`<xtyle-icon class="xtyle-panel__marker" part="marker" name="${escapeAttr(name)}" aria-hidden="true">` +
		renderIcon(name, { body: b.markerBody }) +
		"</xtyle-icon>"
	);
}

function level(b: PanelBindings): number {
	const raw = Number(b.level);
	return raw >= 1 && raw <= 6 ? Math.trunc(raw) : 2;
}

function isCollapsible(b: PanelBindings): boolean {
	return (b.variant ?? "default") === "collapsible";
}

// INFO: under the auto-light (Astro SSR) render there is no shadow root, so `data-slot="actions"` lets
// the host read `hasSlotted("actions")` for header presence/naming that a plain `<slot>` would not expose
function actionsSlot(style = ""): string {
	return `<span class="xtyle-slot xtyle-panel__actions" data-slot="actions" data-panel-actions${style ? ` data-placed="true" style="${escapeAttr(style)}"` : ""}><slot name="actions"></slot></span>`;
}

function hasHeader(b: PanelBindings): boolean {
	return (b.heading ?? "") !== "" || b.hasActions === true;
}

function panelClass(b: PanelBindings): string {
	const variant = b.variant ?? "default";
	return [
		"xtyle-panel",
		variant !== "default" && `xtyle-panel--${variant}`,
		b.scrollable && "xtyle-panel--scroll",
		b.fill && "xtyle-panel--fill",
		b.frame && !isCollapsible(b) && "xtyle-panel--framed",
		b.frame?.titled && !isCollapsible(b) && "xtyle-panel--frame-titled",
		b.frame && !isCollapsible(b) && b.framePadding === "none" && "xtyle-panel--frame-unpadded",
	]
		.filter(Boolean)
		.join(" ");
}

function body(b: PanelBindings): string {
	const bodyAttrs = b.scrollable
		? ` tabindex="0" role="region" aria-label="${escapeAttr(b.heading || b.label || "Scrollable content")}"`
		: "";
	const footer = b.hasFooter
		? `<div class="xtyle-panel__footer" part="footer" data-slot="footer"><slot name="footer"></slot></div>`
		: "";
	return `<div class="xtyle-panel__body" part="body"${bodyAttrs} data-slot><slot></slot></div>` + footer;
}

function inner(b: PanelBindings): string {
	const uid = b.titleId ?? "xtyle-panel";
	if (isCollapsible(b)) {
		const expanded = b.open ? "true" : "false";
		return (
			`<div class="xtyle-panel__header xtyle-panel__header--toggle" part="header">` +
			`<button class="xtyle-panel__toggle" part="toggle" type="button" aria-expanded="${expanded}" ` +
			`aria-controls="${escapeAttr(uid)}-region">${marker(b)}` +
			`<span class="xtyle-panel__title" part="title" id="${escapeAttr(uid)}">${escapeHtml(b.heading ?? "")}</span></button>` +
			`${actionsSlot()}</div>` +
			`<div class="xtyle-panel__collapse" part="collapse" id="${escapeAttr(uid)}-region" role="region" ` +
			`aria-labelledby="${escapeAttr(uid)}"${b.open ? "" : " hidden"}>${body(b)}</div>`
		);
	}
	const tag = `h${level(b)}`;
	const headingText = b.frame?.titled ? `<span class="xtyle-panel__title-text" data-panel-title-text>${escapeHtml(b.heading ?? "")}</span>` : escapeHtml(b.heading ?? "");
	const headingHtml = b.heading
		? `<${tag} class="xtyle-panel__title" part="title" id="${escapeAttr(uid)}"${frameTitle(b) ? ` style="${escapeAttr(frameTitle(b))}"` : ""}>${headingText}</${tag}>`
		: "";
	const header = hasHeader(b)
		? `<header class="xtyle-panel__header" part="header">${headingHtml}` +
			`<span class="xtyle-panel__spacer" part="spacer"></span>${actionsSlot(frameActions(b))}</header>`
		: "";
	const frame = b.frame ? `<span class="xtyle-panel__frame xtyle-frame__layer" part="frame" aria-hidden="true" data-panel-frame>${frameArtHtml(b.frame)}</span>` : "";
	return `${frame}${header}${body(b)}`;
}

function frameTitle(b: PanelBindings): string {
	return b.frame?.titled && b.frame.measured ? frameTitleStyle(b.frame.drawing?.title) : "";
}

function frameActions(b: PanelBindings): string {
	return b.frame?.titled && b.frame.measured ? frameRectStyle(b.frame.drawing?.headActions) : "";
}

function frameSurface(b: PanelBindings): string {
	return isCollapsible(b) ? "" : wornPaddingStyle(b.frame, b.framePadding);
}

function applyName(bindings: PanelBindings, ops: OpsBuilder): void {
	const uid = bindings.titleId ?? "xtyle-panel";
	const named = !isCollapsible(bindings) && !!bindings.heading;
	const labelled = !isCollapsible(bindings) && !bindings.heading && !!bindings.label;
	ops.setAttr("[data-root]", "aria-labelledby", named ? uid : "");
	ops.setAttr("[data-root]", "aria-label", labelled ? (bindings.label ?? "") : "");
}

hooks.fragment.mount("panel", (bindings, ops) => {
	ops.setAttr(".xtyle-panel", "class", panelClass(bindings));
	ops.setAttr(".xtyle-panel", "style", frameSurface(bindings));
	applyName(bindings, ops);
	ops.replaceChildren("[data-panel]", inner(bindings));
});

hooks.fragment.update("panel", (bindings, ops) => {
	ops.setAttr(".xtyle-panel", "class", panelClass(bindings));
	applyName(bindings, ops);
	if (bindings.frame && !isCollapsible(bindings)) {
		ops.setAttr(".xtyle-panel", "style", frameSurface(bindings));
		ops.replaceChildren(".xtyle-panel__frame", frameArtHtml(bindings.frame));
		ops.setAttr(".xtyle-panel__title", "style", frameTitle(bindings));
		ops.setAttr(".xtyle-panel__actions", "style", frameActions(bindings));
		ops.setAttr(".xtyle-panel__actions", "data-placed", frameActions(bindings) ? "true" : "");
	}
	if (isCollapsible(bindings)) {
		const open = bindings.open === true;
		ops.setAttr(".xtyle-panel__toggle", "aria-expanded", String(open));
		ops.toggle(".xtyle-panel__collapse", open);
	}
});

xript.exports.register("togglePanel", (): Intent => {
	return { toggleOpen: true };
});
