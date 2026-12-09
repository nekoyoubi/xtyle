import {
	boxVertices,
	breakOutline,
	cornerMarks,
	cornerOutline,
	fillLayer,
	frameCornerStyles,
	getFrameCorner,
	hatchPath,
	lineLayer,
	offsetVertices,
	polygonPath,
	polylinePath,
	type FrameCornerStyle,
	type FrameCornerStyles,
	type FrameGap,
	type FrameVertex,
} from "./primitives.js";
import type { FrameBox, FrameDrawing, FrameInsets, FrameKindDefinition, FrameLayer, FrameParam, FrameParams, FramePathLayer, FramePoint, FrameRect, FrameTitle } from "./types.js";

function num(params: FrameParams, name: string): number {
	const value = params[name];
	return typeof value === "number" ? value : 0;
}

function text(params: FrameParams, name: string): string {
	const value = params[name];
	return typeof value === "string" ? value : String(value ?? "");
}

function translucent(paint: string, alpha: number): string {
	if (alpha >= 1) return paint;
	return `color-mix(in srgb, ${paint} ${Math.round(alpha * 1000) / 10}%, transparent)`;
}

/** Where a shape frame sets its heading: leading the content, in the line, or in a tab raised from the edge. */
export const FRAME_HEADING_STYLES = ["inside", "legend", "tab"] as const;

const PATTERN_ANGLES: Record<string, readonly number[]> = {
	none: [],
	horizontal: [0],
	vertical: [90],
	diagonal: [45],
	grid: [0, 90],
	crosshatch: [45, -45],
};

/** The parameters a `shape` frame takes. Every length and color names a token by default, so an unconfigured frame wears the theme. */
export const SHAPE_PARAMS: readonly FrameParam[] = [
	{
		name: "corners",
		type: "text",
		default: "round",
		description: "How each corner is drawn: one to four corner styles (`square`, `round`, `cut`, `notch`, `scoop`, or one added with `registerFrameCorner`), top-left first, filled in as `border-radius` fills its corners.",
	},
	{ name: "size", type: "length", default: "radius-lg", fallback: 8, min: 0, description: "How far each corner reaches along its sides: pixels or a token." },
	{ name: "edge", type: "enum", default: "full", options: ["full", "corners", "none"], description: "`full` draws the line all the way round, `corners` only where it turns, and `none` draws no line." },
	{ name: "length", type: "length", default: 16, min: 0, description: "How far a `corners` edge reaches along each side from the corner." },
	{ name: "line", type: "color", default: "line", description: "The line's color: a token or a CSS color." },
	{ name: "lineWidth", type: "length", default: "border-thin", fallback: 1, min: 0, description: "The line's width: pixels or a token." },
	{ name: "lineStyle", type: "enum", default: "solid", options: ["solid", "dashed", "dotted", "double"], description: "How the line is drawn." },
	{ name: "fill", type: "color", default: "bg-0", description: "The fill's color: a token or a CSS color." },
	{ name: "fillAlpha", type: "number", default: 1, min: 0, max: 1, description: "How opaque the fill is." },
	{ name: "pattern", type: "enum", default: "none", options: Object.keys(PATTERN_ANGLES), description: "Lines hatched across the fill." },
	{ name: "patternSpacing", type: "length", default: 6, min: 2, description: "Pixels from one hatched line to the next." },
	{ name: "patternColor", type: "color", default: "line", description: "The hatched lines' color." },
	{ name: "patternAlpha", type: "number", default: 0.35, min: 0, max: 1, description: "How strong the hatched lines are." },
	{
		name: "headingStyle",
		type: "enum",
		default: "inside",
		options: FRAME_HEADING_STYLES,
		description: "`inside` leads the content with the heading, `legend` sets it in the line, breaking it, and `tab` raises a tab from the edge to hold it.",
	},
	{ name: "headingEdge", type: "enum", default: "top", options: ["top", "bottom"], description: "The edge a `legend` or `tab` heading sits on." },
	{ name: "headingAlign", type: "enum", default: "start", options: ["start", "center", "end"], description: "Where along its edge a `legend` or `tab` heading sits." },
	{ name: "headingPadding", type: "length", default: "space-2", fallback: 8, min: 0, description: "The space round a `legend` or `tab` heading." },
	{ name: "headingColor", type: "color", default: "fg-1", description: "The color of a `legend` or `tab` heading." },
	{ name: "padding", type: "length", default: "space-4", fallback: 16, min: 0, description: "The padding round the content, inside the line." },
	{ name: "gap", type: "length", default: "space-3", fallback: 12, min: 0, description: "The space between the content and the actions." },
];

