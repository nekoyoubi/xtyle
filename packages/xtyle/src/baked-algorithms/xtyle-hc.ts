import { makeXtyleAlgorithm, toPreset } from "@xtyle/core/authoring";
import type { Algorithm } from "../types.js";
import { spec } from "../../../../algorithms/xtyle-hc/src/preset.js";

/** The high-contrast algorithm, compiled natively. */
export const xtyleHc: Algorithm = makeXtyleAlgorithm(toPreset(spec));
