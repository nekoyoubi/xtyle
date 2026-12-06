import type { Algorithm } from "./types.js";
import { xtyleDefault } from "./baked-algorithms/xtyle-default.js";
import { xtyleHc } from "./baked-algorithms/xtyle-hc.js";
import { xtyleQuiet } from "./baked-algorithms/xtyle-quiet.js";
import { xtyleLoud } from "./baked-algorithms/xtyle-loud.js";
import { nxiNite } from "./baked-algorithms/nxi-nite.js";

export { derive, deriveTraced, invertedOptions, invertBgFg } from "./derivation.js";
export { cssToHex, schemeOf } from "./color.js";
export { migratedTarget } from "./theme-file.js";
export { xtyleDefault, xtyleHc, xtyleQuiet, xtyleLoud, nxiNite };

/**
 * The baked oracle: the blessed algorithms compiled natively, keyed by id. Not the set of algorithms
 * that *exist* — that is whatever is installed, and the host discovers it by scanning. This is the
 * subset that ships a native twin of its mod, kept byte-identical to it, so a caller can derive
 * synchronously and the suite has something to prove the sandboxed mod against.
 */
export const bakedAlgorithms: Record<string, Algorithm> = {
	"xtyle-default": xtyleDefault,
	"xtyle-hc": xtyleHc,
	"xtyle-quiet": xtyleQuiet,
	"xtyle-loud": xtyleLoud,
	"nxi-nite": nxiNite,
};

/** The baked twin of an algorithm. Throws for any algorithm that has none — most do not; see {@link bakedAlgorithms}. */
export function getAlgorithm(id: string): Algorithm {
	const algorithm = bakedAlgorithms[id];
	if (!algorithm) {
		throw new Error(
			`xtyle: no baked algorithm "${id}" (baked: ${Object.keys(bakedAlgorithms).join(", ")})`,
		);
	}
	return algorithm;
}
