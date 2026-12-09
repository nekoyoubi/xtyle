import { LayeredRegistry } from "../layered-registry.js";
import type { FramePaint, FramePathLayer, FramePoint } from "./types.js";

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

/** The corner styles that ship: left square, rounded, cut at 45°, notched in square, or scooped in round. */
export const FRAME_CORNER_STYLES = ["square", "round", "cut", "notch", "scoop"] as const;

/** A corner style's name: a built-in one, or one added with {@link registerFrameCorner}. */
export type FrameCornerStyle = (typeof FRAME_CORNER_STYLES)[number] | (string & {});

/** The four corners' styles, top-left, top-right, bottom-right, bottom-left. */
export type FrameCornerStyles = readonly [tl: FrameCornerStyle, tr: FrameCornerStyle, br: FrameCornerStyle, bl: FrameCornerStyle];

/**
 * A way to draw a corner. `profile` answers the corner's points in its own frame, in units of the corner's size:
 * `[p, q]` sits `p` sizes along the side coming into the corner and `q` along the side going out, so `[0, 0]` is
 * the corner itself, `[-1, 0]` where it starts on the way in, `[0, 1]` where it ends on the way out, and `[-1, 1]`
 * the point inside. A curve answers as many points as `segments` asks for. `radius` says CSS can draw it as a
 * `border-radius`, which also keeps it concentric when the outline is inset; otherwise the unmeasured fallback
 * clips to the profile.
 */
export interface FrameCornerDefinition {
	name: string;
	profile: (segments: number) => readonly FramePoint[];
	radius?: boolean;
	description?: string;
}

function quarter(segments: number, at: (t: number) => FramePoint): FramePoint[] {
	const steps = Math.max(1, Math.round(segments));
	return Array.from({ length: steps + 1 }, (_, step) => at((step / steps) * (Math.PI / 2)));
}

const BUILT_IN_CORNERS: readonly FrameCornerDefinition[] = [
	{ name: "square", profile: () => [[0, 0]], description: "Left square." },
	{ name: "round", profile: (segments) => quarter(segments, (t) => [Math.sin(t) - 1, 1 - Math.cos(t)]), radius: true, description: "Rounded, as `border-radius` rounds it." },
	{ name: "cut", profile: () => [[-1, 0], [0, 1]], description: "Cut across at 45°." },
	{ name: "notch", profile: () => [[-1, 0], [-1, 1], [0, 1]], description: "Notched in square." },
	{ name: "scoop", profile: (segments) => quarter(segments, (t) => [-Math.cos(t), Math.sin(t)]), description: "Scooped in round." },
];

const corners = new LayeredRegistry<FrameCornerDefinition>(BUILT_IN_CORNERS);
const cornerListeners = new Set<() => void>();

function cornersChanged(): void {
	for (const listener of cornerListeners) listener();
}

/** Add a corner style, last-wins on the name, so naming a built-in replaces it until its owner is unregistered. */
export function registerFrameCorner(definition: FrameCornerDefinition, options: { owner?: string } = {}): void {
	corners.set(definition, options.owner);
	cornersChanged();
}

/** Drop every corner style `owner` registered, restoring whatever each displaced. Answers the names it dropped. */
export function unregisterFrameCorners(owner: string): string[] {
	const dropped = corners.deleteOwner(owner);
	if (dropped.length) cornersChanged();
	return dropped;
}

/** The corner style registered under `name`, or undefined. */
export function getFrameCorner(name: string): FrameCornerDefinition | undefined {
	return corners.get(name);
}

/** Every corner style registered now, built-in and added alike. */
export function frameCornerNames(): string[] {
	return corners.values().map((definition) => definition.name);
}

/** Runs `listener` whenever the corner style registry changes. Returns the function that stops listening. */
export function onFrameCornersChanged(listener: () => void): () => void {
	cornerListeners.add(listener);
	return () => cornerListeners.delete(listener);
}

/** The slot a mod fills to add corner styles, declared in its own manifest as data. */
export const FRAME_CORNER_SLOT = "xtyle.frame-corners";

/** One corner style a mod declares in its `fills["xtyle.frame-corners"]`: a fixed profile of `[p, q]` points, as {@link FrameCornerDefinition} reads them. */
export interface FrameCornerFill {
	name: string;
	points: FramePoint[];
	description?: string;
}

function cornerFill(value: unknown): FrameCornerFill | null {
	const given = value as Partial<FrameCornerFill> | null;
	if (!given || typeof given.name !== "string" || !/^[a-z][a-z0-9-]*$/.test(given.name) || !Array.isArray(given.points)) return null;
	const points = given.points.filter((each): each is FramePoint => Array.isArray(each) && each.length === 2 && each.every((n) => typeof n === "number" && Number.isFinite(n)));
	return points.length ? { name: given.name, points, description: typeof given.description === "string" ? given.description : undefined } : null;
}

