import { FrameMeasure, type FrameMeasureTargets } from "./frame-measure.js";
import { drawFrame, frameBox, getFrameKind, onFrameKindsChanged } from "../frames/kinds.js";
import { computedLengths, cssPaint, type FrameLengthResolver } from "../frames/params.js";
import { THEME_APPLY_EVENT } from "../dom.js";
import { FRAME_STATES, frameForTarget, frameInState, getFrame, onFramesChanged, type FrameState, type WornFrame } from "../frames/theme.js";
import type { FrameBox, FrameDrawing } from "../frames/types.js";
import { FRAME_PADDINGS, resolveVocab } from "../vocab.js";

/** One drawing of a worn frame, as a wearer's fill paints it. */
export interface WornFrameArt {
	measured: boolean;
	width: number;
	height: number;
	drawing: FrameDrawing;
	fallback: string | null;
}

/** What a component wearing a procedural frame hands its fill: the drawing, and one per state the frame draws differently in. */
export interface WornFrameBindings extends WornFrameArt {
	name: string;
	kind: string;
	/** Whether the kind draws the component's heading in its own chrome. */
	titled: boolean;
	states: Partial<Record<FrameState, WornFrameArt>>;
}

/** Whether a worn frame pads the component to clear it: `auto` pads, `none` draws the frame and adds nothing. */
export type FramePadding = (typeof FRAME_PADDINGS)[number];

/** A wearer's `frame-padding` attribute, read against the vocabulary. */
export function readFramePadding(host: HTMLElement, component: string): FramePadding {
	return resolveVocab(host.getAttribute("frame-padding"), FRAME_PADDINGS, "auto", `${component} frame padding`);
}

const EMPTY: FrameDrawing = { layers: [], padding: [0, 0, 0, 0], title: null, footer: null, bleed: 0 };

function art(frame: WornFrame, box: FrameBox | null, nominal: FrameBox, defaults: Record<string, unknown>, length: FrameLengthResolver): WornFrameArt & { titled: boolean } {
	const kind = getFrameKind(frame.kind)!;
	const params = { ...defaults, ...frame.params };
	if (box && box.width > 0 && box.height > 0) {
		const drawn = drawFrame(kind.name, box, params, cssPaint, length)!;
		return { measured: true, width: box.width, height: box.height, drawing: drawn.drawing, fallback: null, titled: drawn.titled };
	}
	const drawn = drawFrame(kind.name, nominal, params, cssPaint, length)!;
	return {
		measured: false,
		width: 0,
		height: 0,
		drawing: { ...EMPTY, padding: drawn.drawing.padding, bleed: drawn.drawing.bleed },
		fallback: kind.fallback?.(drawn.params, drawn.css) ?? null,
		titled: drawn.titled,
	};
}

function plainArt({ titled: _titled, ...rest }: WornFrameArt & { titled: boolean }): WornFrameArt {
	return rest;
}

/** Options for {@link FrameWear}. */
export interface FrameWearOptions {
	/** The theme target this component answers to (`"panel"`), and the prefix of its state targets (`"button:hover"`). */
	target: string;
	/** Whether the component draws the frame's states (hover, press, focus, disabled). */
	states?: boolean;
	/** Parameter values laid under the frame's own, so a value the frame leaves out reads from here rather than the kind's default. */
	defaults?: Record<string, unknown>;
	/** Called when the drawing would change: a resize, a frame or kind registered, a theme applied. */
	onChange: () => void;
}

/**
 * Lets a frame-shaped component wear a procedural theme frame: the one its `frame` attribute names, or the one the
 * theme targets at it. A `slice` frame is drawn through the skin's `border-image` and needs nothing here; a
 * procedural kind is measured and drawn for the component's own surface, the way `<xtyle-frame>` draws itself.
 */
export class FrameWear {
	private measure: FrameMeasure;
	private stops: Array<() => void> = [];

	constructor(
		private readonly host: HTMLElement,
		private readonly options: FrameWearOptions,
	) {
		this.measure = new FrameMeasure(() => options.onChange());
	}

	connect(): void {
		if (this.stops.length) return;
		const themed = (): void => this.options.onChange();
		if (typeof document !== "undefined") {
			document.addEventListener(THEME_APPLY_EVENT, themed);
			this.stops.push(() => document.removeEventListener(THEME_APPLY_EVENT, themed));
		}
		this.stops.push(onFramesChanged(() => this.options.onChange()), onFrameKindsChanged(() => this.options.onChange()));
	}

	disconnect(): void {
		for (const stop of this.stops) stop();
		this.stops = [];
		this.measure.disconnect();
	}

	/** The procedural frame this component wears now, or null for none or a `slice` frame. */
	worn(): WornFrame | null {
		const name = this.host.getAttribute("frame");
		const frame = name ? getFrame(name) : frameForTarget(this.options.target);
		if (!frame || frame.kind === "slice" || !getFrameKind(frame.kind)) return null;
		return frame;
	}

	private stateFrame(frame: WornFrame, state: FrameState): WornFrame | null {
		const own = this.host.hasAttribute("frame") ? frameInState(frame, state) : frameForTarget(`${this.options.target}:${state}`);
		return own && own.kind !== "slice" && getFrameKind(own.kind) ? own : null;
	}

	/** The fill bindings for the frame worn now, drawn for the surface last measured, or null when nothing procedural is worn. */
	bindings(targets: FrameMeasureTargets, hasTitle: boolean): WornFrameBindings | null {
		const frame = this.worn();
		if (!frame) return null;
		const box = this.measure.box ?? this.measure.read(targets);
		const nominal = frameBox(0, 0, { titleWidth: hasTitle ? 1 : 0, titleHeight: hasTitle ? 1 : 0 });
		const defaults = this.options.defaults ?? {};
		const length = computedLengths(this.host);
		const states: Partial<Record<FrameState, WornFrameArt>> = {};
		if (this.options.states) {
			for (const state of FRAME_STATES) {
				const own = this.stateFrame(frame, state);
				if (own) states[state] = plainArt(art(own, box, nominal, defaults, length));
			}
		}
		const drawn = art(frame, box, nominal, defaults, length);
		return { name: frame.name, kind: frame.kind, ...plainArt(drawn), titled: drawn.titled && hasTitle, states };
	}

	/** Watches the surface (and the title that shapes it) so a resize redraws. */
	watch(targets: FrameMeasureTargets): void {
		if (this.worn()) this.measure.watch(targets);
		else this.measure.disconnect();
	}
}
