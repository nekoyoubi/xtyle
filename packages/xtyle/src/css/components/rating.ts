export const ratingCss = `
.xtyle-rating {
	--rating-track: var(--neutral-bg);
	--rating-fill: var(--accent);
	--rating-open: var(--success);
	--rating-locked: color-mix(in oklch, var(--line) 70%, transparent);
	--rating-gain: color-mix(in oklch, var(--rating-fill) 45%, transparent);
	--rating-loss: var(--danger);
	display: inline-flex;
	width: max-content;
	max-width: 100%;
	position: relative;
	font-size: var(--text-lg);
	line-height: 1;
	color: var(--rating-track);
}
.xtyle-rating__row {
	display: inline-flex;
	align-items: center;
	gap: var(--xtyle-rating-gap, 0.1em);
}
.xtyle-rating--wrap .xtyle-rating__row {
	flex-wrap: wrap;
	row-gap: var(--space-1);
}
.xtyle-rating--ring .xtyle-rating__row {
	display: inline-block;
	position: relative;
	width: calc(var(--xtyle-rating-ring-radius, 1.6em) * 2 + 1em);
	height: calc(var(--xtyle-rating-ring-radius, 1.6em) * 2 + 1em);
}
.xtyle-rating__unit {
	position: relative;
	display: inline-flex;
	flex: none;
	color: var(--rating-track);
}
.xtyle-rating__unit > svg {
	flex: none;
}
.xtyle-rating--ring .xtyle-rating__unit {
	position: absolute;
	inset-block-start: 50%;
	inset-inline-start: 50%;
	translate: -50% -50%;
	transform: rotate(calc(var(--xtyle-rating-i) * 360deg / var(--xtyle-rating-n))) translateY(calc(var(--xtyle-rating-ring-radius, 1.6em) * -1));
}
.xtyle-rating__unit--filled,
.xtyle-rating__unit-fill {
	color: var(--xtyle-rating-unit-fill, var(--rating-fill));
}
.xtyle-rating__unit--open {
	color: color-mix(in oklch, var(--rating-open) 30%, transparent);
}
.xtyle-rating__unit--open.xtyle-rating__unit--own {
	color: var(--rating-open);
}
.xtyle-rating__unit--locked {
	color: var(--rating-locked);
}
.xtyle-rating__unit--gain {
	color: var(--rating-gain);
}
.xtyle-rating__unit--loss {
	color: var(--rating-loss);
}
.xtyle-rating__unit-fill {
	position: absolute;
	inset: 0 auto 0 0;
	display: inline-flex;
	overflow: hidden;
}
.xtyle-rating__unit-fill > svg {
	flex: none;
}
.xtyle-rating__mark {
	position: absolute;
	inset: 0;
	display: grid;
	place-items: center;
	font-size: 0.8em;
	font-weight: var(--weight-bold);
	color: var(--rating-open);
}
.xtyle-rating__unit[data-preview="gain"] {
	color: var(--rating-gain);
}
.xtyle-rating__unit[data-preview="loss"] {
	color: var(--rating-loss);
}
.xtyle-rating__unit[data-preview] > .xtyle-rating__unit-fill {
	visibility: hidden;
}
.xtyle-rating--sm {
	font-size: var(--text-sm);
}
.xtyle-rating--lg {
	font-size: var(--text-2xl);
}
.xtyle-rating--interactive {
	cursor: var(--cursor-action, pointer);
	touch-action: none;
}
.xtyle-rating--interactive:focus-visible {
	outline: none;
	border-radius: var(--radius-sm);
	box-shadow: 0 0 0 var(--border-thick) var(--ring);
}
`.trim();
