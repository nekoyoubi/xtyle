import { FULL_TONES } from "../../vocab.js";

const cardToneVars = FULL_TONES.map((t) => `.xtyle-card--${t} { --card-bar: var(--${t}); }`).join("\n");

export const cardCss = `
[data-root][data-card] { display: contents; }
.xtyle-card {
	display: flex;
	flex-direction: column;
	flex: 1 1 auto;
	font-family: var(--font-sans);
	font-size: var(--text-body);
	line-height: var(--leading-normal);
	color: var(--fg-0);
	background: var(--bg-1);
	border: var(--border-thin) solid var(--line);
	border-radius: var(--radius-lg);
	box-shadow: var(--card-shadow, var(--elevation-1));
	--_card-pad: var(--space-5);
	padding: var(--_card-pad);
	gap: var(--space-4);
}
/* depthStrength: how far the surface lifts. The default (no class) is the eased md; sm is a
   whisper, lg keeps the heavier legacy elevation. An interactive card bumps one step on hover. */
.xtyle-card--depth-sm { --card-shadow: var(--elevation-0); --card-shadow-hover: var(--elevation-1); }
.xtyle-card--depth-md { --card-shadow: var(--elevation-1); --card-shadow-hover: var(--elevation-2); }
.xtyle-card--depth-lg { --card-shadow: var(--elevation-2); --card-shadow-hover: var(--elevation-3); }
.xtyle-card--overlay {
	background: var(--surface-glass, var(--surface-overlay));
	border-color: var(--surface-overlay-border);
}
.xtyle-card--compact {
	--_card-pad: var(--space-3);
	gap: var(--space-2);
}
.xtyle-card__header {
	font-size: var(--text-lg);
	font-weight: var(--weight-semibold);
	line-height: var(--leading-tight);
	color: var(--fg-0);
}
.xtyle-card__body {
	color: var(--fg-1);
}
.xtyle-card__footer {
	padding-top: var(--space-3);
	border-top: var(--border-thin) solid var(--line);
	color: var(--fg-2);
}
.xtyle-card__header[hidden],
.xtyle-card__footer[hidden] {
	display: none;
}
.xtyle-card--interactive {
	position: relative;
	isolation: isolate;
	cursor: var(--cursor-action, pointer);
	transition:
		box-shadow var(--duration-fast) var(--ease-standard),
		border-color var(--duration-fast) var(--ease-standard),
		transform var(--duration-fast) var(--ease-standard);
}
.xtyle-card--interactive::after {
	content: "";
	position: absolute;
	inset: 0;
	border-radius: inherit;
	background: transparent;
	transition: background-color var(--duration-fast) var(--ease-standard);
	z-index: -1;
}
.xtyle-card--toned { position: relative; }
.xtyle-card--toned::before {
	content: "";
	position: absolute;
	inset-block: 0;
	inset-inline-start: 0;
	width: var(--space-1);
	border-start-start-radius: var(--radius-lg);
	border-end-start-radius: var(--radius-lg);
	background: var(--card-bar);
}
${cardToneVars}
.xtyle-card--interactive:hover {
	box-shadow: var(--card-shadow-hover, var(--elevation-2));
	border-color: var(--line-2);
	transform: translateY(calc(-1 * var(--space-1)));
}
.xtyle-card--interactive:hover::after { background: var(--state-hover); }
.xtyle-card--interactive:active { transform: none; }
.xtyle-card--interactive:active::after { background: var(--state-press); }
.xtyle-card--interactive:not(.xtyle-card--action):focus-within,
.xtyle-card--action:focus-visible {
	outline: var(--border-normal) solid transparent;
	box-shadow: 0 0 0 var(--border-thick) var(--ring);
}
.xtyle-card--framed {
	position: relative;
	isolation: isolate;
	background: none;
	border-color: transparent;
	border-radius: 0;
	box-shadow: none;
	--_frame-top: 0px;
	--_frame-right: 0px;
	--_frame-bottom: 0px;
	--_frame-left: 0px;
	padding: var(--xtyle-card-frame-padding, var(--_frame-top) var(--_frame-right) var(--_frame-bottom) var(--_frame-left));
}
.xtyle-card--frame-unpadded {
	padding: var(--xtyle-card-frame-padding, var(--_card-pad));
}
.xtyle-card--framed > .xtyle-card__frame {
	z-index: -1;
}
.xtyle-card--framed > .xtyle-card__footer {
	border-top: none;
}
`.trim();
