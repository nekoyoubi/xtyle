import { getAlgorithm } from "./derive.js";
import type { Algorithm } from "./types.js";

export { derive, deriveTraced, xtyleDefault, xtyleHc, xtyleQuiet, xtyleLoud, nxiNite, bakedAlgorithms, getAlgorithm } from "./derive.js";
export { emit, emitCss, emitJson } from "@xtyle/core";

import { resolveBundledAlgorithm, snapshotBundledAlgorithm } from "@xtyle/core/host/bundle";

export {
	resolveBundledAlgorithm as resolveAlgorithm,
	snapshotBundledAlgorithm as snapshotAlgorithm,
};

/**
 * The synchronous accessor a caller reaches for instead of `getAlgorithm` to make the canonical
 * sandboxed mod the thing that derives. Returns the resolved hosted mod once its cache is warm; on
 * the cold first call it kicks off the hosted resolve and returns the byte-identical baked oracle to
 * bridge the async load, so a synchronous path (a framework reactive computation, a first paint) is
 * canonical from the next call on with no await. Baked and hosted derive identically, so the handover
 * is invisible. An unknown id throws, same as `getAlgorithm`.
 */
const warnedResolveFailures = new Set<string>();

export function hostedAlgorithm(id: string): Algorithm {
	const snapshot = snapshotBundledAlgorithm(id);
	if (snapshot) return snapshot;
	const baked = getAlgorithm(id);
	void resolveBundledAlgorithm(id).catch((error) => {
		if (warnedResolveFailures.has(id)) return;
		warnedResolveFailures.add(id);
		console.warn(`xtyle: hosted mod "${id}" failed to resolve; deriving through the baked oracle.`, error);
	});
	return baked;
}
