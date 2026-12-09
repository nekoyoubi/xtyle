import type { FrameDrawing, FramePathLayer } from "./types.js";

function attr(value: string): string {
	return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

function number(value: number): string {
	return String(Math.round(value * 100) / 100);
}

function pathStyle(layer: FramePathLayer): string {
	const parts = [`fill:${layer.fill ?? "none"}`];
	if (layer.stroke) {
		parts.push(`stroke:${layer.stroke}`, `stroke-width:${number(layer.width ?? 1)}`);
		if (layer.join) parts.push(`stroke-linejoin:${layer.join}`);
		if (layer.cap) parts.push(`stroke-linecap:${layer.cap}`);
		if (layer.dash?.length) parts.push(`stroke-dasharray:${layer.dash.map(number).join(" ")}`);
	}
	if (layer.opacity !== undefined && layer.opacity < 1) parts.push(`opacity:${number(Math.max(0, layer.opacity))}`);
	return parts.join(";");
}

/** Options for {@link frameSvg}. */
export interface FrameSvgOptions {
	/** Extra classes on the `<svg>`. */
	className?: string;
	/** The `part` the `<svg>` exposes, if any. */
	part?: string;
}

/**
 * A drawing's path layers as one `<svg>`, sized to the box plus its bleed and offset so the box's own origin is
 * the drawing's origin. Every paint is a style declaration, so a `var(--token)` paint follows the theme live.
 * Empty when the drawing has no path layers.
 */
export function frameSvg(drawing: FrameDrawing, width: number, height: number, options: FrameSvgOptions = {}): string {
	const paths = drawing.layers.filter((layer): layer is FramePathLayer => layer.type === "path" && layer.d !== "");
	if (paths.length === 0 || width <= 0 || height <= 0) return "";
	const bleed = Math.max(0, Math.ceil(drawing.bleed));
	const w = width + bleed * 2;
	const h = height + bleed * 2;
	const classes = ["xtyle-frame__art", options.className].filter(Boolean).join(" ");
	const body = paths.map((layer) => `<path d="${attr(layer.d)}" style="${attr(pathStyle(layer))}"></path>`).join("");
	return (
		`<svg class="${attr(classes)}"${options.part ? ` part="${attr(options.part)}"` : ""} aria-hidden="true" focusable="false" ` +
		`width="${number(w)}" height="${number(h)}" viewBox="${number(-bleed)} ${number(-bleed)} ${number(w)} ${number(h)}" ` +
		`style="left:${number(-bleed)}px;top:${number(-bleed)}px">${body}</svg>`
	);
}
