export const dialogCss = `
.xtyle-dialog {
	--_dialog-size: 32rem;
	width: min(var(--_dialog-size), calc(100vw - var(--space-6)));
	max-width: calc(100vw - var(--space-6));
	max-height: calc(100vh - var(--space-6));
	padding: 0;
	margin: auto;
	font-family: var(--font-sans);
	font-size: var(--text-body);
	line-height: var(--leading-normal);
	color: var(--fg-0);
	background: var(--surface-overlay);
	border: var(--border-thin) solid var(--surface-overlay-border);
	border-radius: var(--radius-lg);
	box-shadow: var(--elevation-5);
	overflow: hidden;
}
.xtyle-dialog[open] {
	display: flex;
	flex-direction: column;
}
.xtyle-dialog::backdrop {
	background: var(--scrim);
}
.xtyle-dialog--sm {
	--_dialog-size: 24rem;
}
.xtyle-dialog--lg {
	--_dialog-size: 48rem;
}
.xtyle-dialog--xl {
	--_dialog-size: 64rem;
}
.xtyle-dialog--full {
	--_dialog-size: 100vw;
}
.xtyle-dialog__header {
	display: flex;
	align-items: flex-start;
	gap: var(--space-3);
	padding: var(--space-4) var(--space-5);
	border-bottom: var(--border-thin) solid var(--line);
}
.xtyle-dialog__header > *:not(.xtyle-dialog__close):not(slot),
.xtyle-dialog__header slot[name="header"]::slotted(*) {
	flex: 1;
	min-width: 0;
}
.xtyle-dialog__title {
	flex: 1;
	margin: 0;
	font-size: var(--text-lg);
	font-weight: var(--weight-semibold);
	line-height: var(--leading-tight);
	color: var(--fg-0);
}
.xtyle-dialog__body {
	flex: 1;
	padding: var(--space-5);
	overflow-y: auto;
	color: var(--fg-1);
}
.xtyle-dialog__footer {
	display: flex;
	align-items: center;
	justify-content: flex-end;
	gap: var(--space-2);
	padding: var(--space-4) var(--space-5);
	border-top: var(--border-thin) solid var(--line);
}
.xtyle-dialog__close {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 2em;
	height: 2em;
	min-width: 24px;
	min-height: 24px;
	flex: none;
	padding: 0;
	color: var(--fg-2);
	background: transparent;
	border: none;
	border-radius: var(--radius-sm);
	box-shadow: inset 0 0 0 var(--border-thin) var(--line);
	cursor: var(--cursor-action, pointer);
	position: relative;
	isolation: isolate;
	transition:
		color var(--duration-fast) var(--ease-standard),
		box-shadow var(--duration-fast) var(--ease-standard);
}
.xtyle-dialog__close::after {
	content: "";
	position: absolute;
	inset: 0;
	border-radius: inherit;
	background: transparent;
	transition: background-color var(--duration-fast) var(--ease-standard);
	z-index: -1;
}
.xtyle-dialog__close:hover {
	color: var(--fg-0);
	box-shadow: inset 0 0 0 var(--border-thin) var(--fg-3);
}
.xtyle-dialog__close:hover::after { background: var(--state-hover); }
.xtyle-dialog__close:active::after { background: var(--state-press); }
.xtyle-dialog__close:focus-visible {
	outline: var(--border-normal) solid transparent;
	box-shadow: 0 0 0 var(--border-thick) var(--ring);
}
.xtyle-dialog__close svg {
	width: 1em;
	height: 1em;
}
.xtyle-dialog--framed {
	isolation: isolate;
	background: none;
	border-color: transparent;
	border-radius: 0;
	box-shadow: none;
	overflow: visible;
	--_frame-top: 0px;
	--_frame-right: 0px;
	--_frame-bottom: 0px;
	--_frame-left: 0px;
	padding: var(--xtyle-dialog-frame-padding, var(--_frame-top) var(--_frame-right) var(--_frame-bottom) var(--_frame-left));
}
.xtyle-dialog--framed > .xtyle-dialog__frame {
	z-index: -1;
}
.xtyle-dialog--framed > .xtyle-dialog__header,
.xtyle-dialog--framed > .xtyle-dialog__footer {
	border: none;
}
.xtyle-dialog--framed:not(.xtyle-dialog--frame-unpadded) > .xtyle-dialog__header,
.xtyle-dialog--framed:not(.xtyle-dialog--frame-unpadded) > .xtyle-dialog__footer,
.xtyle-dialog--framed:not(.xtyle-dialog--frame-unpadded) > .xtyle-dialog__body {
	padding: 0;
}
.xtyle-dialog--framed:not(.xtyle-dialog--frame-unpadded) > .xtyle-dialog__header {
	padding-bottom: var(--space-2);
}
.xtyle-dialog--framed:not(.xtyle-dialog--frame-unpadded) > .xtyle-dialog__footer {
	padding-top: var(--space-2);
}
.xtyle-dialog--frame-titled .xtyle-dialog__title {
	position: absolute;
	z-index: 1;
	display: flex;
	align-items: center;
	box-sizing: border-box;
	font-size: var(--text-xs);
	line-height: var(--leading-tight);
	letter-spacing: 0.08em;
	text-transform: uppercase;
	white-space: nowrap;
}
.xtyle-dialog--frame-titled > .xtyle-dialog__header {
	justify-content: flex-end;
}
.xtyle-dialog--frame-titled .xtyle-dialog__title-text {
	display: inline-block;
}
`.trim();
