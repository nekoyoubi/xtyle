import { makeXtyleAlgorithm, toPreset } from "@xtyle/core/authoring";
import type { Algorithm } from "../types.js";
import { spec } from "../../../../algorithms/xtyle-loud/src/preset.js";

/** The loud algorithm, compiled natively. */
export const xtyleLoud: Algorithm = makeXtyleAlgorithm(toPreset(spec));
