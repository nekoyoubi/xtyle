import { registerFrames, type ThemeFrames } from "@xtyle/core/frames";
import { frameSkin, registerSkin, THEME_APPLY_EVENT } from "@xtyle/core/dom";
import { CUT_PANEL, CUT_PANEL_HOVER } from "./frame-art.ts";

const OWNER = "demo-frames";

/** The frames the demos wear by name, as a theme file would carry them. */
export const DEMO_FRAMES: ThemeFrames = {
	"demo-hud": { kind: "titled", chamfer: 10, glowSize: 5, tabStyle: "striped", line: "accent", notch: "accent-2", fillAlpha: 0.97 },
	"demo-plate": { kind: "plate", corners: "tl br", chamfer: 14, glowSize: 3, line: "accent-2" },
	"demo-brackets": { kind: "brackets", length: 16, glowSize: 3 },
	"demo-key": { kind: "plate", chamfer: 8, inset: 0, padding: 0, scanlines: 0, line: "line-strong", fill: "bg-2", fillAlpha: 1, states: { hover: { line: "accent", glowSize: 4 }, pressed: { line: "accent-active", fill: "bg-3" } } },
	"demo-heavy": { kind: "plate", chamfer: 12, inset: 0, lineWidth: 4, glowSize: 8, scanlines: 0, line: "accent", fill: "bg-1", fillAlpha: 1 },
	"demo-slice": { src: CUT_PANEL, slice: "16", inset: "10 22", fill: true, tint: "accent", states: { hover: "demo-slice-hover" } },
	"demo-slice-hover": { src: CUT_PANEL_HOVER, slice: "16", inset: "10 22", fill: true, tint: "accent-hover" },
};

function liveTokens(): Record<string, string> {
	const style = getComputedStyle(document.documentElement);
	return Object.fromEntries(["--accent", "--accent-hover"].map((name) => [name, style.getPropertyValue(name).trim()]));
}

let installed = false;

/**
 * Registers the demo frames so the components on the page can wear them, and the skin that draws the sliced ones,
 * baked again whenever a theme is applied so the tint follows it.
 */
export function installDemoFrames(): void {
	if (installed) return;
	installed = true;
	registerFrames(DEMO_FRAMES, { owner: OWNER });
	const skin = (): void => registerSkin(frameSkin(DEMO_FRAMES, { tokens: liveTokens() }), { owner: OWNER });
	skin();
	document.addEventListener(THEME_APPLY_EVENT, skin);
}
