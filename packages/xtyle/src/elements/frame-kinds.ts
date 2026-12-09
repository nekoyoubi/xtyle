import { loadComponentMod } from "./fragment-host.js";
import { registerFrameKind, unregisterFrameKinds } from "../frames/kinds.js";
import type { FrameDrawing, FrameInsets, FrameLayer, FrameParam, FrameRect, FrameTitle } from "../frames/types.js";

/** The slot a mod fills to add frame kinds. */
export const FRAME_KIND_SLOT = "xtyle.frame-kinds";

/** One frame kind a mod declares in its `fills["xtyle.frame-kinds"]`. */
export interface FrameKindFill {
	/** The kind's name. Last-wins: naming a built-in replaces it until the mod is unloaded. */
	name: string;
	/** The export that draws it: `(box, params) => drawing`. */
	draw: string;
	/** The parameters it takes, as a built-in kind declares them. */
	params?: FrameParam[];
	description?: string;
	/** Whether it draws a title: always, or the export that answers it for the parameters, `(params) => boolean`. */
	titled?: boolean | string;
	/** An export answering the CSS that holds the frame's shape before it is measured: `(params) => string`. */
	fallback?: string;
}

/** A mod manifest that adds frame kinds: an ordinary xript mod manifest whose `fills` claims the `xtyle.frame-kinds` slot. */
export interface FrameKindManifest {
	name: string;
	fills: { [FRAME_KIND_SLOT]: FrameKindFill[]; [slot: string]: unknown[] };
	[key: string]: unknown;
}

function finite(value: unknown, fallback = 0): number {
	return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function rect(value: unknown): FrameRect | null {
	if (!value || typeof value !== "object") return null;
	const given = value as Record<string, unknown>;
	return { x: finite(given.x), y: finite(given.y), width: Math.max(0, finite(given.width)), height: Math.max(0, finite(given.height)) };
}

function insets(value: unknown): FrameInsets {
	if (!Array.isArray(value)) return [0, 0, 0, 0];
	const [top, right, bottom, left] = value.map((each) => Math.max(0, finite(each)));
	return [top ?? 0, right ?? 0, bottom ?? 0, left ?? 0];
}

function layer(value: unknown): FrameLayer | null {
	if (!value || typeof value !== "object") return null;
	const given = value as Record<string, unknown>;
	const paint = (key: string): string | undefined => (typeof given[key] === "string" ? (given[key] as string) : undefined);
	if (given.type === "path" && typeof given.d === "string") {
		const join = paint("join");
		const cap = paint("cap");
		return {
			type: "path",
			d: given.d,
			fill: paint("fill"),
			stroke: paint("stroke"),
			width: typeof given.width === "number" ? finite(given.width, 1) : undefined,
			opacity: typeof given.opacity === "number" ? finite(given.opacity, 1) : undefined,
			join: join === "miter" || join === "round" || join === "bevel" ? join : undefined,
			cap: cap === "butt" || cap === "round" || cap === "square" ? cap : undefined,
			dash: Array.isArray(given.dash) ? given.dash.map((each) => Math.max(0, finite(each))) : undefined,
		};
	}
	if (given.type === "nine-patch" && typeof given.src === "string") {
		return {
			type: "nine-patch",
			src: given.src,
			slice: paint("slice") ?? "33.333%",
			width: paint("width") ?? "auto",
			outset: paint("outset") ?? "0",
			repeat: paint("repeat") ?? "stretch",
			fill: given.fill === true,
			tint: paint("tint") ?? null,
		};
	}
	return null;
}

function invokeSafely<T>(call: () => T, fallback: T): T {
	try {
		return call();
	} catch (error) {
		console.warn("xtyle: a frame kind's export failed, so it fell back.", error);
		return fallback;
	}
}

/** A drawing that came back from a sandbox, held to the shape a frame renders, anything else dropped. */
export function normalizeFrameDrawing(value: unknown): FrameDrawing {
	const given = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
	const title = rect(given.title);
	const titleGiven = (given.title ?? {}) as Record<string, unknown>;
	const align = titleGiven.align === "start" || titleGiven.align === "end" ? titleGiven.align : "center";
	return {
		layers: (Array.isArray(given.layers) ? given.layers : []).map(layer).filter((each): each is FrameLayer => each !== null),
		padding: insets(given.padding),
		title: title
			? ({ ...title, color: typeof titleGiven.color === "string" ? titleGiven.color : "currentColor", align, padding: Math.max(0, finite(titleGiven.padding)) } satisfies FrameTitle)
			: null,
		footer: rect(given.footer),
		headActions: rect(given.headActions),
		bleed: Math.max(0, finite(given.bleed)),
	};
}

/**
 * Load a mod that adds frame kinds. Each entry in its `fills["xtyle.frame-kinds"]` becomes a registered kind, owned by the
 * mod's name, whose drawing is the named export called in the sandbox with the measured box and the resolved
 * parameters. The export can build its drawing from `@xtyle/core/frames` (bundled into the mod), so a new shape is
 * a few lines over the same primitives the built-ins use. Answers the names registered.
 *
 * @param manifest the mod's manifest, claiming the `xtyle.frame-kinds` slot
 * @param sources every file the manifest names, keyed by the name it names them with
 */
export async function loadFrameKinds(manifest: FrameKindManifest, sources: Record<string, string>): Promise<string[]> {
	const { runtime, mod } = await loadComponentMod(manifest, sources);
	const fills = manifest.fills[FRAME_KIND_SLOT] ?? [];
	for (const fill of fills) {
		registerFrameKind(
			{
				name: fill.name,
				description: fill.description,
				params: fill.params ?? [],
				titled: typeof fill.titled === "string" ? (params) => invokeSafely(() => runtime.invokeModExport(mod.name, fill.titled as string, [params]) === true, false) : fill.titled === true,
				draw: (box, params) => {
					try {
						return normalizeFrameDrawing(runtime.invokeModExport(mod.name, fill.draw, [box, params]));
					} catch (error) {
						console.warn(`xtyle: the frame kind "${fill.name}" from "${manifest.name}" failed to draw, so it drew nothing.`, error);
						return normalizeFrameDrawing(null);
					}
				},
				fallback: fill.fallback ? (params, css) => String(runtime.invokeModExport(mod.name, fill.fallback!, [params, css]) ?? "") : undefined,
			},
			{ owner: manifest.name },
		);
	}
	return fills.map((fill) => fill.name);
}

/** Take back every frame kind a mod loaded by {@link loadFrameKinds} registered, restoring what each displaced. */
export function unloadFrameKinds(name: string): string[] {
	return unregisterFrameKinds(name);
}
