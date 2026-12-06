import type { XriptInitOptions } from "@xriptjs/runtime";

/** A QuickJS build the sandbox can run on — one of the `@jitl/quickjs-*` variant packages. */
export type SandboxVariant = NonNullable<XriptInitOptions["variant"]>;

let variant: SandboxVariant | undefined;
let claimed = false;

/**
 * Run the sandbox on a QuickJS build of your choosing, rather than the one the xript runtime picks.
 *
 * Components render their chrome through a sandboxed fragment runtime, and algorithms derive in one
 * too. In a browser the runtime defaults to a `singlefile-*` build that carries its wasm inline, so
 * no bundler has a separate asset to lose; Node gets the `wasmfile-*` builds. Hand xtyle a different
 * build when the trade suits you better: a `wasmfile-*` build is smaller and caches on its own, but
 * its wasm has to survive whatever your bundler does to module locations.
 *
 * ```ts
 * import { setSandboxVariant } from "@xtyle/core";
 * import variant from "@jitl/quickjs-wasmfile-release-sync";
 *
 * setSandboxVariant(variant);
 * ```
 *
 * Install the variant at the version the runtime pins (`QUICKJS_CORE_VERSION` from
 * `@xriptjs/runtime`); a mismatch throws `QuickJSVariantMismatchError` naming the version to install.
 *
 * Call it before anything renders — a fill loading or an algorithm deriving builds the runtime, and
 * the build is what reads this.
 *
 * @throws if a runtime has already been built, since the variant it is running on cannot be
 * swapped underneath it and a call that silently did nothing would be worse than one that says so.
 */
export function setSandboxVariant(next: SandboxVariant): void {
	if (claimed) {
		throw new Error(
			"xtyle: setSandboxVariant was called after the sandbox started; a running runtime cannot " +
				"change the QuickJS build underneath it. Call it before the first component renders or " +
				"the first theme derives.",
		);
	}
	variant = next;
}

/** Drop back to the default QuickJS build. Has no effect on a runtime already built. */
export function resetSandboxVariant(): void {
	variant = undefined;
	claimed = false;
}

/**
 * The options every `initXript` call in this package goes through, so one configured variant reaches
 * the component runtime and the algorithm host alike. Reading them is what claims the choice.
 */
export function sandboxInitOptions(): XriptInitOptions {
	claimed = true;
	return variant ? { variant } : {};
}
