import { xtyleDefault } from "@xtyle/core/algorithms";
import { componentStyleSheet, componentsCss } from "./css/index.js";
import { derive } from "./index.js";
import { apply } from "./dom.js";
import { effectsCss, onEffectsChanged } from "./effects.js";
import { watchEffects } from "./fx.js";
import { placeSkinSheet, releaseSkinSheet } from "./css/skin.js";
import type { Algorithm, Knobs, TokenRegister } from "./types.js";

const COMPONENTS_ID = "xtyle-components";
const EFFECTS_ID = "xtyle-effects";

export interface InstallOptions {
	/** The derivation algorithm. Defaults to `xtyleDefault`. */
	algorithm?: Algorithm;
	/** The tokens to pin, which every other token derives from. Nothing is pinned by default. */
	constraints?: Record<string, string>;
	/** The algorithm's own dials, as `derive` takes them. */
	knobs?: Knobs;
	/**
	 * A register derived ahead of time, applied as given. No derivation runs, so `algorithm`,
	 * `constraints`, and `knobs` are not read and the color math stays out of the page: derive at build
	 * time, ship the register, install it here.
	 */
	register?: TokenRegister;
	/**
	 * Where the tokens land. Defaults to the document element. The sheets follow the target's root: a
	 * target inside a shadow root gets them in that root, because the document's sheets never reach it.
	 */
	target?: HTMLElement;
	/** Whether the component sheet lands in the target's root. Defaults on; off for a host that manages the sheet itself. */
	components?: boolean;
	/** Whether the effect layer's sheet lands in the target's root, which is what makes `data-fx` live. Defaults on. */
	effects?: boolean;
	/**
	 * Whether a `data-fx` spec's `?parameters` reach their elements on their own, by watching the target's
	 * root with `watchEffects`. Defaults on whenever `effects` is; off for a host that calls `applyEffect` itself.
	 */
	effectParams?: boolean;
}

/** Which of the two sheets {@link install} lands, for asking about one of them. */
export type InstalledSheet = "components" | "effects";

/** Which root {@link uninstall} and {@link installed} answer for: the one holding `target`, or the document. */
export interface InstallRootOptions {
	/** An element (or a document or shadow root) inside the root to act on. Defaults to the document. */
	target?: Node;
}

type InstallRoot = Document | ShadowRoot;

function isShadowRoot(node: Node): node is ShadowRoot {
	return typeof ShadowRoot !== "undefined" && node instanceof ShadowRoot;
}

function rootOf(target: Node | undefined): InstallRoot {
	if (!target) return document;
	if (target === document || isShadowRoot(target)) return target as InstallRoot;
	const root = target.getRootNode();
	return isShadowRoot(root) ? root : document;
}

function claims(mark: HTMLElement): number {
	const held = Number(mark.dataset.claims);
	return Number.isFinite(held) && held > 0 ? held : 1;
}

function addSheet(root: InstallRoot, id: string, sheet: CSSStyleSheet | null, css: () => string): void {
	const existing = root.getElementById(id);
	if (existing) {
		existing.dataset.claims = String(claims(existing) + 1);
		return;
	}
	const adopted = root.adoptedStyleSheets;
	const mark = document.createElement("style");
	mark.id = id;
	mark.dataset.claims = "1";
	if (sheet && Array.isArray(adopted) && !adopted.includes(sheet)) {
		root.adoptedStyleSheets = [...adopted, sheet];
		mark.dataset.adopted = "";
	} else {
		mark.textContent = css();
	}
	if (root === document) document.head.append(mark);
	else root.prepend(mark);
}

function removeSheet(root: InstallRoot, id: string, sheet: CSSStyleSheet | null): void {
	const mark = root.getElementById(id);
	if (!mark) return;
	const left = claims(mark) - 1;
	if (left > 0) {
		mark.dataset.claims = String(left);
		return;
	}
	if ("adopted" in mark.dataset && sheet && Array.isArray(root.adoptedStyleSheets)) {
		root.adoptedStyleSheets = root.adoptedStyleSheets.filter((each) => each !== sheet);
	}
	mark.remove();
}