function tabVertices(width: number, height: number, tab: FrameRect, corners: FrameCornerStyles, size: number): FrameVertex[] {
	const vertex = (x: number, y: number, corner: FrameCornerStyle): FrameVertex => ({ at: [x, y], corner, size });
	const left = tab.x;
	const right = tab.x + tab.width;
	const top = tab.height;
	const vertices: FrameVertex[] =
		left <= 0.5 ? [vertex(0, 0, corners[0])] : [vertex(0, top, corners[0]), vertex(left, top, "square"), vertex(left, 0, corners[0])];
	vertices.push(...(right >= width - 0.5 ? [vertex(width, 0, corners[1])] : [vertex(right, 0, corners[1]), vertex(right, top, "square"), vertex(width, top, corners[1])]));
	vertices.push(vertex(width, height, corners[2]), vertex(0, height, corners[3]));
	return vertices;
}

function alongEdge(align: string, room: number, span: number, inset: number): number {
	if (align === "center") return (room - span) / 2;
	return align === "end" ? room - inset - span : inset;
}

interface ShapePlan {
	vertices: FrameVertex[];
	title: FrameRect | null;
	headActions: FrameRect | null;
	gaps: FrameGap[];
	head: number;
}

function actionsSpan(box: FrameBox, align: string, title: FrameRect, inset: number, pad: number): { x: number; span: number } | null {
	if (box.headActionsWidth <= 0) return null;
	const span = box.headActionsWidth + pad * 2;
	const x = align === "end" ? inset : box.width - inset - span;
	const clear = x + span <= title.x || x >= title.x + title.width;
	return clear && x >= 0 ? { x, span } : null;
}

function headActionsAt(box: FrameBox, x: number, y: number): FrameRect {
	return { x, y, width: box.headActionsWidth, height: box.headActionsHeight };
}

function flipped<T extends FrameRect>(rect: T, h: number): T {
	return { ...rect, y: h - rect.y - rect.height };
}

function plan(box: FrameBox, params: FrameParams, corners: FrameCornerStyles, half: number): ShapePlan {
	const { width: w, height: h } = box;
	const size = num(params, "size");
	const style = text(params, "headingStyle");
	const align = text(params, "headingAlign");
	const pad = num(params, "headingPadding");
	const room = box.titleWidth + pad * 2;
	if (box.titleWidth > 0 && style === "tab") {
		const span = Math.min(room, w);
		const height = Math.max(box.titleHeight + pad, box.headActionsHeight);
		const tab = { x: alongEdge(align, w, span, 0), y: 0, width: span, height };
		const across = actionsSpan(box, align, tab, Math.max(size, num(params, "padding")), 0);
		const headActions = across ? headActionsAt(box, across.x, (height - box.headActionsHeight) / 2) : null;
		return { vertices: tabVertices(w, h, tab, corners, size), title: tab, headActions, gaps: [], head: tab.height };
	}
	if (box.titleWidth > 0 && style === "legend") {
		const line = Math.max(box.titleHeight / 2, box.headActionsHeight / 2, half);
		const inset = Math.max(size, num(params, "padding"));
		const span = Math.max(0, Math.min(room, w - inset * 2));
		const x = alongEdge(align, w, span, inset);
		const title = { x, y: line - box.titleHeight / 2, width: span, height: box.titleHeight };
		const across = actionsSpan(box, align, title, inset, pad);
		const gaps: FrameGap[] = [{ y: line, from: x, to: x + span }];
		if (across) gaps.push({ y: line, from: across.x, to: across.x + across.span });
		return {
			vertices: boxVertices({ x: 0, y: line - half, width: w, height: h - line + half }, corners, size),
			title,
			headActions: across ? headActionsAt(box, across.x + pad, line - box.headActionsHeight / 2) : null,
			gaps,
			head: line - half,
		};
	}
	return { vertices: boxVertices({ x: 0, y: 0, width: w, height: h }, corners, size), title: null, headActions: null, gaps: [], head: 0 };
}

