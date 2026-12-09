import { frameBox } from "../frames/kinds.js";
import type { FrameBox } from "../frames/types.js";

/** The nodes a frame is measured from: its surface, and the title and actions whose size changes its shape. */
export interface FrameMeasureTargets {
	surface: HTMLElement | null;
	title?: HTMLElement | null;
	actions?: HTMLElement | null;
	headActions?: HTMLElement | null;
}

function size(node: HTMLElement | null | undefined): { width: number; height: number } {
	return node ? { width: node.offsetWidth, height: node.offsetHeight } : { width: 0, height: 0 };
}

function same(a: FrameBox | null, b: FrameBox | null): boolean {
	if (!a || !b) return a === b;
	return (Object.keys(a) as (keyof FrameBox)[]).every((key) => a[key] === b[key]);
}

/**
 * Measures a frame-shaped surface and tells its owner when the box it would draw against has changed: the surface's
 * size, the title's, the actions row's. A procedural frame's shape follows all three, so a resize, a font arriving,
 * or a button added to the actions all redraw it. The redraw waits for the next frame, so drawing never feeds the
 * same observation that asked for it.
 */
export class FrameMeasure {
	private observer: ResizeObserver | null = null;
	private watched: HTMLElement[] = [];
	private current: FrameBox | null = null;
	private queued = false;
	private targets: FrameMeasureTargets = { surface: null };

	constructor(private readonly onChange: () => void) {}

	/** The last box measured, or null before the surface has a size. */
	get box(): FrameBox | null {
		return this.current;
	}

	/** Measures now, and answers the box. */
	read(targets: FrameMeasureTargets = this.targets): FrameBox | null {
		const surface = size(targets.surface);
		if (surface.width <= 0 || surface.height <= 0) return null;
		const title = size(targets.title);
		const actions = size(targets.actions);
		const headActions = size(targets.headActions);
		return frameBox(surface.width, surface.height, {
			titleWidth: title.width,
			titleHeight: title.height,
			actionsWidth: actions.width,
			actionsHeight: actions.height,
			headActionsWidth: headActions.width,
			headActionsHeight: headActions.height,
		});
	}

	/** Watches these nodes, measuring once now; a change from the box last seen calls the owner. */
	watch(targets: FrameMeasureTargets): void {
		this.targets = targets;
		const nodes = [targets.surface, targets.title, targets.actions, targets.headActions].filter((node): node is HTMLElement => node instanceof HTMLElement);
		if (typeof ResizeObserver !== "undefined") {
			this.observer ??= new ResizeObserver(() => this.check());
			for (const node of this.watched) if (!nodes.includes(node)) this.observer.unobserve(node);
			for (const node of nodes) if (!this.watched.includes(node)) this.observer.observe(node);
		}
		this.watched = nodes;
		this.check();
	}

	/** Re-measures, calling the owner on the next frame when the box changed. */
	check(): void {
		const next = this.read();
		if (same(next, this.current)) return;
		this.current = next;
		if (this.queued) return;
		this.queued = true;
		const run = (): void => {
			this.queued = false;
			this.onChange();
		};
		if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
		else queueMicrotask(run);
	}

	disconnect(): void {
		this.observer?.disconnect();
		this.observer = null;
		this.watched = [];
	}
}
