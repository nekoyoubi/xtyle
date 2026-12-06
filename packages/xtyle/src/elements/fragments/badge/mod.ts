import { escapeAttr, escapeHtml } from "../escape.js";

import { dotClass } from "../../../markup/dot";

interface OpsBuilder {
	replaceChildren(selector: string, html: string): void;
	setAttr(selector: string, attr: string, value: string): void;
}

interface BadgeBindings {
	variant?: string;
	tone?: string;
	size?: string;
	dot?: boolean;
	pulse?: string | null;
	count?: string | number | null;
	removable?: boolean;
	removeLabel?: string;
}

declare const xript: { exports: { register(name: string, fn: (...args: unknown[]) => unknown): void } };

declare const hooks: {
	fragment: { [k: string]: (id: string, handler: (bindings: BadgeBindings, ops: OpsBuilder) => void) => void };
};

const STATUS_WORD: { [k: string]: string } = {
	success: "Success",
	warn: "Warning",
	danger: "Danger",
	info: "Info",
};

const REMOVE_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" d="M6 6l12 12M18 6L6 18" /></svg>`;

function badgeClass(b: BadgeBindings): string {
	const variant = b.variant ?? "soft";
	const tone = b.tone ?? "neutral";
	const size = b.size ?? "md";
	const pulse = b.pulse === "fast" || b.pulse === "slow" ? b.pulse : null;
	return [
		"xtyle-badge",
		`xtyle-badge--${variant}`,
		`xtyle-badge--${tone}`,
		size !== "md" && `xtyle-badge--${size}`,
		pulse && b.dot && `xtyle-badge--pulse-${pulse}`,
	]
		.filter(Boolean)
		.join(" ");
}

function badgeHtml(b: BadgeBindings): string {
	const tone = b.tone ?? "neutral";
	const statusWord = STATUS_WORD[tone];
	const srTone = statusWord ? `<span class="xtyle-badge__sr-only" part="status-word">${statusWord}:</span>` : "";
	const dotPulse = b.pulse === "fast" || b.pulse === "slow" ? b.pulse : undefined;
	const dot = b.dot
		? `<span class="${escapeAttr(dotClass({ size: (b.size ?? "md") === "lg" ? "md" : "sm", pulse: dotPulse }))} xtyle-badge__dot" part="dot" aria-hidden="true"></span>`
		: "";
	const countValue = b.count === null || b.count === undefined ? null : String(b.count);
	const hasCount = countValue !== null && countValue !== "" && countValue !== "undefined";
	const count = hasCount ? `<span class="xtyle-badge__count" part="count">${escapeHtml(countValue)}</span>` : "";
	const removeLabel = b.removeLabel ?? "Remove";
	const remove = b.removable
		? `<button type="button" class="xtyle-badge__remove" part="remove" aria-label="${escapeAttr(removeLabel)}">${REMOVE_ICON}</button>`
		: "";
	// INFO: under the auto-light render there is no shadow root, so `data-slot` lets the host read the
	// label text (the composed remove-label) that a plain `<slot>` alone would not expose
	return `<span part="badge" class="${badgeClass(b)}">${srTone}${dot}<span class="xtyle-badge__label" part="label" data-slot><slot></slot></span>${count}${remove}</span>`;
}

hooks.fragment.mount("badge", (bindings, ops) => {
	ops.replaceChildren("[data-badge]", badgeHtml(bindings));
});

hooks.fragment.update("badge", (bindings, ops) => {
	ops.setAttr(".xtyle-badge", "class", badgeClass(bindings));
	// INFO: in light DOM, SSR hydration runs as an update (never a mount rebuild), so the element-composed
	// remove label must refresh here or it stays stale
	ops.setAttr(".xtyle-badge__remove", "aria-label", bindings.removeLabel ?? "Remove");
});

xript.exports.register("remove", (): { emit: { type: string } } => ({ emit: { type: "remove" } }));