function lineDash(style: string, width: number): Pick<FramePathLayer, "dash" | "cap"> {
	if (style === "dashed") return { dash: [width * 3, width * 2] };
	if (style === "dotted") return { dash: [0, width * 2], cap: "round" };
	return {};
}

function strokeOf(points: readonly FramePoint[], gaps: readonly FrameGap[]): string {
	if (gaps.length === 0) return polygonPath(points);
	return breakOutline(points, gaps).map(polylinePath).join(" ");
}

function mirror(points: readonly FramePoint[], height: number): FramePoint[] {
	return points.map(([x, y]) => [x, height - y] as FramePoint);
}

function drawShape(box: FrameBox, params: FrameParams): FrameDrawing {
	const { width: w, height: h } = box;
	const edge = text(params, "edge");
	const lineWidth = edge === "none" ? 0 : num(params, "lineWidth");
	const half = lineWidth / 2;
	const style = text(params, "lineStyle");
	const double = style === "double" && edge === "full";
	const bottom = text(params, "headingEdge") === "bottom";
	const given = frameCornerStyles(text(params, "corners"));
	const corners: FrameCornerStyles = bottom ? [given[3], given[2], given[1], given[0]] : given;
	const shape = plan(box, params, corners, half);
	const lined = half > 0 ? offsetVertices(shape.vertices, half) : shape.vertices;
	const flip = (points: readonly FramePoint[]): FramePoint[] => (bottom ? mirror(points, h) : [...points]);
	const outline = flip(cornerOutline(lined));
	const gaps = bottom ? shape.gaps.map((gap) => ({ ...gap, y: h - gap.y })) : shape.gaps;
	const layers: FrameLayer[] = [];
	if (outline.length >= 3) {
		const area = polygonPath(outline);
		const fillAlpha = num(params, "fillAlpha");
		if (fillAlpha > 0) layers.push(fillLayer(area, text(params, "fill"), fillAlpha));
		for (const angle of PATTERN_ANGLES[text(params, "pattern")] ?? []) {
			const hatch = hatchPath(outline, { every: num(params, "patternSpacing"), angle });
			if (hatch) layers.push(lineLayer(hatch, text(params, "patternColor"), 1, num(params, "patternAlpha")));
		}
	}
	if (lineWidth > 0 && outline.length >= 3) {
		const paint = text(params, "line");
		const dash = lineDash(style, lineWidth);
		if (edge === "corners") {
			const marks = cornerMarks(lined, num(params, "length")).map((mark) => polylinePath(flip(mark)));
			layers.push({ ...lineLayer(marks.join(" "), paint, lineWidth), ...dash });
		} else {
			layers.push({ ...lineLayer(strokeOf(outline, gaps), paint, lineWidth), ...dash });
			if (double) {
				const inner = flip(cornerOutline(offsetVertices(shape.vertices, half + lineWidth * 2)));
				const innerGaps = gaps.map((gap) => ({ ...gap, y: gap.y + (bottom ? -lineWidth * 2 : lineWidth * 2) }));
				if (inner.length >= 3) layers.push(lineLayer(strokeOf(inner, innerGaps), paint, lineWidth));
			}
		}
	}
	const padding = num(params, "padding");
	const clear = lineWidth * (double ? 3 : 1) + padding;
	const near = shape.head + clear;
	const sides: [number, number, number, number] = bottom ? [clear, clear, near, clear] : [near, clear, clear, clear];
	const footer: FrameRect | null = box.actionsHeight > 0 ? { x: sides[3], y: h - sides[2] - box.actionsHeight, width: Math.max(0, w - sides[1] - sides[3]), height: box.actionsHeight } : null;
	if (footer) sides[2] += box.actionsHeight + num(params, "gap");
	const title: FrameTitle | null = shape.title
		? {
				...(bottom ? flipped(shape.title, h) : shape.title),
				color: text(params, "headingColor"),
				align: "center",
				padding: num(params, "headingPadding"),
			}
		: null;
	const headActions = shape.headActions && bottom ? flipped(shape.headActions, h) : shape.headActions;
	return { layers, padding: sides, title, footer, headActions, bleed: 0 };
}

