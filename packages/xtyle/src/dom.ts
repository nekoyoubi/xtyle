import { schemeOf } from "./color.js";
import { emitCss } from "./emit/index.js";
import type { EmitOptions, TokenRegister } from "./types.js";
import { registerEffect, unregisterEffects, type EffectDefinition } from "./effects.js";
import { registerSkin, unregisterSkin } from "./css/skin.js";
import { registerFonts, unregisterFonts, type FontLoadFailure, type ThemeFontFace } from "./theme-fonts.js";
import { frameSkin } from "./theme-frames.js";
import { registerFrames, unregisterFrames, type ThemeFrames } from "./frames/theme.js";

export { focusableIn, activeLeaf } from "./focus.js";
export { resolveColor } from "./resolve-color.js";
export { fitText } from "./fit-text.js";
export type { FitTextOptions, FitTextHandle, FitResult, FitFallback, FitFallbackContext } from "./fit-text.js";
export { registerSkin, unregisterSkin, listSkins, skinStyleSheet } from "./css/skin.js";
export type { SkinOptions } from "./css/skin.js";
export { registerFonts, unregisterFonts, registeredFonts, fontSourceText } from "./theme-fonts.js";
export type { ThemeFontFace, ThemeFontSource, FontOptions, FontLoadFailure } from "./theme-fonts.js";
export { frameSkin, FRAME_TARGETS, FRAME_WEARERS } from "./theme-frames.js";
export { FRAME_STATES, registerFrames, unregisterFrames, getFrame, frameForTarget, listFrames, onFramesChanged } from "./frames/theme.js";
export type { FrameSkinOptions, FrameTargetComponent } from "./theme-frames.js";
export type { ThemeFrame, ThemeFrames, ThemeFrameParams, FrameState, WornFrame } from "./frames/theme.js";

export interface ApplyOptions {
	target?: HTMLElement;
	persistKey?: string;
	/** Theme the target's scrollbars. On by default, matching `emitCss`; see `EmitOptions`. */
	scrollbars?: boolean;
}

/**
 * Fired on `document` after a theme is applied to any target (`:root` or a scoped subtree). Elements
 * that bake colors from the live cascade (the charts, the ramps) listen for it and re-resolve, so a
 * theme swap under an already-mounted element recolors it instead of leaving it frozen on the palette
 * it read at mount. Each listener re-reads its own cascade, so a scoped apply colors only its subtree.
 */
export const THEME_APPLY_EVENT = "xtyle:theme-apply";

function normalize(name: string): string {
	return name.startsWith("--") ? name : `--${name}`;
}

export function apply(register: TokenRegister, opts: ApplyOptions = {}): void {
	const target = opts.target ?? document.documentElement;
	for (const [name, value] of Object.entries(register)) {
		target.style.setProperty(normalize(name), value);
	}
	const bg = register["--bg-0"] ?? register["bg-0"];
	if (bg) target.style.colorScheme = schemeOf(bg);
	if (opts.scrollbars !== false && register["--scrollbar-thumb"] && register["--scrollbar-track"]) {
		target.style.scrollbarColor = `${register["--scrollbar-thumb"]} ${register["--scrollbar-track"]}`;
	}
	if (opts.persistKey) persist(opts.persistKey, register);
	if (typeof document !== "undefined") {
		document.dispatchEvent(new CustomEvent(THEME_APPLY_EVENT, { detail: { target } }));
	}
}

export function clear(register: TokenRegister, target: HTMLElement = document.documentElement): void {
	for (const name of Object.keys(register)) {
		target.style.removeProperty(normalize(name));
	}
	target.style.colorScheme = "";
	target.style.scrollbarColor = "";
}

export function toStyleSheet(register: TokenRegister, opts?: EmitOptions): string {
	return emitCss(register, opts);
}

/**
 * Everything a theme brings besides the algorithm: its tokens, the faces those tokens name, the CSS
 * that reaches inside components, and its effects. An `XtyleThemeFile` is one of these.
 */
export interface ThemeBundle {
	tokens?: TokenRegister;
	fonts?: ThemeFontFace[];
	skin?: string;
	effects?: EffectDefinition[];
	/** Frames by name: worn by the components a frame targets and by any wearing it through `frame="name"`, a `slice` frame drawn through the skin (see `frameSkin`) and a procedural one per instance. */
	frames?: ThemeFrames;
}

/** Options for {@link applyTheme}. */
export interface ApplyThemeOptions extends ApplyOptions {
	/** Who the theme belongs to. Applying another theme under the same owner replaces this one whole:
	 * its fonts, skin, effects, and any token the new theme doesn't set. Defaults to `"theme"`. */
	owner?: string;
	/** What the theme's relative font URLs resolve against: the theme's own URL, typically. */
	base?: string | URL;
}

const appliedThemes = new Map<string, { register: TokenRegister; target: HTMLElement }>();

/**
 * Apply a whole theme: load its faces, then register its effects and skin and apply its tokens, so
 * nothing is drawn in a fallback face while the theme's fonts are still on their way. A theme applied
 * under an owner that already holds one replaces it, the outgoing theme's effects handing back
 * whatever they displaced. The promise resolves with any face that failed to load.
 */
export async function applyTheme(theme: ThemeBundle, options: ApplyThemeOptions = {}): Promise<FontLoadFailure[]> {
	const owner = options.owner ?? "theme";
	const failures = theme.fonts?.length ? await registerFonts(theme.fonts, { owner, base: options.base }) : [];
	if (!theme.fonts?.length) unregisterFonts(owner);
	unregisterEffects(owner);
	for (const effect of theme.effects ?? []) registerEffect(effect, { owner });
	unregisterFrames(owner);
	if (theme.frames) registerFrames(theme.frames, { owner, base: options.base });
	const skin = [theme.frames ? frameSkin(theme.frames, { tokens: theme.tokens, base: options.base }) : "", theme.skin ?? ""].filter(Boolean).join("\n");
	if (skin) registerSkin(skin, { owner });
	else unregisterSkin(owner);
	const target = options.target ?? document.documentElement;
	const previous = appliedThemes.get(owner);
	const register = theme.tokens ?? {};
	if (previous) {
		const stale = Object.fromEntries(Object.entries(previous.register).filter(([name]) => previous.target !== target || !(name in register)));
		clearTokens(stale, previous.target);
	}
	appliedThemes.set(owner, { register, target });
	apply(register, options);
	return failures;
}

/** Take back everything {@link applyTheme} applied under an owner: tokens, fonts, skin, effects, and frames. */
export function removeTheme(owner = "theme"): void {
	const previous = appliedThemes.get(owner);
	if (previous) clear(previous.register, previous.target);
	appliedThemes.delete(owner);
	unregisterFonts(owner);
	unregisterSkin(owner);
	unregisterEffects(owner);
	unregisterFrames(owner);
}

function clearTokens(register: TokenRegister, target: HTMLElement): void {
	for (const name of Object.keys(register)) target.style.removeProperty(normalize(name));
}

export function persist(key: string, register: TokenRegister): void {
	localStorage.setItem(key, JSON.stringify(register));
}

export function restore(key: string, opts: ApplyOptions = {}): TokenRegister | null {
	const raw = localStorage.getItem(key);
	if (!raw) return null;
	const register = JSON.parse(raw) as TokenRegister;
	apply(register, opts);
	return register;
}
