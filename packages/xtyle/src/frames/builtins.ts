import {
	bracketArms,
	chamferOutline,
	fillLayer,
	frameCorners,
	framedShape,
	glowLayers,
	hatchPath,
	lineLayer,
	polygonPath,
	polylinePath,
	titledGeometry,
	type FramedShapeStyle,
} from "./primitives.js";
import type { FrameBox, FrameDrawing, FrameInsets, FrameKindDefinition, FrameLayer, FrameParam, FrameParams, FrameRect } from "./types.js";

/** The line every procedural kind draws: its color, width, and glow. */
export const FRAME_LINE_PARAMS: readonly FrameParam[] = [
	{ name: "line", type: "color", default: "line-strong", description: "The line's color: a token or a CSS color." },
	{ name: "lineWidth", type: "number", default: 2, min: 0, description: "The line's width, in pixels." },
	{ name: "glowSize", type: "number", default: 0, min: 0, description: "How far the line's glow spreads, in pixels; 0 draws none." },
	{ name: "glowStrength", type: "number", default: 0.7, min: 0, max: 1, description: "How bright the glow is, from 0 to 1." },
];

/** The fill every procedural kind can draw: its color, opacity, and scanlines. */
export const FRAME_BODY_PARAMS: readonly FrameParam[] = [
	{ name: "fill", type: "color", default: "bg-2", description: "The fill's color: a token or a CSS color." },
	{ name: "fillAlpha", type: "number", default: 0.88, min: 0, max: 1, description: "How opaque the fill is." },
	{ name: "scanlines", type: "integer", default: 3, min: 0, description: "Pixels between the fill's scanlines; 0 draws none." },
	{ name: "shade", type: "color", default: "scrim", description: "The scanlines' color." },
	{ name: "shadeAlpha", type: "number", default: 0.18, min: 0, max: 1, description: "How strong the scanlines are." },
];

function num(params: FrameParams, name: string): number {
	const value = params[name];
	return typeof value === "number" ? value : 0;
}

function text(params: FrameParams, name: string): string {
	const value = params[name];
	return typeof value === "string" ? value : String(value ?? "");
}

function shapeStyle(params: FrameParams): FramedShapeStyle {
	return {
		line: text(params, "line"),
		lineWidth: num(params, "lineWidth"),
		fill: text(params, "fill"),
		fillAlpha: num(params, "fillAlpha"),
		scanlines: num(params, "scanlines"),
		shade: text(params, "shade"),
		shadeAlpha: num(params, "shadeAlpha"),
		inset: num(params, "inset"),
		glowSize: num(params, "glowSize"),
		glowStrength: num(params, "glowStrength"),
	};
}

function bleed(params: FrameParams): number {
	return num(params, "glowSize") + num(params, "lineWidth");
}

function px(value: number): string {
	return `${Math.round(value * 100) / 100}px`;
}

function darkened(paint: string, amount: number): string {
	return `color-mix(in srgb, ${paint} ${Math.round((1 - amount) * 1000) / 10}%, black)`;
}

function translucent(paint: string, alpha: number): string {
	if (alpha >= 1) return paint;
	return `color-mix(in srgb, ${paint} ${Math.round(alpha * 1000) / 10}%, transparent)`;
}

function clipPolygon(cut: number, corners: readonly string[]): string {
	const c = px(cut);
	const has = (corner: string): boolean => cut > 0 && corners.includes(corner);
	const points = [
		...(has("tl") ? [`0 ${c}`, `${c} 0`] : ["0 0"]),
		...(has("tr") ? [`calc(100% - ${c}) 0`, `100% ${c}`] : ["100% 0"]),
		...(has("br") ? [`100% calc(100% - ${c})`, `calc(100% - ${c}) 100%`] : ["100% 100%"]),
		...(has("bl") ? [`${c} 100%`, `0 calc(100% - ${c})`] : ["0 100%"]),
	];
	return `clip-path: polygon(${points.join(", ")});`;
}

function shapeFallback(params: FrameParams, corners: readonly string[]): string {
	const background = num(params, "fillAlpha") > 0 ? ` background: ${translucent(text(params, "fill"), num(params, "fillAlpha"))};` : "";
	const line = num(params, "lineWidth") > 0 ? ` box-shadow: inset 0 0 0 ${px(num(params, "lineWidth"))} ${text(params, "line")};` : "";
	return `${clipPolygon(num(params, "chamfer"), corners)}${background}${line}`;
}

