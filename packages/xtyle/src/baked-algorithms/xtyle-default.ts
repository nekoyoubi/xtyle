import { makeXtyleAlgorithm, toPreset } from "@xtyle/core/authoring";
import type { Algorithm } from "../types.js";
import { spec } from "../../../../algorithms/xtyle-default/src/preset.js";

/** The neutral default algorithm, compiled natively. */
export const xtyleDefault: Algorithm = makeXtyleAlgorithm(toPreset(spec));
