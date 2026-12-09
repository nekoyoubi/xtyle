export const panelCss = `
.xtyle-panel {
	display: flex;
	flex-direction: column;
	background: var(--bg-0);
	border: var(--xtyle-panel-border, var(--border-thin) solid var(--line));
	border-bottom: var(--xtyle-panel-border-bottom, var(--xtyle-panel-border, var(--border-thin) solid var(--line)));
	border-radius: var(--xtyle-panel-radius, var(--radius-lg));
	overflow: hidden;
}
.xtyle-panel__header {
	display: flex;
	align-items: center;
	gap: var(--space-2);
	padding: var(--space-3) var(--space-4);
	background: var(--xtyle-panel-header-bg, var(--bg-1));
	border-bottom: var(--border-thin) solid var(--line);
}
.xtyle-panel__title {
	font-family: var(--font-display);
	font-weight: var(--weight-semibold);
	font-size: var(--text-sm);
	color: var(--fg-1);
	margin: 0;
}
.xtyle-panel__spacer { flex: 1; }
.xtyle-panel__header--toggle { padding: 0 var(--space-4) 0 0; }
.xtyle-panel__header--toggle .xtyle-panel__toggle {
	box-sizing: border-box;
	flex: 1;
	background: transparent;
	border-bottom: none;
}
.xtyle-panel__body {
	padding: var(--space-4);
	display: flex;
	flex-direction: column;
	gap: var(--space-3);
}
.xtyle-panel__footer {
	display: flex;
	align-items: center;
	gap: var(--space-2);
	padding: var(--space-3) var(--space-4);
	background: var(--bg-1);
	border-top: var(--border-thin) solid var(--line);
	color: var(--fg-2);
	font-size: var(--text-sm);
}
.xtyle-panel--fill {
	flex: 1 1 auto;
	min-height: 0;
	height: 100%;
}
.xtyle-panel--fill .xtyle-panel__collapse {
	display: flex;
	flex-direction: column;
	flex: 1 1 auto;
	min-height: 0;
}
.xtyle-panel--fill .xtyle-panel__body {
	flex: 1 1 auto;
	min-height: 0;
	overflow: auto;
	scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track);
}
.xtyle-panel--scroll .xtyle-panel__body {
	overflow-y: auto;
	max-height: var(--space-8);
	scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track);
}
.xtyle-panel--scroll .xtyle-panel__body:focus-visible {
	outline: var(--border-normal) solid transparent;
	box-shadow: inset 0 0 0 var(--border-thick) var(--ring);
}
.xtyle-panel--collapsible > summary,
.xtyle-panel__toggle {
	display: flex;
	align-items: center;
	gap: var(--space-2);
	width: 100%;
	margin: 0;
	padding: var(--space-3) var(--space-4);
	background: var(--bg-1);
	border: none;
	border-bottom: var(--border-thin) solid var(--line);
	border-radius: 0;
	color: var(--fg-1);
	font-family: var(--font-display);
	font-weight: var(--weight-semibold);
	font-size: var(--text-sm);
	text-align: start;
	cursor: var(--cursor-action, pointer);
	list-style: none;
	position: relative;
	isolation: isolate;
	transition: background-color var(--duration-fast) var(--ease-standard);
}
.xtyle-panel--collapsible > summary::-webkit-details-marker { display: none; }
.xtyle-panel--collapsible > summary::after,
.xtyle-panel__toggle::after {
	content: "";
	position: absolute;
	inset: 0;
	background: transparent;
	transition: background-color var(--duration-fast) var(--ease-standard);
	z-index: -1;
}
.xtyle-panel--collapsible > summary:hover::after,
.xtyle-panel__toggle:hover::after { background: var(--state-hover); }
.xtyle-panel--collapsible > summary:active::after,
.xtyle-panel__toggle:active::after { background: var(--state-press); }
.xtyle-panel--collapsible > summary:focus-visible,
.xtyle-panel__toggle:focus-visible {
	outline: var(--border-normal) solid transparent;
	box-shadow: inset 0 0 0 var(--border-thick) var(--ring);
}
.xtyle-panel__marker {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	flex: none;
	width: 1em;
	height: 1em;
	color: var(--fg-2);
	transition: transform var(--duration-fast) var(--ease-emphasized);
}
.xtyle-panel--collapsible[open] > summary .xtyle-panel__marker,
.xtyle-panel__toggle[aria-expanded="true"] .xtyle-panel__marker {
	transform: rotate(90deg);
}
xtyle-dock xtyle-panel {
	--xtyle-panel-border: none;
	--xtyle-panel-border-bottom: var(--border-thin) solid var(--line);
	--xtyle-panel-radius: 0;
	--xtyle-panel-header-bg: transparent;
}
.xtyle-panel--framed {
	position: relative;
	isolation: isolate;
	background: none;
	border: none;
	border-radius: 0;
	overflow: visible;
	--_frame-top: 0px;
	--_frame-right: 0px;
	--_frame-bottom: 0px;
	--_frame-left: 0px;
	padding: var(--xtyle-panel-frame-padding, var(--_frame-top) var(--_frame-right) var(--_frame-bottom) var(--_frame-left));
}
.xtyle-panel--framed > .xtyle-panel__frame {
	z-index: -1;
}
.xtyle-panel--framed > .xtyle-panel__header,
.xtyle-panel--framed > .xtyle-panel__footer {
	background: none;
	border: none;
}
.xtyle-panel--framed:not(.xtyle-panel--frame-unpadded) > .xtyle-panel__header,
.xtyle-panel--framed:not(.xtyle-panel--frame-unpadded) > .xtyle-panel__footer,
.xtyle-panel--framed:not(.xtyle-panel--frame-unpadded) > .xtyle-panel__body {
	padding: 0;
}
.xtyle-panel--framed:not(.xtyle-panel--frame-unpadded) > .xtyle-panel__header {
	padding-bottom: var(--space-2);
}
.xtyle-panel--framed:not(.xtyle-panel--frame-unpadded) > .xtyle-panel__footer {
	padding-top: var(--space-2);
}
.xtyle-panel--frame-titled:not(.xtyle-panel--frame-unpadded) > .xtyle-panel__header {
	padding-bottom: 0;
}
.xtyle-panel--frame-titled .xtyle-panel__title {
	position: absolute;
	z-index: 1;
	display: flex;
	align-items: center;
	box-sizing: border-box;
	font-size: var(--text-sm);
	line-height: var(--leading-tight);
	white-space: nowrap;
}
.xtyle-panel--frame-titled .xtyle-panel__title-text {
	display: inline-block;
}
.xtyle-panel--frame-titled .xtyle-panel__actions {
	display: inline-flex;
	align-items: center;
	gap: var(--space-2);
}
.xtyle-panel--frame-titled .xtyle-panel__actions[data-placed] {
	position: absolute;
	z-index: 1;
}
`.trim();
