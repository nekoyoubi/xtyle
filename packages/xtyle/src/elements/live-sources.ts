import { loadComponentMod } from "./fragment-host.js";
import { registerLiveSource, unregisterLiveSources } from "../clock.js";

/** The slot a mod fills to add live sources a knob can follow. */
export const LIVE_SOURCE_SLOT = "xtyle.live-sources";

/** One live source a mod declares in its `fills["xtyle.live-sources"]`. */
export interface LiveSourceFill {
	/** The name a knob's `live` names it by. Last-wins: naming `hour` replaces the built-in until the mod is unloaded. */
	name: string;
	/** The export that reads it: `(epochMs, timezoneOffsetMinutes) => number`. */
	read: string;
	description?: string;
}

/** A mod manifest that adds live sources: an ordinary xript mod manifest whose `fills` claims the `xtyle.live-sources` slot. */
export interface LiveSourceManifest {
	name: string;
	fills: { [LIVE_SOURCE_SLOT]: LiveSourceFill[]; [slot: string]: unknown[] };
	[key: string]: unknown;
}

/**
 * Load a mod that adds live sources. Each entry becomes a registered source, owned by the mod's name, read by
 * calling the named export in the sandbox with the moment as epoch milliseconds and the local timezone offset,
 * so the sandbox never needs a clock of its own. Answers the names registered.
 */
export async function loadLiveSources(manifest: LiveSourceManifest, sources: Record<string, string>): Promise<string[]> {
	const { runtime, mod } = await loadComponentMod(manifest, sources);
	const fills = manifest.fills[LIVE_SOURCE_SLOT] ?? [];
	for (const fill of fills) {
		registerLiveSource(
			fill.name,
			(now) => {
				try {
					return Number(runtime.invokeModExport(mod.name, fill.read, [now.getTime(), now.getTimezoneOffset()]));
				} catch (error) {
					console.warn(`xtyle: the live source "${fill.name}" from "${manifest.name}" failed to read.`, error);
					return Number.NaN;
				}
			},
			{ owner: manifest.name },
		);
	}
	return fills.map((fill) => fill.name);
}

/** Take back every live source a mod loaded by {@link loadLiveSources} registered, restoring what each displaced. */
export function unloadLiveSources(name: string): string[] {
	return unregisterLiveSources(name);
}
