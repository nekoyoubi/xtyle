import type { Algorithm } from "@xtyle/core";

export { derive, deriveTraced, invertedOptions, invertBgFg, cssToHex, schemeOf, migratedTarget } from "@xtyle/core";
export type {
	AccentStrategy,
	Algorithm,
	AlgorithmDeclarations,
	AnchorSeed,
	Constraints,
	Density,
	DeriveOptions,
	DeriveTrace,
	FontStacks,
	Invariant,
	InvariantContext,
	InvariantResult,
	KnobKind,
	KnobOption,
	KnobSpec,
	Knobs,
	Pass,
	PassContext,
	Scheme,
	Seeds,
	TokenCategories,
	TokenCategory,
	TokenLineageNode,
	TokenName,
	TokenRegister,
	TraceSnapshot,
} from "@xtyle/core";

export declare const xtyleDefault: Algorithm;
export declare const xtyleHc: Algorithm;
export declare const xtyleQuiet: Algorithm;
export declare const xtyleLoud: Algorithm;
export declare const nxiNite: Algorithm;
export declare const bakedAlgorithms: Record<string, Algorithm>;
export declare function getAlgorithm(id: string): Algorithm;
