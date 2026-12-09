import { drawFrame, frameBox, getFrameKind } from "../frames/kinds.js";
import { cssPaint, type FrameLengthResolver } from "../frames/params.js";
import type { FrameBox, FrameDrawing } from "../frames/types.js";

/** The host-layout rule for a frame: the one `:host` rule, shared by the element's scaffold and the SSR render. */
export const frameHostCss = ":host { display: block; position: relative; }";

/** What a frame needs to draw itself: which kind, with what, holding what, at what size. */
export interface FrameRenderInput {
	/** The id that scopes this frame's parts, so a frame nested inside another's content is never mistaken for it. */
	uid: string;
	/** The kind's name. */
	kind: string;
	/** The parameters as given: from a theme frame, the `params` attribute, and the kind's own attributes. */
	params: Record<string, unknown>;
	heading: string | null;
	label: string | null;
	hasActions: boolean;
	/** The measured box, or null before the frame has been measured (and always on a server render). */
	box: FrameBox | null;
	/** Resolves a `length` parameter's token to pixels; left out, every token draws at its fallback. */
	length?: FrameLengthResolver;
}

/** The bindings a frame's fill draws from. */
export interface FrameBindings {
	uid: string;
	kind: string;
	/** Whether the kind sets the heading in its own chrome (a legend, a tab); otherwise the heading leads the content. */
	titled: boolean;
	heading: string | null;
	label: string | null;
	measured: boolean;
	width: number;
	height: number;
	/** The drawing: every layer once measured, and only the padding before. */
	drawing: FrameDrawing;
	/** CSS that holds the kind's shape before it is measured. */
	fallback: string | null;
	hasActions: boolean;
}

const EMPTY: FrameDrawing = { layers: [], padding: [0, 0, 0, 0], title: null, footer: null, bleed: 0 };

/**
 * A frame's fill bindings. Measured, the kind draws every layer for the box; unmeasured, it draws only its padding
 * (laid out as if it held a title and actions when it does, so nothing shifts once it is measured) and its CSS
 * fallback holds the shape. A kind nobody registered draws nothing and keeps the content.
 */
export function frameBindings(input: FrameRenderInput): FrameBindings {
	const kind = getFrameKind(input.kind);
	const base = { uid: input.uid, kind: input.kind, heading: input.heading, label: input.label, hasActions: input.hasActions };
	if (!kind) return { ...base, titled: false, measured: false, width: 0, height: 0, drawing: EMPTY, fallback: null };
	if (input.box && input.box.width > 0 && input.box.height > 0) {
		const drawn = drawFrame(kind.name, input.box, input.params, cssPaint, input.length)!;
		return { ...base, titled: drawn.titled, measured: true, width: input.box.width, height: input.box.height, drawing: drawn.drawing, fallback: null };
	}
	const nominal = frameBox(0, 0, { titleWidth: input.heading ? 1 : 0, titleHeight: input.heading ? 1 : 0, actionsHeight: input.hasActions ? 1 : 0, actionsWidth: input.hasActions ? 1 : 0 });
	const drawn = drawFrame(kind.name, nominal, input.params, cssPaint, input.length)!;
	return { ...base, titled: drawn.titled, measured: false, width: 0, height: 0, drawing: { ...EMPTY, padding: drawn.drawing.padding }, fallback: kind.fallback?.(drawn.params, drawn.css) ?? null };
}
