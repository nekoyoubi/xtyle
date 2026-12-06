import type { Algorithm } from "@xtyle/core";

export { xtyleDefault, xtyleHc, xtyleQuiet, xtyleLoud, nxiNite, bakedAlgorithms, getAlgorithm, derive, deriveTraced } from "@xtyle/core/derive";

// INFO: resolveAlgorithm loads the shipped mod via the zero-authority sandbox; snapshotAlgorithm returns it once
// resolve settles, else null; getAlgorithm is the synchronous baked fallback.
export declare function resolveAlgorithm(id: string): Promise<Algorithm>;
export declare function snapshotAlgorithm(id: string): Algorithm | null;

// INFO: returns the sandboxed mod once resolveAlgorithm(id) has warmed, and the synchronous baked oracle until then.
export declare function hostedAlgorithm(id: string): Algorithm;

export { emit, emitCss, emitJson } from "@xtyle/core";
