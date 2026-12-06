import { LayeredRegistry } from "../layered-registry.js";
import { BUILT_IN_FRAME_KINDS } from "./builtins.js";
import { cssPaint, resolveFrameParams, type FrameParamIssue, type FramePaintResolver } from "./params.js";
import type { FrameBox, FrameDrawing, FrameKindDefinition, FrameParams } from "./types.js";

/** Options for {@link registerFrameKind}. */
export interface FrameKindRegistrationOptions {
	/** Who the registration belongs to, so {@link unregisterFrameKinds} can take back everything one mod or theme registered, restoring what each displaced. */
	owner?: string;
}

const kinds = new LayeredRegistry<FrameKindDefinition>();
const listeners = new Set<() => void>();

function changed(): void {
	for (const listener of listeners) listener();
}

for (const kind of BUILT_IN_FRAME_KINDS) kinds.set(kind, undefined);

/**
 * Registers a frame kind, **last-wins on the name**. The built-ins (`slice`, `titled`, `plate`, `brackets`) register
 * first, so a later registration of one of those names replaces it and a new name adds a kind every frame can name.
 *
 * A registration under an `owner` sits on top of what it replaced, so {@link unregisterFrameKinds} brings the
 * displaced kind back. One owner registering the same name twice replaces its own entry.
 */
export function registerFrameKind(definition: FrameKindDefinition, options: FrameKindRegistrationOptions = {}): void {
	kinds.set(definition, options.owner);
	changed();
}

/**
 * Takes a frame kind out of the registry. Without an owner the name goes entirely; with one, only that owner's
 * registration goes and whatever it displaced answers to the name again. Returns whether anything was removed.
 */
export function unregisterFrameKind(name: string, options: FrameKindRegistrationOptions = {}): boolean {
	const removed = kinds.deleteName(name, options.owner);
	if (removed) changed();
	return removed;
}

/** Takes back every frame kind an owner registered, restoring what each displaced. Returns the names that changed. */
export function unregisterFrameKinds(owner: string): string[] {
	const removed = kinds.deleteOwner(owner);
	if (removed.length) changed();
	return removed;
}

/** The frame kind registered under a name, or undefined. */
export function getFrameKind(name: string): FrameKindDefinition | undefined {
	return kinds.get(name);
}

/** Every registered frame kind, built-ins first, then whatever extended them. */
export function listFrameKinds(): FrameKindDefinition[] {
	return kinds.values();
}

/** Runs `listener` whenever the frame kind registry changes. Returns the function that stops listening. */
export function onFrameKindsChanged(listener: () => void): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

/** A box with nothing measured but its size. */
export function frameBox(width: number, height: number, measured: Partial<FrameBox> = {}): FrameBox {
	return { width, height, titleWidth: 0, titleHeight: 0, actionsWidth: 0, actionsHeight: 0, ...measured };
}

/** What {@link drawFrame} drew, and what it had to say about the parameters it was given. */
export interface DrawnFrame {
	kind: FrameKindDefinition;
	params: FrameParams;
	drawing: FrameDrawing;
	issues: FrameParamIssue[];
}

/**
 * Draws a frame of a registered kind for one box: the given parameters read against the kind's declared
 * parameters, each color through `paint` (on the web, a token becomes `var(--token)`), then the kind's own
 * drawing. Null when no kind answers to the name.
 */
export function drawFrame(kindName: string, box: FrameBox, given: Record<string, unknown> = {}, paint: FramePaintResolver = cssPaint): DrawnFrame | null {
	const kind = kinds.get(kindName);
	if (!kind) return null;
	const { params, issues } = resolveFrameParams(kind.params, given, paint);
	return { kind, params, drawing: kind.draw(box, params), issues };
}
