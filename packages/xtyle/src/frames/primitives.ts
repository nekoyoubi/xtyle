import type { FrameLayer, FramePaint, FramePathLayer, FramePoint } from "./types.js";

function round(value: number): number {
	return Math.round(value * 100) / 100;
}

function point([x, y]: FramePoint): string {
	return `${round(x)} ${round(y)}`;
}

/** A closed path through the points. */
export function polygonPath(points: readonly FramePoint[]): string {
	if (points.length === 0) return "";
	return `M${points.map(point).join(" L")} Z`;
}

/** An open path through the points. */
export function polylinePath(points: readonly FramePoint[]): string {
	if (points.length === 0) return "";
	return `M${points.map(point).join(" L")}`;
}

/** The corners a cut-corner outline cuts: any of `tl`, `tr`, `br` and `bl`. */
export type FrameCorner = "tl" | "tr" | "br" | "bl";

/** Reads a corner list (`"all"`, `"tl br"`, `"none"`) into the corners it names. */
export function frameCorners(value: string): FrameCorner[] {
	const words = value.trim().toLowerCase().split(/[\s,]+/).filter(Boolean);
	if (words.includes("all")) return ["tl", "tr", "br", "bl"];
	return (["tl", "tr", "br", "bl"] as const).filter((corner) => words.includes(corner));
}

/**
 * A rectangle's outline with its corners cut at 45°, clockwise from the top of its left side. `cut` is how far
 * each cut corner reaches in, capped at half the shorter side; corners not named stay square.
 */
export function chamferOutline(width: number, height: number, cut: number, corners: readonly FrameCorner[] = ["tl", "tr", "br", "bl"]): FramePoint[] {
	const c = Math.max(0, Math.min(cut, Math.min(width, height) / 2));
	const has = (corner: FrameCorner): boolean => c > 0 && corners.includes(corner);
	const points: FramePoint[] = [];
	if (has("tl")) points.push([0, c], [c, 0]);
	else points.push([0, 0]);
	if (has("tr")) points.push([width - c, 0], [width, c]);
	else points.push([width, 0]);
	if (has("br")) points.push([width, height - c], [width - c, height]);
	else points.push([width, height]);
	if (has("bl")) points.push([c, height], [0, height - c]);
	else points.push([0, height]);
	return points;
}

function signedArea(points: readonly FramePoint[]): number {
	let area = 0;
	for (let at = 0; at < points.length; at++) {
		const [ax, ay] = points[at]!;
		const [bx, by] = points[(at + 1) % points.length]!;
		area += ax * by - bx * ay;
	}
	return area / 2;
}

/**
 * A simple polygon moved `distance` pixels inward (or outward, when negative) with mitered corners, as Godot's
 * `Geometry2D.offset_polygon` draws a frame's inner outline. Empty when the polygon collapses.
 */
export function offsetPolygon(points: readonly FramePoint[], distance: number): FramePoint[] {
	if (points.length < 3) return [];
	const side = Math.sign(signedArea(points)) || 1;
	const lines = points.map((from, at) => {
		const to = points[(at + 1) % points.length]!;
		const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
		const nx = (-(to[1] - from[1]) / length) * side * distance;
		const ny = ((to[0] - from[0]) / length) * side * distance;
		return { a: [from[0] + nx, from[1] + ny] as FramePoint, b: [to[0] + nx, to[1] + ny] as FramePoint };
	});
	const moved = lines.map((line, at) => {
		const previous = lines[(at - 1 + lines.length) % lines.length]!;
		const [x1, y1] = previous.a;
		const [x2, y2] = previous.b;
		const [x3, y3] = line.a;
		const [x4, y4] = line.b;
		const denominator = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
		if (Math.abs(denominator) < 1e-9) return line.a;
		const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denominator;
		return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)] as FramePoint;
	});
	const area = signedArea(moved);
	return Math.sign(area) === Math.sign(signedArea(points)) && Math.abs(area) > 1 ? moved : [];
}