const TITLED_PARAMS: readonly FrameParam[] = [
	{ name: "chamfer", type: "number", default: 10, min: 0, description: "How far each chamfered corner cuts in, in pixels." },
	{ name: "tabHeight", type: "number", default: 26, min: 1, description: "The tab's height, and the footer's; it grows to fit taller actions." },
	{ name: "gap", type: "number", default: 6, min: 0, description: "The space between the tab and the step, and between the step and the content." },
	{ name: "tabPadding", type: "number", default: 6, min: 0, description: "The space either side of the title inside the tab." },
	{ name: "nudge", type: "number", default: 8, description: "How far the tab reaches past its slot, so it nests against the step." },
	{ name: "inset", type: "number", default: 4, min: 0, description: "How far inside the line the inner outline runs; 0 draws none." },
	{ name: "padding", type: "number", default: 12, min: 0, description: "The padding round the content." },
	...FRAME_LINE_PARAMS,
	...FRAME_BODY_PARAMS,
	{ name: "tab", type: "color", default: "accent", description: "The tab's color." },
	{ name: "tabText", type: "color", default: "accent-fg", description: "The title's color." },
	{ name: "tabStyle", type: "enum", default: "solid", options: ["solid", "striped"], description: "`solid` fills the tab; `striped` draws the frame's fill under stripes in the tab color, outlined." },
	{ name: "notch", type: "color", default: "line", description: "The notch mark's color." },
];

function titledTitleWidth(box: FrameBox, params: FrameParams): number {
	return box.titleWidth > 0 ? box.titleWidth + num(params, "tabPadding") * 2 : 0;
}

function drawTitled(box: FrameBox, params: FrameParams): FrameDrawing {
	const { width: w, height: h } = box;
	const padding = num(params, "padding");
	const gap = num(params, "gap");
	const chamfer = num(params, "chamfer");
	const strip = Math.max(num(params, "tabHeight"), box.actionsHeight);
	const titleWidth = titledTitleWidth(box, params);
	const shape = titledGeometry({ width: w, height: h, chamfer, titleWidth, strip, gap, nudge: num(params, "nudge"), inset: num(params, "inset") });
	const layers: FrameLayer[] = framedShape(shape.outline, shapeStyle(params));
	if (shape.notch.length === 3) layers.push(lineLayer(polygonPath(shape.notch), text(params, "notch"), 1.5));
	if (shape.tab.length >= 3) {
		const striped = text(params, "tabStyle") === "striped";
		const tabPath = polygonPath(shape.tab);
		const tab = text(params, "tab");
		layers.push(striped ? fillLayer(tabPath, text(params, "fill"), num(params, "fillAlpha")) : fillLayer(tabPath, tab));
		const scanlines = num(params, "scanlines");
		const stripes = hatchPath(shape.tab, { every: striped && scanlines > 0 ? scanlines : 3, start: h - strip + 2, end: h - 1 });
		if (stripes) layers.push(striped ? lineLayer(stripes, tab, 1, 0.5) : lineLayer(stripes, darkened(tab, 0.2), 1, 0.6));
		if (striped) layers.push(lineLayer(tabPath, tab, Math.max(1, num(params, "lineWidth") / 2)));
	}
	const hasTitle = titleWidth > 0;
	const footer: FrameRect | null = hasTitle
		? (() => {
				const left = titleWidth + gap + strip + gap + gap;
				return { x: left, y: h - strip, width: Math.max(0, w - chamfer - left), height: strip };
			})()
		: box.actionsHeight > 0
			? { x: padding, y: h - strip - padding, width: Math.max(0, w - padding * 2), height: strip }
			: null;
	const bottom = hasTitle ? strip + gap + padding : padding + (box.actionsHeight > 0 ? strip + padding : 0);
	return {
		layers,
		padding: [padding, padding, bottom, padding],
		title: hasTitle
			? { x: 0, y: h - strip, width: titleWidth + num(params, "nudge"), height: strip, color: text(params, "tabText"), align: "center", padding: num(params, "tabPadding") }
			: null,
		footer,
		bleed: bleed(params),
	};
}

/** The titled frame: a panel whose title is a tab nested in a notch of its own frame, with a footer for actions beside it. */
export const titledKind: FrameKindDefinition = {
	name: "titled",
	description: "A chamfered panel whose title is a tab nested in a notch of the frame, its footer holding the actions beside it.",
	params: TITLED_PARAMS,
	titled: true,
	draw: drawTitled,
	fallback: (params) => shapeFallback(params, ["tl", "tr", "br"]),
	since: "0.14.0",
};