const effectRoots = new Map<InstallRoot, (() => void) | null>();
let stopFollowing: (() => void) | null = null;

/**
 * Derives a theme (or takes one already derived), applies it, and lands the component and effect sheets
 * where the target can see them: the whole bootstrap in one call.
 *
 * The sheets are the half that is easy to miss. A shadow-rendering component adopts the component sheet
 * for itself, so a page with only `derive` + `apply` looks right until a light-DOM component
 * (`render: "light"` in its manifest) draws its structure with none of its rules, or a `data-fx` spec
 * does nothing. Nothing warns, because the rules are simply absent.
 *
 * Each sheet is added once per root however many callers install there, and each call takes a claim on
 * it that {@link uninstall} releases, so two apps sharing a root do not remove each other's rules. It does
 * not define the elements: import `@xtyle/core/elements` for that.
 *
 * @returns the applied register, or `null` with no document
 */
export function install(options: InstallOptions = {}): TokenRegister | null {
	if (typeof document === "undefined") return null;
	const register =
		options.register ??
		derive(options.algorithm ?? xtyleDefault, {
			...(options.constraints ? { constraints: options.constraints } : {}),
			...(options.knobs ? { knobs: options.knobs } : {}),
		});
	apply(register, options.target ? { target: options.target } : undefined);
	const root = rootOf(options.target);
	if (options.components !== false) addSheet(root, COMPONENTS_ID, componentStyleSheet(), () => componentsCss);
	if (options.effects !== false) {
		addSheet(root, EFFECTS_ID, null, () => effectsCss());
		refreshEffects();
		if (!stopFollowing) stopFollowing = onEffectsChanged(refreshEffects);
		const watching = effectRoots.get(root) ?? null;
		effectRoots.set(root, watching ?? (options.effectParams !== false ? watchEffects(root) : null));
	}
	placeSkinSheet(root);
	return register;
}

/**
 * Rewrite every installed effect sheet from the library as it stands now. An effect registered,
 * replaced, or unregistered after {@link install} already does this for itself; call it for a sheet
 * that went stale some other way. With no effect sheet installed it does nothing.
 */
export function refreshEffects(): void {
	if (typeof document === "undefined") return;
	for (const root of new Set<InstallRoot>([document, ...effectRoots.keys()])) {
		const mark = root.getElementById(EFFECTS_ID);
		if (mark && !("adopted" in mark.dataset)) mark.textContent = effectsCss();
	}
}

/**
 * Releases one {@link install}'s claim on the sheets in a root, taking each out when its last claim goes.
 * One call per install, against the same target; with nothing installed there it does nothing. The
 * tokens are `clear`'s to remove.
 */
export function uninstall(options: InstallRootOptions = {}): void {
	if (typeof document === "undefined") return;
	const root = rootOf(options.target);
	removeSheet(root, COMPONENTS_ID, componentStyleSheet());
	removeSheet(root, EFFECTS_ID, null);
	if (!root.getElementById(EFFECTS_ID) && effectRoots.has(root)) {
		effectRoots.get(root)?.();
		effectRoots.delete(root);
		if (effectRoots.size === 0) {
			stopFollowing?.();
			stopFollowing = null;
		}
	}
	if (isShadowRoot(root) && !root.getElementById(COMPONENTS_ID) && !root.getElementById(EFFECTS_ID)) {
		releaseSkinSheet(root);
	}
}

/** Whether either sheet is installed in a root, or whether the named one is. The root defaults to the document. */
export function installed(sheet?: InstalledSheet, options: InstallRootOptions = {}): boolean {
	if (typeof document === "undefined") return false;
	const root = rootOf(options.target);
	const components = root.getElementById(COMPONENTS_ID) !== null;
	const effects = root.getElementById(EFFECTS_ID) !== null;
	if (sheet === "components") return components;
	if (sheet === "effects") return effects;
	return components || effects;
}