/** Register every corner style a mod manifest's `xtyle.frame-corners` fills declare, owned by the mod's name. Answers the names. */
export function registerFrameCornerFills(modManifest: unknown): string[] {
	const manifest = modManifest as { name?: string; fills?: Record<string, unknown> } | null | undefined;
	const declared = manifest?.fills?.[FRAME_CORNER_SLOT];
	if (!Array.isArray(declared)) return [];
	const owner = typeof manifest?.name === "string" ? manifest.name : undefined;
	const names: string[] = [];
	for (const entry of declared.map(cornerFill)) {
		if (!entry) continue;
		const points = entry.points;
		registerFrameCorner({ name: entry.name, profile: () => points, description: entry.description }, { owner });
		names.push(entry.name);
	}
	return names;
}

function isCornerStyle(word: string): word is FrameCornerStyle {
	return corners.has(word);
}

/**
 * Reads one to four corner styles in CSS order (`"round"`, `"cut square"`, `"round round cut round"`) into the four
 * corners, top-left first, filling in the way `border-radius` does. A word that is no corner style reads as `square`.
 */
export function frameCornerStyles(value: string): FrameCornerStyles {
	const words = value.trim().toLowerCase().split(/[\s,]+/).filter(Boolean).slice(0, 4).map((word) => (isCornerStyle(word) ? word : "square"));
	const [tl = "square", tr = tl, br = tl, bl = tr] = words;
	return [tl, tr, br, bl];
}

