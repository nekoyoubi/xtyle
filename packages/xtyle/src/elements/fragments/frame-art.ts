import { frameSvg } from "../../frames/svg.js";
import type { FrameDrawing, FrameNinePatchLayer, FrameRect, FrameTitle } from "../../frames/types.js";
import { escapeAttr } from "./escape.js";

/** What a fill needs to paint a frame's art. */
export interface FrameArtBindings {
	measured?: boolean;
	width?: number;
	height?: number;
	drawing?: FrameDrawing | null;
	fallback?: string | null;
}

/** What a component wearing a procedural frame hands its fill. */
export interface WornFrameArtBindings extends FrameArtBindings {
	name?: string;
	kind?: string;
	titled?: boolean;
	states?: Partial<Record<"hover" | "pressed" | "focus" | "disabled", FrameArtBindings>>;
}

export function px(value: number): string {
	return `${Math.round(value * 100) / 100}px`;
}

function patch(layer: FrameNinePatchLayer): string {
	const attrs = [
		`src="${escapeAttr(layer.src)}"`,
		`slice="${escapeAttr(layer.slice)}"`,
		`width="${escapeAttr(layer.width)}"`,
		`outset="${escapeAttr(layer.outset)}"`,
		`repeat="${escapeAttr(layer.repeat)}"`,
		layer.fill ? "fill" : "",
		layer.tint ? `tint="${escapeAttr(layer.tint)}"` : "",
	]
		.filter(Boolean)
		.join(" ");
	return `<xtyle-nine-patch class="xtyle-frame__patch" aria-hidden="true" ${attrs}></xtyle-nine-patch>`;
}

/**
 * A frame's art: measured, the drawing's paths as one SVG and its sliced art as nine-patches, in layer order;
 * unmeasured, the kind's CSS fallback on a layer of its own, so the shape holds before anything has run.
 */
export function frameArtHtml(b: FrameArtBindings): string {
	const drawing = b.drawing;
	if (!b.measured || !drawing) {
		return b.fallback ? `<span class="xtyle-frame__fallback" aria-hidden="true" style="${escapeAttr(b.fallback)}"></span>` : "";
	}
	const patches = drawing.layers.filter((layer): layer is FrameNinePatchLayer => layer.type === "nine-patch").map(patch);
	return patches.join("") + frameSvg(drawing, b.width ?? 0, b.height ?? 0);
}

/** The padding a drawing holds content clear of, as a `padding` declaration. */
export function framePaddingStyle(drawing: FrameDrawing | null | undefined): string {
	const padding = drawing?.padding ?? [0, 0, 0, 0];
	return `padding: ${padding.map(px).join(" ")}`;
}

const INSET_SIDES = ["top", "right", "bottom", "left"] as const;

/** Insets as the `--_frame-top` / `-right` / `-bottom` / `-left` declarations a wearer's stylesheet reads its padding from. */
export function frameInsetStyle(insets: readonly number[]): string {
	return INSET_SIDES.map((side, at) => `--_frame-${side}: ${px(insets[at] ?? 0)}`).join("; ");
}

/** A surface's padding for the frame it wears, as {@link frameInsetStyle}; empty when `framePadding` is `none`. */
export function wornPaddingStyle(frame: FrameArtBindings | null | undefined, framePadding: string | undefined): string {
	return frame && framePadding !== "none" ? frameInsetStyle(frame.drawing?.padding ?? [0, 0, 0, 0]) : "";
}

/**
 * The inset that clears a worn frame in every state it draws, side by side: the drawing's padding, or how far its
 * line and glow reach in from the edge where that is further. Taken across the states so the content holds still
 * when one of them draws heavier.
 */
export function frameClearance(b: WornFrameArtBindings): [number, number, number, number] {
	const drawings = [b, ...Object.values(b.states ?? {})].map((art) => art?.drawing).filter((drawing): drawing is FrameDrawing => !!drawing);
	const clearance: [number, number, number, number] = [0, 0, 0, 0];
	for (const drawing of drawings) {
		const reach = Math.max(0, Math.ceil(drawing.bleed));
		for (let side = 0; side < 4; side++) clearance[side] = Math.max(clearance[side]!, drawing.padding[side] ?? 0, reach);
	}
	return clearance;
}

/** A rect as absolute-position declarations. */
export function frameRectStyle(rect: FrameRect | null | undefined): string {
	if (!rect) return "";
	return `left: ${px(rect.x)}; top: ${px(rect.y)}; width: ${px(rect.width)}; height: ${px(rect.height)}`;
}

/** Where a titled kind's title sits, its color, and how its text lines up. */
export function frameTitleStyle(title: FrameTitle | null | undefined): string {
	if (!title) return "";
	const justify = title.align === "start" ? "flex-start" : title.align === "end" ? "flex-end" : "center";
	return `${frameRectStyle(title)}; color: ${title.color}; justify-content: ${justify}; padding: 0 ${px(title.padding)}`;
}