const CSS_CORNERS = [
	{ edge: ["0", "0"], into: [0, -1], out: [1, 0] },
	{ edge: ["100%", "0"], into: [1, 0], out: [0, 1] },
	{ edge: ["100%", "100%"], into: [0, 1], out: [-1, 0] },
	{ edge: ["0", "100%"], into: [-1, 0], out: [0, -1] },
] as const;

const CSS_CLIP_SEGMENTS = 4;

function cssAlong(edge: string, by: number, size: string): string {
	const step = Math.round(Math.abs(by) * 1000) / 1000;
	if (step === 0) return edge;
	const reach = step === 1 ? size : `${step} * ${size}`;
	if (edge === "0") return by > 0 && step === 1 ? size : `calc(${by < 0 ? "-1 * " : ""}${reach})`;
	return `calc(100% ${by < 0 ? "-" : "+"} ${reach})`;
}

function clipCorner(corner: FrameCornerStyle, size: string, at: number): string[] {
	const { edge, into, out } = CSS_CORNERS[at]!;
	const definition = getFrameCorner(corner);
	const profile = !definition || definition.radius ? [[0, 0] as const] : definition.profile(CSS_CLIP_SEGMENTS);
	return profile.map(([p, q]) => `${cssAlong(edge[0], into[0] * p + out[0] * q, size)} ${cssAlong(edge[1], into[1] * p + out[1] * q, size)}`);
}

function shapeFallback(params: FrameParams, css: Readonly<Record<string, string>>): string {
	const corners = frameCornerStyles(text(params, "corners"));
	const size = css.size ?? "0px";
	const declarations = [`border-radius: ${corners.map((corner) => (getFrameCorner(corner)?.radius ? size : "0")).join(" ")}`];
	if (corners.some((corner) => corner !== "square" && !getFrameCorner(corner)?.radius)) {
		const points = corners.flatMap((corner, at) => clipCorner(corner, size, at));
		declarations.push(`clip-path: polygon(${points.join(", ")})`);
	}
	const fill = num(params, "fillAlpha") > 0 ? translucent(text(params, "fill"), num(params, "fillAlpha")) : null;
	const width = css.lineWidth ?? "1px";
	const paint = text(params, "line");
	const edge = text(params, "edge");
	if (edge === "corners") {
		const length = css.length ?? "16px";
		const arms = (["left top", "right top", "right bottom", "left bottom"] as const).flatMap((at) => [
			`linear-gradient(${paint}, ${paint}) ${at} / ${width} ${length} no-repeat`,
			`linear-gradient(${paint}, ${paint}) ${at} / ${length} ${width} no-repeat`,
		]);
		declarations.push(`background: ${[...arms, ...(fill ? [`linear-gradient(${fill}, ${fill})`] : [])].join(", ")}`);
	} else {
		if (fill) declarations.push(`background: ${fill}`);
		if (edge === "full" && num(params, "lineWidth") > 0) declarations.push(`box-shadow: inset 0 0 0 ${width} ${paint}`);
	}
	return `${declarations.join("; ")};`;
}

/**
 * The shape frame: a box whose corners are each drawn their own way, its line full, at the corners only, or none,
 * solid, dashed, dotted or double, over a fill that may be hatched, with the heading leading the content, set in
 * the line, or raised in a tab. Its lengths and colors default to tokens, so with nothing set it wears the theme.
 */
export const shapeKind: FrameKindDefinition = {
	name: "shape",
	description: "A box whose corners, line, fill, and heading placement are each chosen: the general-purpose frame, wearing the theme by default.",
	params: SHAPE_PARAMS,
	titled: (params) => text(params, "headingStyle") !== "inside",
	draw: drawShape,
	fallback: shapeFallback,
	since: "0.15.0",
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
export const BUILT_IN_FRAME_KINDS: readonly FrameKindDefinition[] = [sliceKind, shapeKind];