/** One vertex of an outline: where it is, how its corner is drawn, and how far the corner reaches along each side. */
export interface FrameVertex {
	at: FramePoint;
	corner: FrameCornerStyle;
	size: number;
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

function unit(from: FramePoint, to: FramePoint): { x: number; y: number; length: number } {
	const dx = to[0] - from[0];
	const dy = to[1] - from[1];
	const length = Math.hypot(dx, dy);
	return length > 0 ? { x: dx / length, y: dy / length, length } : { x: 0, y: 0, length: 0 };
}

interface Turn {
	at: FramePoint;
	into: { x: number; y: number; length: number };
	out: { x: number; y: number; length: number };
	size: number;
	convex: boolean;
}

function turns(vertices: readonly FrameVertex[]): Turn[] {
	const orientation = Math.sign(signedArea(vertices.map((vertex) => vertex.at))) || 1;
	return vertices.map((vertex, at) => {
		const previous = vertices[(at - 1 + vertices.length) % vertices.length]!.at;
		const next = vertices[(at + 1) % vertices.length]!.at;
		const into = unit(previous, vertex.at);
		const out = unit(vertex.at, next);
		const cross = into.x * out.y - into.y * out.x;
		const size = Math.max(0, Math.min(vertex.size, into.length / 2, out.length / 2));
		return { at: vertex.at, into, out, size, convex: Math.sign(cross) === orientation };
	});
}

function cornerPoints(turn: Turn, corner: FrameCornerStyle, segments: number): FramePoint[] {
	const { at: c, into, out, size: s } = turn;
	const definition = getFrameCorner(corner);
	if (s <= 0 || !definition) return [c];
	return definition.profile(segments).map(([p, q]) => [c[0] + (into.x * p + out.x * q) * s, c[1] + (into.y * p + out.y * q) * s]);
}

/**
 * An outline through the vertices with each corner drawn its own way: `round` and `scoop` as arcs of `segments`
 * straight runs, `cut` and `notch` as their two or three points. A corner reaches at most halfway along either side
 * it meets, so neighbors never overlap. The vertices may turn either way, so a tab or a step is one outline.
 */
export function cornerOutline(vertices: readonly FrameVertex[], segments = 6): FramePoint[] {
	if (vertices.length < 3) return [];
	return turns(vertices).flatMap((turn, at) => cornerPoints(turn, vertices[at]!.corner, segments));
}

/**
 * The marks an outline's convex corners would make with nothing between them: at each, an open run reaching
 * `length` along both sides, through the corner drawn its own way. Square corners make an L.
 */
export function cornerMarks(vertices: readonly FrameVertex[], length: number, segments = 6): FramePoint[][] {
	if (vertices.length < 3) return [];
	return turns(vertices).flatMap((turn, at) => {
		if (!turn.convex) return [];
		const reach = Math.max(turn.size, Math.min(length, turn.into.length / 2, turn.out.length / 2));
		const { at: c, into, out } = turn;
		return [[[c[0] - into.x * reach, c[1] - into.y * reach] as FramePoint, ...cornerPoints(turn, vertices[at]!.corner, segments), [c[0] + out.x * reach, c[1] + out.y * reach] as FramePoint]];
	});
}

/** A box's four vertices, clockwise from the top-left, each corner styled and sized. */
export function boxVertices(rect: { x: number; y: number; width: number; height: number }, corners: FrameCornerStyles, size: number): FrameVertex[] {
	const { x, y, width, height } = rect;
	return [
		{ at: [x, y], corner: corners[0], size },
		{ at: [x + width, y], corner: corners[1], size },
		{ at: [x + width, y + height], corner: corners[2], size },
		{ at: [x, y + height], corner: corners[3], size },
	];
}

/**
 * A simple polygon moved `distance` pixels inward (or outward, when negative) with mitered corners, as Godot's
 * `Geometry2D.offset_polygon` draws it. Empty when the polygon collapses.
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

/** Vertices moved `distance` pixels inward, each keeping its corner, its size shrunk by as much so a round corner stays concentric. */
export function offsetVertices(vertices: readonly FrameVertex[], distance: number): FrameVertex[] {
	const moved = offsetPolygon(
		vertices.map((vertex) => vertex.at),
		distance,
	);
	if (moved.length !== vertices.length) return [];
	return vertices.map((vertex, at) => ({ ...vertex, at: moved[at]!, size: getFrameCorner(vertex.corner)?.radius ? Math.max(0, vertex.size - distance) : vertex.size }));
}

/** A horizontal run of an outline's line left undrawn, for a heading set in the line. */
export interface FrameGap {
	y: number;
	from: number;
	to: number;
}

/**
 * A closed outline as the open runs left when every horizontal stretch of it at a gap's `y` is broken between
 * its `from` and `to`: the line a heading sits in, the way a fieldset's legend breaks its border. Several gaps
 * break the same outline, so a heading and the actions across from it can each sit in the line.
 */
export function breakOutline(points: readonly FramePoint[], gaps: readonly FrameGap[]): FramePoint[][] {
	if (points.length < 2) return [];
	const runs: FramePoint[][] = [];
	let run: FramePoint[] = [points[0]!];
	for (let at = 0; at < points.length; at++) {
		const a = points[at]!;
		const b = points[(at + 1) % points.length]!;
		const low = Math.min(a[0], b[0]);
		const high = Math.max(a[0], b[0]);
		const forward = b[0] >= a[0];
		const holes = gaps
			.filter((gap) => Math.abs(a[1] - gap.y) < 0.5 && Math.abs(b[1] - gap.y) < 0.5 && low < gap.to && high > gap.from)
			.map((gap) => [Math.max(low, gap.from), Math.min(high, gap.to)] as const)
			.sort((p, q) => (forward ? p[0] - q[0] : q[1] - p[1]));
		if (holes.length === 0) {
			run.push(b);
			continue;
		}
		let cursor = a[0];
		for (const [from, to] of holes) {
			const enter: FramePoint = [forward ? from : to, a[1]];
			const leave: FramePoint = [forward ? to : from, b[1]];
			if (Math.abs(enter[0] - cursor) > 0.01) run.push(enter);
			if (run.length > 1) runs.push(run);
			run = [leave];
			cursor = leave[0];
		}
		if (Math.abs(b[0] - cursor) > 0.01) run.push(b);
	}
	if (run.length > 1) runs.push(run);
	if (runs.length > 1) {
		const first = runs[0]!;
		const last = runs[runs.length - 1]!;
		const tail = last[last.length - 1]!;
		if (Math.hypot(tail[0] - first[0]![0], tail[1] - first[0]![1]) < 0.01) {
			runs[0] = [...last.slice(0, -1), ...first];
			runs.pop();
		}
	}
	return runs;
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
	/** The lines' angle in degrees: 0 runs across, 90 runs down, 45 rises to the right. Defaults to 0. */
	angle?: number;
	/** How far the first line sits from the polygon's edge, across the lines. Defaults to half of `every`. */
	offset?: number;
}

function rotate([x, y]: FramePoint, radians: number): FramePoint {
	const cos = Math.cos(radians);
	const sin = Math.sin(radians);
	return [x * cos - y * sin, x * sin + y * cos];
}

/** Parallel lines across the inside of a polygon every so many pixels, at any angle, as one path. */
export function hatchPath(points: readonly FramePoint[], options: HatchOptions): string {
	if (options.every <= 0 || points.length < 3) return "";
	const radians = (-(options.angle ?? 0) * Math.PI) / 180;
	const turned = radians === 0 ? points : points.map((each) => rotate(each, -radians));
	const ys = turned.map(([, y]) => y);
	const top = Math.min(...ys);
	const bottom = Math.max(...ys);
	const crisp = radians === 0 ? 0.5 : 0;
	const segments: string[] = [];
	for (let y = top + (options.offset ?? options.every / 2); y < bottom; y += options.every) {
		const span = spanAt(turned, y);
		if (!span) continue;
		const from = radians === 0 ? ([span[0], y + crisp] as FramePoint) : rotate([span[0], y], radians);
		const to = radians === 0 ? ([span[1], y + crisp] as FramePoint) : rotate([span[1], y], radians);
		segments.push(`M${point(from)} L${point(to)}`);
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

/**
 * A soft glow under a line, drawn as widening rings fading outward rather than a filter, for a kind that must draw
 * the same in an engine with no blur. On the web, the effect layer's `glow` follows any frame's shape already.
 */
export function glowLayers(d: string, options: GlowOptions): FramePathLayer[] {
	if (options.size <= 0 || options.strength <= 0) return [];
	const rings = Math.max(1, Math.round(options.rings ?? 6));
	return Array.from({ length: rings }, (_, ring) => {
		const spread = (ring + 1) / rings;
		return { ...lineLayer(d, options.paint, options.width + options.size * 2 * spread, options.strength * (1 - spread) * 0.5), join: "round" as const };
	}).filter((layer) => (layer.opacity ?? 0) > 0);
}
