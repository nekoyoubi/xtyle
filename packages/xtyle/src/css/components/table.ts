import { FULL_TONES } from "../../vocab.js";

const toneRules = FULL_TONES.map(
	(t) => `.xtyle-table__row[data-tone="${t}"] > .xtyle-table__cell,
.xtyle-table__row[data-tone="${t}"] > .xtyle-table__header-cell,
.xtyle-table__row > .xtyle-table__cell[data-tone="${t}"],
.xtyle-table__row > .xtyle-table__header-cell[data-tone="${t}"] {
	background-color: var(--${t}-bg);
	color: var(--${t}-text);
}`,
).join("\n");

export const tableCss = `
.xtyle-table-wrap {
	--xtyle-table-max-height: none;
	display: block;
	max-width: 100%;
	max-height: var(--xtyle-table-max-height);
	overflow: auto;
	border-radius: var(--radius-lg);
}
/* The wrap becomes a tabbable scroll region only when it overflows (see the element's scroll
   affordance); an outline sits outside the border box, so the scrolled table can't cover it. */
.xtyle-table-wrap:focus-visible {
	outline: var(--border-thick) solid var(--ring);
	outline-offset: 2px;
}
.xtyle-table {
	width: 100%;
	border-collapse: separate;
	border-spacing: 0;
	font-family: var(--font-sans);
	font-size: var(--text-body);
	line-height: var(--leading-normal);
	color: var(--fg-0);
	background: var(--bg-1);
}
.xtyle-table__caption {
	caption-side: top;
	text-align: start;
	padding: var(--space-2) var(--space-4);
	font-size: var(--text-sm);
	color: var(--fg-2);
}
.xtyle-table__cell,
.xtyle-table__header-cell {
	padding: var(--space-3) var(--space-4);
	text-align: start;
	vertical-align: middle;
	border-bottom: var(--border-thin) solid var(--line);
}
.xtyle-table__cell[data-align="center"],
.xtyle-table__header-cell[data-align="center"] {
	text-align: center;
}
.xtyle-table__cell[data-align="end"],
.xtyle-table__header-cell[data-align="end"] {
	text-align: end;
}
.xtyle-table__header-cell {
	font-weight: var(--weight-semibold);
	color: var(--fg-1);
	background: var(--bg-2);
	white-space: nowrap;
}
.xtyle-table__head .xtyle-table__row:last-child .xtyle-table__header-cell {
	border-bottom: var(--border-normal) solid var(--line-2);
}
.xtyle-table__row:last-child .xtyle-table__cell {
	border-bottom: 0;
}
.xtyle-table--compact .xtyle-table__cell,
.xtyle-table--compact .xtyle-table__header-cell {
	padding: var(--space-1) var(--space-3);
}
.xtyle-table--compact .xtyle-table__caption {
	padding: var(--space-1) var(--space-3);
}
.xtyle-table--bordered {
	border-top: var(--border-thin) solid var(--line);
	border-left: var(--border-thin) solid var(--line);
}
.xtyle-table--bordered .xtyle-table__cell,
.xtyle-table--bordered .xtyle-table__header-cell {
	border-right: var(--border-thin) solid var(--line);
	border-bottom: var(--border-thin) solid var(--line);
}
.xtyle-table--bordered .xtyle-table__head .xtyle-table__header-cell {
	border-bottom: var(--border-normal) solid var(--line-2);
}
.xtyle-table--striped .xtyle-table__body .xtyle-table__row:nth-child(odd) {
	background: var(--bg-1);
}
.xtyle-table--striped .xtyle-table__body .xtyle-table__row:nth-child(even) {
	background: var(--bg-2);
}
${toneRules}
.xtyle-table--hover .xtyle-table__body .xtyle-table__row:hover > * {
	background-image: linear-gradient(var(--state-hover), var(--state-hover));
}
.xtyle-table--sticky .xtyle-table__head .xtyle-table__header-cell {
	position: sticky;
	top: 0;
	z-index: 1;
}
.xtyle-table__header-cell--sortable {
	cursor: var(--cursor-action, pointer);
	user-select: none;
	position: relative;
	isolation: isolate;
	transition: background-color var(--duration-fast) var(--ease-standard);
}
.xtyle-table__header-cell--sortable::after {
	content: "";
	position: absolute;
	inset: 0;
	background: transparent;
	transition: background-color var(--duration-fast) var(--ease-standard);
	z-index: -1;
}
.xtyle-table__header-cell--sortable:hover::after {
	background: var(--state-hover);
}
.xtyle-table__header-cell--sortable:focus-visible {
	outline: var(--border-normal) solid transparent;
	box-shadow: inset 0 0 0 var(--border-thick) var(--ring);
}
.xtyle-table__header-content {
	display: inline-flex;
	align-items: center;
	gap: var(--space-2);
}
.xtyle-table__sort {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 1em;
	height: 1em;
	flex: none;
	color: var(--fg-3);
	transition:
		color var(--duration-fast) var(--ease-standard),
		transform var(--duration-fast) var(--ease-standard);
}
.xtyle-table__header-cell[aria-sort="ascending"] .xtyle-table__sort,
.xtyle-table__header-cell[aria-sort="descending"] .xtyle-table__sort {
	color: var(--accent-text);
}
.xtyle-table__header-cell[aria-sort="descending"] .xtyle-table__sort {
	transform: rotate(180deg);
}
.xtyle-table__footer-cell {
	padding: var(--space-3) var(--space-4);
	text-align: start;
	font-weight: var(--weight-medium);
	color: var(--fg-1);
	background: var(--bg-2);
	border-top: var(--border-normal) solid var(--line-2);
}
.xtyle-table--compact .xtyle-table__footer-cell {
	padding: var(--space-1) var(--space-3);
}

/* Row selection (selection != none): the chosen row carries an accent fill, the roving cursor a
   focus ring kept distinct from selection, and under --selection-cue: marker a redundant check in
   the first cell — the same non-color channel the rest of the family honors. */
.xtyle-table__body .xtyle-table__row[aria-selected="true"] > .xtyle-table__cell {
	background: var(--accent-bg);
	color: var(--fg-0);
}
.xtyle-table__body .xtyle-table__row[tabindex]:focus-visible {
	outline: var(--border-normal) solid var(--accent);
	outline-offset: calc(var(--border-normal) * -1);
}
@container style(--selection-cue: marker) {
	.xtyle-table__body .xtyle-table__row[aria-selected="true"] > .xtyle-table__cell:first-child {
		position: relative;
	}
	.xtyle-table__body .xtyle-table__row[aria-selected="true"] > .xtyle-table__cell:first-child::before {
		content: "✓";
		margin-inline-end: var(--space-2);
		font-size: 0.85em;
	}
}
@media (forced-colors: active) {
	.xtyle-table__body .xtyle-table__row[aria-selected="true"] > .xtyle-table__cell {
		forced-color-adjust: none;
		background: Highlight !important;
		color: HighlightText !important;
	}
}
`.trim();