/** Where a horizontal line at `y` crosses the polygon: its leftmost and rightmost crossings, or null when it misses. */
export function spanAt(points: readonly FramePoint[], y: number): readonly [number, number] | null {
	let low = Number.POSITIVE_INFINITY;
	let high = Number.NEGATIVE_INFINITY;
	for (let at = 0; at < points.length; at++) {
		const [ax, ay] = points[at]!;
		const [bx, by] = points[(at + 1) % points.length]!;
		if ((ay <= y && by > y) || (by <= y && ay > y)) {
			const x = ax + ((y - ay) * (bx - ax)) / (by - ay);
			low = Math.min(low, x);
			high = Math.max(high, x);
		}
	}
	return low < high ? [low, high] : null;
}

/** Options for {@link hatchPath}. */
export interface HatchOptions {
	/** Pixels from one line to the next. */
	every: number;
	/** The first line's offset from the top. Defaults to 1. */
	start?: number;
	/** Where the lines stop. Defaults to the polygon's bottom. */
	end?: number;
}

/** Horizontal lines across the inside of a polygon every so many pixels, as one path: scanlines, or a tab's stripes. */
export function hatchPath(points: readonly FramePoint[], options: HatchOptions): string {
	if (options.every <= 0 || points.length < 3) return "";
	const bottom = options.end ?? Math.max(...points.map(([, y]) => y));
	const segments: string[] = [];
	for (let y = options.start ?? 1; y < bottom; y += options.every) {
		const span = spanAt(points, y);
		if (span) segments.push(`M${round(span[0])} ${round(y + 0.5)} H${round(span[1])}`);
	}
	return segments.join(" ");
}

/** A filled area. */
export function fillLayer(d: string, paint: FramePaint, opacity = 1): FramePathLayer {
	return { type: "path", d, fill: paint, opacity };
}

/** A stroked line. */
export function lineLayer(d: string, paint: FramePaint, width: number, opacity = 1): FramePathLayer {
	return { type: "path", d, stroke: paint, width, opacity, join: "miter", cap: "butt" };
}

/** Options for {@link glowLayers}. */
export interface GlowOptions {
	paint: FramePaint;
	/** The line's own width. */
	width: number;
	/** How far the glow spreads past the line, in pixels. */
	size: number;
	/** How bright, from 0 to 1. */
	strength: number;
	/** How many rings build the falloff. Defaults to 6. */
	rings?: number;
}

/** A soft glow under a line: widening rings fading outward, the same falloff Godot draws, with no filter to support. */
export function glowLayers(d: string, options: GlowOptions): FramePathLayer[] {
	if (options.size <= 0 || options.strength <= 0) return [];
	const rings = Math.max(1, Math.round(options.rings ?? 6));
	return Array.from({ length: rings }, (_, ring) => {
		const spread = (ring + 1) / rings;
		return { ...lineLayer(d, options.paint, options.width + options.size * 2 * spread, options.strength * (1 - spread) * 0.5), join: "round" as const };
	}).filter((layer) => (layer.opacity ?? 0) > 0);
}

/** How {@link framedShape} draws a shape. */
export interface FramedShapeStyle {
	line: FramePaint;
	lineWidth: number;
	fill: FramePaint;
	fillAlpha: number;
	/** Pixels between scanlines across the fill; 0 draws none. */
	scanlines: number;
	shade: FramePaint;
	shadeAlpha: number;
	/** How far inside the line its inner outline runs; 0 draws none. */
	inset: number;
	glowSize: number;
	glowStrength: number;
}

/**
 * The stack most frames are: a glow under the line, the fill with its scanlines, the line, and an inner outline
 * at half strength. A kind builds its outline and hands it here, then adds what is its own on top.
 */
