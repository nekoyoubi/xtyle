import { FULL_TONES } from "../../vocab.js";

const dimmedHues = FULL_TONES.map((t) => `--${t}: var(--fg-disabled); --${t}-bg: var(--state-disabled); --${t}-text: var(--fg-disabled);`).join(" ");

export const hintBarCss = `
.xtyle-hint-bar {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: var(--space-2) var(--space-4);
	font-family: var(--font-sans);
	font-size: var(--text-sm);
	line-height: var(--leading-tight);
	color: var(--fg-1);
}
.xtyle-hint-bar--justify-center { justify-content: center; }
.xtyle-hint-bar--justify-end { justify-content: flex-end; }
.xtyle-hint-bar--justify-between { justify-content: space-between; }
.xtyle-hint-bar--sm {
	font-size: var(--text-xs);
	gap: var(--space-1) var(--space-3);
}
.xtyle-hint-bar--lg {
	font-size: var(--text-body);
	gap: var(--space-3) var(--space-5);
}
.xtyle-hint-bar__hint {
	display: inline-flex;
	align-items: center;
	gap: var(--space-2);
	padding: var(--space-1);
	border-radius: var(--radius-sm);
	white-space: nowrap;
}
button.xtyle-hint-bar__hint {
	margin: 0;
	border: 0;
	background: none;
	color: inherit;
	font: inherit;
	cursor: var(--cursor-action, pointer);
	transition: background-color var(--duration-fast) var(--ease-standard);
}
button.xtyle-hint-bar__hint:hover {
	background: var(--state-hover);
}
button.xtyle-hint-bar__hint:focus-visible {
	outline: var(--border-normal) solid transparent;
	box-shadow: 0 0 0 var(--border-thick) var(--ring);
}
.xtyle-hint-bar__keys {
	display: inline-flex;
	align-items: center;
	gap: var(--space-1);
}
.xtyle-hint-bar__label {
	font-weight: var(--weight-medium);
}
.xtyle-hint-bar__hint.xtyle-hint-bar__hint--unavailable {
	color: var(--fg-disabled);
	--fg-1: var(--fg-disabled);
	--bg-2: var(--state-disabled);
	--line-2: var(--line);
	${dimmedHues}
}
button.xtyle-hint-bar__hint--unavailable {
	cursor: var(--cursor-disabled, not-allowed);
}
button.xtyle-hint-bar__hint--unavailable:hover {
	background: none;
}
.xtyle-hint-bar__state {
	position: absolute;
	width: 1px;
	height: 1px;
	margin: -1px;
	padding: 0;
	overflow: hidden;
	clip: rect(0 0 0 0);
	clip-path: inset(50%);
	white-space: nowrap;
	border: 0;
}
@media (forced-colors: active) {
	.xtyle-hint-bar__hint.xtyle-hint-bar__hint--unavailable { color: GrayText; }
}
`.trim();
