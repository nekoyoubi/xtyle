/** A point in a frame's own space, in CSS pixels from its top-left corner. */
export type FramePoint = readonly [x: number, y: number];

/** Top, right, bottom and left, in CSS pixels. */
export type FrameInsets = readonly [top: number, right: number, bottom: number, left: number];

/** A rectangle in a frame's own space. */
export interface FrameRect {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** What a frame kind draws against: the measured box, and what the frame holds that changes its shape. */
export interface FrameBox {
	/** The frame's width, in CSS pixels. */
	width: number;
	/** The frame's height, in CSS pixels. */
	height: number;
	/** How wide the title reads, its padding not included; 0 when there is none. */
	titleWidth: number;
	/** How tall the title reads; 0 when there is none. */
	titleHeight: number;
	/** How wide the actions row reads; 0 when it holds nothing. */
	actionsWidth: number;
	/** How tall the actions row reads; 0 when it holds nothing. */
	actionsHeight: number;
	/** How wide the actions that share the heading's edge read (a panel header's buttons); 0 when there are none. */
	headActionsWidth: number;
	/** How tall the actions that share the heading's edge read; 0 when there are none. */
	headActionsHeight: number;
}

/** A paint: any CSS color, `var(--token)` included. Kinds receive paints already resolved. */
export type FramePaint = string;

/** A drawn path, filled, stroked, or both. */
export interface FramePathLayer {
	type: "path";
	/** SVG path data in the frame's own space. */
	d: string;
	fill?: FramePaint;
	stroke?: FramePaint;
	/** Stroke width, in CSS pixels. */
	width?: number;
	/** From 0 to 1, applied to the whole layer. */
	opacity?: number;
	join?: "miter" | "round" | "bevel";
	cap?: "butt" | "round" | "square";
	/** A stroke's dash pattern, as `stroke-dasharray` takes it, in CSS pixels. */
	dash?: readonly number[];
}

/** Sliced art, drawn the way `<xtyle-nine-patch>` draws it. */
export interface FrameNinePatchLayer {
	type: "nine-patch";
	/** A URL or a `data:` URI. */
	src: string;
	/** The four cuts, as `border-image-slice` takes them, without `fill`. */
	slice: string;
	/** How thick the drawn edges are, as `border-image-width` takes it. */
	width: string;
	/** How far the art reaches past the box, as `border-image-outset` takes it. */
	outset: string;
	/** One keyword, or two for across and down. */
	repeat: string;
	fill: boolean;
	/** A color the art is masked to, keeping its alpha. */
	tint?: string | null;
}

/** One layer of a frame drawing, painted in order. */
export type FrameLayer = FramePathLayer | FrameNinePatchLayer;

/** Where the title sits and how it is drawn. */
export interface FrameTitle extends FrameRect {
	/** The text color. */
	color: FramePaint;
	/** How the text sits along its run. */
	align: "start" | "center" | "end";
	/** Space either side of the text, inside the rect. */
	padding: number;
}

/** Everything a frame kind draws for one box. */
export interface FrameDrawing {
	layers: FrameLayer[];
	/** The space content keeps clear of on each side. */
	padding: FrameInsets;
	/** Where the title goes, or none for a kind that draws no title. */
	title?: FrameTitle | null;
	/** Where the actions row goes, or none to leave it under the content. */
	footer?: FrameRect | null;
	/** Where the heading's actions go, on the heading's edge across from it, or none to leave them in the header row. */
	headActions?: FrameRect | null;
	/** How far the drawing reaches past the box on every side, for a glow. */
	bleed: number;
}

/** The kinds of value a frame parameter takes. */
export type FrameParamType = "number" | "integer" | "length" | "color" | "enum" | "boolean" | "text";

/** A resolved parameter value. */
export type FrameParamValue = number | string | boolean;

/** One parameter a frame kind declares. */
export interface FrameParam {
	/** The key, in camelCase as a theme file writes it (`lineWidth`). The element's attribute is its kebab-case (`line-width`). */
	name: string;
	/**
	 * `length` takes pixels (`8`, `"8px"`, `"0.5rem"`) or a token (`radius-lg`, `--space-4`), resolved against the
	 * theme where the frame draws, so a frame's geometry follows the theme the way its colors do.
	 */
	type: FrameParamType;
	/** The value when none is given. */
	default: FrameParamValue;
	/** For a `length`, the pixels drawn when its token can't be resolved: on a server render, or with no theme. */
	fallback?: number;
	/** A one-line summary for authoring tools. */
	description?: string;
	/** The smallest a number may be; a smaller one is clamped. */
	min?: number;
	/** The largest a number may be; a larger one is clamped. */
	max?: number;
	/** The values an `enum` takes. */
	options?: readonly string[];
}

/** The parameters a kind draws with, after defaults and clamping, every color resolved to a paint. */
export type FrameParams = Record<string, FrameParamValue>;

/** A frame kind: a named way to draw a frame, the parameters it takes, and the drawing. */
export interface FrameKindDefinition {
	/** The name a frame names it by (`shape` in `{ "kind": "shape" }`). */
	name: string;
	/** A one-line summary for authoring tools and the MCP catalog. */
	description?: string;
	/** The parameters the kind takes, in the order an authoring tool lists them. */
	params: readonly FrameParam[];
	/** Whether the kind places the heading in its own chrome rather than leading the content with it, always or for the given parameters. */
	titled?: boolean | ((params: FrameParams) => boolean);
	/** Draws the frame for one box. Pure: the same box and parameters always draw the same frame. */
	draw(box: FrameBox, params: FrameParams): FrameDrawing;
	/**
	 * CSS declarations that hold the frame's shape before it has been measured, with no script, or on a server
	 * render: a clip path, a background, a border. `css` holds each `length` parameter as a CSS value
	 * (`var(--radius-lg, 8px)`), so the fallback follows the theme before anything has measured it. Left out, an
	 * unmeasured frame draws nothing of its own.
	 */
	fallback?(params: FrameParams, css: Readonly<Record<string, string>>): string;
	/** The version the kind first shipped in. */
	since?: string;
}
