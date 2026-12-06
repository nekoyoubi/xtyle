import { makeXtylePipelineAlgorithm, toPreset } from "@xtyle/core/authoring";
import type { Algorithm } from "../types.js";
import { spec } from "../../../../algorithms/nxi-nite/src/preset.js";
import { nxiNitePasses } from "../../../../algorithms/nxi-nite/src/passes.js";

/** The nxi nite algorithm, compiled natively. */
export const nxiNite: Algorithm = makeXtylePipelineAlgorithm(toPreset(spec), nxiNitePasses);