export function framedShape(points: readonly FramePoint[], style: FramedShapeStyle): FrameLayer[] {
	if (points.length < 3) return [];
	const outline = polygonPath(points);
	const layers: FrameLayer[] = [...glowLayers(outline, { paint: style.line, width: style.lineWidth, size: style.glowSize, strength: style.glowStrength })];
	if (style.fillAlpha > 0) layers.push(fillLayer(outline, style.fill, style.fillAlpha));
	const scan = hatchPath(points, { every: style.scanlines });
	if (scan) layers.push(lineLayer(scan, style.shade, 1, style.shadeAlpha));
	if (style.lineWidth > 0) layers.push(lineLayer(outline, style.line, style.lineWidth));
	if (style.inset > 0 && style.lineWidth > 0) {
		const inner = offsetPolygon(points, style.inset);
		if (inner.length >= 3) layers.push(lineLayer(polygonPath(inner), style.line, Math.max(1, style.lineWidth / 2), 0.55));
	}
	return layers;
}

/** The four L-shaped arms of corner brackets, each an open polyline from the end of one arm through the corner to the other. */
export function bracketArms(width: number, height: number, length: number, inset = 0): FramePoint[][] {
	const arm = Math.max(0, Math.min(length, (width - inset * 2) / 2, (height - inset * 2) / 2));
	const left = inset;
	const top = inset;
	const right = width - inset;
	const bottom = height - inset;
	return [
		[
			[left, top + arm],
			[left, top],
			[left + arm, top],
		],
		[
			[right - arm, top],
			[right, top],
			[right, top + arm],
		],
		[
			[right, bottom - arm],
			[right, bottom],
			[right - arm, bottom],
		],
		[
			[left + arm, bottom],
			[left, bottom],
			[left, bottom - arm],
		],
	];
}

/** The geometry of a titled frame, everything it draws and where its parts sit. */
export interface TitledGeometry {
	outline: FramePoint[];
	tab: FramePoint[];
	notch: FramePoint[];
	strip: number;
	titleWidth: number;
}

/** What {@link titledGeometry} needs. */
export interface TitledGeometryOptions {
	width: number;
	height: number;
	chamfer: number;
	/** The title's width with its padding, or 0 for no title. */
	titleWidth: number;
	/** The tab's and footer's height. */
	strip: number;
	gap: number;
	nudge: number;
	inset: number;
}

/**
 * A titled frame's outline, tab, and notch mark: the top corners and bottom-right chamfered, the bottom-left
 * stepped up at 45° to make room for a tab as wide as the title, the tab nested against the step, and a hollow
 * triangle in the gap beside it. With no title the outline keeps its square bottom-left and there is no tab.
 */
export function titledGeometry(options: TitledGeometryOptions): TitledGeometry {
	const { width: w, height: h, chamfer, titleWidth, strip, gap, nudge, inset } = options;
	const c = Math.max(0, Math.min(chamfer, Math.min(w, h) / 2));
	const top: FramePoint[] = [
		[0, c],
		[c, 0],
		[w - c, 0],
		[w, c],
		[w, h - c],
		[w - c, h],
	];
	if (titleWidth <= 0) return { outline: [...top, [0, h]], tab: [], notch: [], strip, titleWidth: 0 };
	const x1 = titleWidth + gap;
	const y1 = h - strip - gap;
	const drop = h - y1;
	const outline: FramePoint[] = [...top, [x1 + drop, h], [x1, y1], [0, y1]];
	const right = titleWidth + nudge;
	const cut = chamfer / 2;
	const tabTop = h - strip;
	const tab: FramePoint[] = [
		[0, tabTop],
		[right - cut, tabTop],
		[right, tabTop + cut],
		[right, h],
		[cut, h],
		[0, h - cut],
	];
	const left = titleWidth + nudge + inset;
	const bottom = h + 0.5;
	const markTop = y1 + (left - x1) + 7;
	const markRight = x1 + (bottom - y1) - 7.5;
	const notch: FramePoint[] =
		markRight <= left || markTop >= bottom
			? []
			: [
					[left, markTop],
					[left, bottom],
					[markRight, bottom],
				];
	return { outline, tab, notch, strip, titleWidth };
}
