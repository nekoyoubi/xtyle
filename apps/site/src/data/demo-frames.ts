import { registerFrames, type ThemeFrames } from "@xtyle/core/frames";
import { frameSkin, registerSkin, THEME_APPLY_EVENT } from "@xtyle/core/dom";
import { STITCHED_PANEL, STITCHED_PANEL_HOVER } from "./frame-art.ts";

const OWNER = "demo-frames";

/** The frames the demos wear by name, as a theme file would carry them. */
export const DEMO_FRAMES: ThemeFrames = {
	"demo-legend": { kind: "shape", headingStyle: "legend" },
	"demo-notched": { kind: "shape", corners: "cut square cut square", size: 14, line: "accent-2" },
	"demo-marks": { kind: "shape", edge: "corners", corners: "square", length: 16, lineWidth: 2, line: "accent", fillAlpha: 0 },
	"demo-key": { kind: "shape", size: "radius-md", padding: 0, line: "line-strong", fill: "bg-2", states: { hover: { line: "accent" }, pressed: { line: "accent-active", fill: "bg-3" } } },
	"demo-heavy": { kind: "shape", corners: "cut", size: 10, padding: 0, lineWidth: 4, lineStyle: "double", line: "accent", fill: "bg-1" },
	"demo-slice": { src: STITCHED_PANEL, slice: "16", inset: "10 22", fill: true, tint: "accent", states: { hover: "demo-slice-hover" } },
	"demo-slice-hover": { src: STITCHED_PANEL_HOVER, slice: "16", inset: "10 22", fill: true, tint: "accent-hover" },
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