const PLATE_PARAMS: readonly FrameParam[] = [
	{ name: "chamfer", type: "number", default: 10, min: 0, description: "How far each cut corner reaches in, in pixels." },
	{ name: "corners", type: "text", default: "all", description: "The corners cut: `all`, or any of `tl tr br bl`." },
	{ name: "inset", type: "number", default: 4, min: 0, description: "How far inside the line the inner outline runs; 0 draws none." },
	{ name: "padding", type: "number", default: 12, min: 0, description: "The padding round the content." },
	{ name: "gap", type: "number", default: 8, min: 0, description: "The space between the content and the actions." },
	...FRAME_LINE_PARAMS,
	...FRAME_BODY_PARAMS,
];

function actionsFooter(box: FrameBox, padding: number): FrameRect | null {
	return box.actionsHeight > 0 ? { x: padding, y: box.height - padding - box.actionsHeight, width: Math.max(0, box.width - padding * 2), height: box.actionsHeight } : null;
}

function actionsPadding(box: FrameBox, padding: number, gap: number): FrameInsets {
	return [padding, padding, padding + (box.actionsHeight > 0 ? box.actionsHeight + gap : 0), padding];
}

/** The plate: a cut-corner panel with the titled frame's line, glow, fill and scanlines, and no tab. */
export const plateKind: FrameKindDefinition = {
	name: "plate",
	description: "A cut-corner panel: the titled frame's line, glow, fill and scanlines, with no tab.",
	params: PLATE_PARAMS,
	draw(box, params) {
		const outline = chamferOutline(box.width, box.height, num(params, "chamfer"), frameCorners(text(params, "corners")));
		const padding = num(params, "padding");
		return {
			layers: framedShape(outline, shapeStyle(params)),
			padding: actionsPadding(box, padding, num(params, "gap")),
			title: null,
			footer: actionsFooter(box, padding),
			bleed: bleed(params),
		};
	},
	fallback: (params) => shapeFallback(params, frameCorners(text(params, "corners"))),
	since: "0.14.0",
};

const BRACKETS_PARAMS: readonly FrameParam[] = [
	{ name: "length", type: "number", default: 14, min: 0, description: "How far each bracket's arms reach along the edges, in pixels." },
	{ name: "inset", type: "number", default: 0, min: 0, description: "How far in from the box the brackets sit." },
	{ name: "padding", type: "number", default: 12, min: 0, description: "The padding round the content." },
	{ name: "gap", type: "number", default: 8, min: 0, description: "The space between the content and the actions." },
	{ ...FRAME_LINE_PARAMS[0]!, default: "accent" },
	...FRAME_LINE_PARAMS.slice(1),
	...FRAME_BODY_PARAMS.map((param) => (param.name === "fillAlpha" ? { ...param, default: 0 } : param.name === "scanlines" ? { ...param, default: 0 } : param)),
];

/** Corner brackets: an L at each corner and nothing between, the HUD look for an overlay, a target, or a card. */
export const bracketsKind: FrameKindDefinition = {
	name: "brackets",
	description: "Corner brackets: an L at each corner and nothing between, over an optional fill.",
	params: BRACKETS_PARAMS,
	draw(box, params) {
		const style = shapeStyle(params);
		const body = chamferOutline(box.width, box.height, 0);
		const layers: FrameLayer[] = [];
		if (style.fillAlpha > 0) {
			layers.push(...framedShape(body, { ...style, lineWidth: 0, glowSize: 0, inset: 0 }));
		}
		const arms = bracketArms(box.width, box.height, num(params, "length"), num(params, "inset") + style.lineWidth / 2);
		const d = arms.map(polylinePath).join(" ");
		layers.push(...glowLayers(d, { paint: style.line, width: style.lineWidth, size: style.glowSize, strength: style.glowStrength }));
		if (style.lineWidth > 0) layers.push({ ...lineLayer(d, style.line, style.lineWidth), cap: "square" });
		const padding = num(params, "padding");
		return { layers, padding: actionsPadding(box, padding, num(params, "gap")), title: null, footer: actionsFooter(box, padding), bleed: bleed(params) };
	},
	fallback(params) {
		const paint = text(params, "line");
		const width = px(num(params, "lineWidth"));
		const length = px(num(params, "length"));
		const inset = px(num(params, "inset"));
		const corners = [
			[`left ${inset}`, `top ${inset}`],
			[`right ${inset}`, `top ${inset}`],
			[`right ${inset}`, `bottom ${inset}`],
			[`left ${inset}`, `bottom ${inset}`],
		];
		const arms = corners.flatMap(([x, y]) => [`linear-gradient(${paint}, ${paint}) ${x} ${y} / ${width} ${length} no-repeat`, `linear-gradient(${paint}, ${paint}) ${x} ${y} / ${length} ${width} no-repeat`]);
		const fill = num(params, "fillAlpha") > 0 ? `, linear-gradient(${translucent(text(params, "fill"), num(params, "fillAlpha"))}, ${translucent(text(params, "fill"), num(params, "fillAlpha"))})` : "";
		return `background: ${arms.join(", ")}${fill};`;
	},
	since: "0.14.0",
};

