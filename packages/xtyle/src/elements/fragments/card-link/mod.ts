import { escapeAttr } from "../escape.js";

interface OpsBuilder {
	replaceChildren(selector: string, html: string): void;
	setAttr(selector: string, attr: string, value: string): void;
}

interface CardLinkBindings {
	href?: string | null;
	target?: string | null;
	rel?: string | null;
	interactive?: boolean;
	overlay?: boolean;
	compact?: boolean;
	tone?: string | null;
	hasHeader?: boolean;
	hasFooter?: boolean;
	ariaLabel?: string | null;
}

declare const hooks: {
	fragment: { [k: string]: (id: string, handler: (bindings: CardLinkBindings, ops: OpsBuilder) => void) => void };
};

function cardLinkClass(b: CardLinkBindings): string {
	return [
		"xtyle-card",
		"xtyle-card-link",
		b.overlay && "xtyle-card--overlay",
		b.interactive && "xtyle-card--interactive",
		b.compact && "xtyle-card--compact",
		b.tone && `xtyle-card--${b.tone}`,
		b.tone && "xtyle-card--toned",
	]
		.filter(Boolean)
		.join(" ");
}

function cardLinkHtml(b: CardLinkBindings): string {
	const href = b.href ?? "#";
	const target = b.target ?? null;
	const rel = b.rel ?? null;
	const attrs = [`href="${escapeAttr(href)}"`, target ? `target="${escapeAttr(target)}"` : "", rel ? `rel="${escapeAttr(rel)}"` : ""]
		.filter(Boolean)
		.join(" ");
	// INFO: :empty never matches a slot (assigned nodes aren't its children), so the host toggles hidden
	// INFO: data-slot lets the auto-light Astro SSR render (no shadow root) capture the region
	const headerHidden = b.hasHeader ? "" : " hidden";
	const footerHidden = b.hasFooter ? "" : " hidden";
	const nameAttr = b.ariaLabel ? ` aria-label="${escapeAttr(b.ariaLabel)}"` : "";
	return `<a part="card" class="${cardLinkClass(b)}" ${attrs}${nameAttr}><div class="xtyle-card__header" part="header" data-slot="header"${headerHidden}><slot name="header"></slot></div><div class="xtyle-card__body" part="body" data-slot><slot></slot></div><div class="xtyle-card__footer" part="footer" data-slot="footer"${footerHidden}><slot name="footer"></slot></div></a>`;
}

hooks.fragment.mount("card-link", (bindings, ops) => {
	ops.replaceChildren("[data-card-link]", cardLinkHtml(bindings));
});

hooks.fragment.update("card-link", (bindings, ops) => {
	ops.setAttr(".xtyle-card", "class", cardLinkClass(bindings));
	ops.setAttr('[part="card"]', "href", bindings.href ?? "#");
});
