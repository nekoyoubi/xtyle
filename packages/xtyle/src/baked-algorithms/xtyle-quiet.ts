import { makeXtyleAlgorithm, toPreset } from "@xtyle/core/authoring";
import type { Algorithm } from "../types.js";
import { spec } from "../../../../algorithms/xtyle-quiet/src/preset.js";

/** The quiet algorithm, compiled natively. */
export const xtyleQuiet: Algorithm = makeXtyleAlgorithm(toPreset(spec));
