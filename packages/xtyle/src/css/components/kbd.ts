import { FULL_TONES as TONES } from "../../vocab.js";

const kbdTones = TONES.map(
	(t) => `.xtyle-kbd--${t} {
	background-color: var(--${t}-bg);
	border-color: var(--${t});
	color: var(--${t}-text);
}`,
).join("\n");

export const kbdCss = `
[data-root][data-kbd] { display: contents; }
.xtyle-kbd {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	min-width: 1.6em;
	padding: 0.15em 0.45em;
	border: var(--border-thin) solid var(--line-2);
	border-bottom-width: var(--border-thick);
	border-radius: var(--radius-sm);
	background-color: var(--bg-2);
	color: var(--fg-1);
	font-family: var(--font-mono);
	font-size: var(--text-sm);
	font-weight: var(--weight-medium);
	line-height: var(--leading-tight);
	white-space: nowrap;
}
.xtyle-kbd--glyph {
	min-width: 0;
	padding: 0;
	border: none;
	background-color: transparent;
}
.xtyle-kbd__glyph {
	display: block;
	inline-size: 1.75em;
	block-size: 1.75em;
	overflow: visible;
}
.xtyle-kbd__glyph-text {
	font-family: var(--font-sans);
	font-weight: var(--weight-bold);
}
.xtyle-kbd__glyph-text--l { font-size: 11px; }
.xtyle-kbd__glyph-text--m { font-size: 8px; }
.xtyle-kbd__glyph-text--s { font-size: 6px; }
.xtyle-kbd--sm { font-size: var(--text-xs); }
.xtyle-kbd--lg { font-size: var(--text-lg); }
${kbdTones}
`.trim();
