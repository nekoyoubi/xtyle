export const frameCss = `
.xtyle-frame {
	position: relative;
	display: flex;
	flex-direction: column;
	box-sizing: border-box;
	min-height: 100%;
	isolation: isolate;
	color: var(--fg-0);
	font-family: var(--font-sans);
}
.xtyle-frame__layer {
	position: absolute;
	inset: 0;
	z-index: 0;
	pointer-events: none;
}
.xtyle-frame__layer > svg {
	position: absolute;
	display: block;
	overflow: visible;
}
.xtyle-frame__patch,
.xtyle-frame__fallback {
	position: absolute;
	inset: 0;
}
.xtyle-frame__content {
	position: relative;
	z-index: 1;
	flex: 1 1 auto;
	box-sizing: border-box;
	min-width: 0;
}
.xtyle-frame__title {
	z-index: 2;
	display: flex;
	align-items: center;
	box-sizing: border-box;
	font-family: var(--font-display);
	font-size: var(--text-xs);
	font-weight: var(--weight-semibold);
	line-height: var(--leading-tight);
	letter-spacing: 0.08em;
	text-transform: uppercase;
	white-space: nowrap;
}
.xtyle-frame--titled .xtyle-frame__title {
	position: absolute;
}
.xtyle-frame--titled.xtyle-frame--unmeasured .xtyle-frame__title {
	left: 0;
	bottom: 0;
	min-height: var(--space-6);
	padding: 0 var(--space-2);
	background: var(--accent);
	color: var(--accent-fg);
}
.xtyle-frame:not(.xtyle-frame--titled) .xtyle-frame__title {
	margin-bottom: var(--space-2);
	color: var(--fg-1);
}
.xtyle-frame__title-text {
	display: inline-block;
}
.xtyle-frame__actions {
	position: absolute;
	right: var(--space-3);
	bottom: var(--space-3);
	z-index: 2;
	display: flex;
	align-items: center;
	justify-content: flex-end;
	box-sizing: border-box;
}
.xtyle-frame__actions[hidden] {
	display: none;
}
.xtyle-frame__slotted-actions {
	display: contents;
}
.xtyle-frame__actions-row {
	display: inline-flex;
	flex-wrap: nowrap;
	align-items: center;
	gap: var(--space-2);
}
`;