/** Reads CSS-style edges (`8`, `"8 20"`, `"4 6 8 10"`, `[4, 6, 8, 10]`) in pixels as top, right, bottom and left; null for anything else. */
export function frameInsets(value: unknown): FrameInsets | null {
	const parts =
		typeof value === "number"
			? [value]
			: Array.isArray(value)
				? value
				: typeof value === "string"
					? value.trim().split(/\s+/).filter(Boolean).map((part) => (/^-?[\d.]+(px)?$/.test(part) ? Number.parseFloat(part) : Number.NaN))
					: [];
	const numbers = parts.map(Number);
	if (numbers.length < 1 || numbers.length > 4 || numbers.some((each) => !Number.isFinite(each))) return null;
	const [top, right = top, bottom = top, left = right] = numbers as [number, number?, number?, number?];
	return [top, right, bottom, left];
}

/** A frame art source as a URL a stylesheet can load: raw SVG markup becomes a `data:` URI, anything else is kept. */
export function frameArtHref(src: string): string {
	const trimmed = src.trim();
	if (/^<svg[\s>]/i.test(trimmed) || /^<\?xml/i.test(trimmed)) return `data:image/svg+xml,${encodeURIComponent(trimmed)}`;
	return trimmed;
}

function edgesText(value: unknown, fallback: string): string {
	if (typeof value === "number") return String(value);
	if (Array.isArray(value)) return value.join(" ");
	return typeof value === "string" && value.trim() !== "" ? value.trim() : fallback;
}

const SLICE_PARAMS: readonly FrameParam[] = [
	{ name: "src", type: "text", default: "", description: "The art: raw SVG markup, a `data:` URI, or a URL." },
	{ name: "slice", type: "text", default: "33.333%", description: "Where the four cuts fall, in the art's own pixels or as percentages, CSS order." },
	{ name: "width", type: "text", default: "auto", description: "How thick the drawn edges are; `auto` draws them at the slice's own size." },
	{ name: "outset", type: "text", default: "0", description: "How far the art reaches past the box, for a glow or a drop drawn into it." },
	{ name: "inset", type: "text", default: "", description: "The padding that holds content clear of the art; left empty, the slice." },
	{ name: "repeat", type: "text", default: "stretch", description: "How the edges and center cover their run: `stretch`, `repeat`, `round`, or `space`, or two for across and down." },
	{ name: "fill", type: "boolean", default: false, description: "Draw the center patch too." },
	{ name: "tint", type: "color", default: "none", description: "A color the art is masked to, keeping its alpha; `none` draws it as it is." },
];

/** Nine-patch art: one picture cut into corners, edges and a center that stretch to any box. */
export const sliceKind: FrameKindDefinition = {
	name: "slice",
	description: "Nine-patch art: one picture cut into corners that keep their size, edges that run, and a center that fills.",
	params: SLICE_PARAMS,
	draw(box, params) {
		const src = text(params, "src");
		const tint = text(params, "tint");
		const slice = edgesText(params.slice, "33.333%");
		const [top, right, bottom, left] = frameInsets(params.inset) ?? frameInsets(slice) ?? [0, 0, 0, 0];
		const outset = frameInsets(params.outset) ?? [0, 0, 0, 0];
		const actions = box.actionsHeight;
		const footer = actions > 0 ? { x: left, y: box.height - bottom - actions, width: Math.max(0, box.width - left - right), height: actions } : null;
		const layers: FrameLayer[] = src
			? [
					{
						type: "nine-patch",
						src: frameArtHref(src),
						slice,
						width: edgesText(params.width, "auto"),
						outset: edgesText(params.outset, "0"),
						repeat: edgesText(params.repeat, "stretch"),
						fill: params.fill === true,
						tint: tint && tint !== "none" ? tint : null,
					},
				]
			: [];
		return { layers, padding: [top, right, bottom + (actions > 0 ? actions + 8 : 0), left], title: null, footer, bleed: Math.max(0, ...outset) };
	},
	since: "0.14.0",
};

/** The frame kinds xtyle registers before anything else, so a later registration of the same name replaces one. */
export const BUILT_IN_FRAME_KINDS: readonly FrameKindDefinition[] = [sliceKind, titledKind, plateKind, bracketsKind];
