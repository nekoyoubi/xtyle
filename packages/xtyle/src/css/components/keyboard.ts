export const keyboardCss = `
.xtyle-keyboard {
	display: inline-flex;
	flex-direction: column;
	gap: var(--space-3);
	padding: var(--space-3);
	font-family: var(--font-sans);
	font-size: var(--text-body);
	color: var(--fg-0);
	background: var(--bg-1);
	border: var(--border-thin) solid var(--line-2);
	border-radius: var(--radius-md);
	box-sizing: border-box;
	max-inline-size: 100%;
}
.xtyle-keyboard--sm {
	gap: var(--space-2);
	padding: var(--space-2);
	font-size: var(--text-sm);
}
.xtyle-keyboard--lg {
	font-size: var(--text-lg);
}
.xtyle-keyboard__readout {
	min-block-size: 1.5em;
	min-inline-size: 0;
	padding: var(--space-2) var(--space-3);
	background: var(--bg-0);
	border: var(--border-thin) solid var(--line);
	border-radius: var(--radius-sm);
	font-family: var(--font-mono);
	font-size: 1.25em;
	line-height: 1.5;
	letter-spacing: 0.08em;
	color: var(--fg-0);
	white-space: pre;
	overflow: hidden;
	text-overflow: ellipsis;
}
.xtyle-keyboard__readout--empty {
	color: var(--fg-2);
	letter-spacing: normal;
}
.xtyle-keyboard__grid {
	display: flex;
	flex-direction: column;
	gap: var(--space-1);
}
.xtyle-keyboard__row {
	display: flex;
	justify-content: center;
	gap: var(--space-1);
}
.xtyle-keyboard__key {
	appearance: none;
	margin: 0;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	flex: 0 1 2.25em;
	min-inline-size: 1.75em;
	block-size: 2.25em;
	padding: 0 var(--space-2);
	border: var(--border-thin) solid var(--line-2);
	border-bottom-width: var(--border-thick);
	border-radius: var(--radius-sm);
	background-color: var(--bg-2);
	color: var(--fg-1);
	font: inherit;
	font-weight: var(--weight-medium);
	line-height: 1;
	white-space: nowrap;
	cursor: var(--cursor-action, pointer);
	transition:
		background-color var(--duration-fast) var(--ease-standard),
		color var(--duration-fast) var(--ease-standard);
}
.xtyle-keyboard__key:hover {
	background-image: linear-gradient(var(--state-hover), var(--state-hover));
	color: var(--fg-0);
}
.xtyle-keyboard__key:active {
	background-image: linear-gradient(var(--state-press), var(--state-press));
}
.xtyle-keyboard__key:focus-visible,
.xtyle-keyboard__key[data-cursor] {
	outline: var(--border-normal) solid transparent;
	box-shadow: 0 0 0 var(--border-thick) var(--ring);
	color: var(--fg-0);
}
.xtyle-keyboard__row--actions .xtyle-keyboard__key {
	flex: 1 1 0;
	font-size: 0.875em;
}
.xtyle-keyboard__row--actions .xtyle-keyboard__key--space {
	flex-grow: 2;
}
.xtyle-keyboard__key--done {
	background-color: var(--accent);
	border-color: var(--accent);
	color: var(--accent-fg);
}
.xtyle-keyboard__key--done:hover,
.xtyle-keyboard__key--done:focus-visible,
.xtyle-keyboard__key--done[data-cursor] {
	color: var(--accent-fg);
}
.xtyle-keyboard__key--shift[aria-pressed="true"] {
	background-color: var(--accent-bg);
	border-color: var(--accent);
	color: var(--accent-text);
}
.xtyle-keyboard__key[aria-disabled="true"],
.xtyle-keyboard__key:disabled {
	background-color: var(--state-disabled);
	background-image: none;
	border-color: var(--line);
	color: var(--fg-disabled);
	cursor: var(--cursor-disabled, not-allowed);
}
@media (forced-colors: active) {
	.xtyle-keyboard__key[aria-disabled="true"],
	.xtyle-keyboard__key:disabled { color: GrayText; }
	.xtyle-keyboard__key--shift[aria-pressed="true"] { border-color: Highlight; }
}
`.trim();
