import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { assetMime, encodeBase64, readThemeAsset } from "../theme-assets.js";
import type { ThemeFontFace, ThemeFontSource } from "../theme-fonts.js";
import type { ThemeFrame, ThemeFrameParams, ThemeFrames } from "../theme-frames.js";

interface InlineScope {
	dir: string;
	binaries: boolean;
}

function inlined(src: string, scope: InlineScope): string {
	if (readThemeAsset(src).kind !== "file") return src;
	const path = resolve(scope.dir, src.replace(/[?#].*$/, ""));
	if (!existsSync(path) || !statSync(path).isFile()) return src;
	const mime = assetMime(path);
	if (mime === "image/svg+xml") return readFileSync(path, "utf8");
	return scope.binaries ? `data:${mime};base64,${encodeBase64(readFileSync(path))}` : src;
}

function inlinedSource(source: ThemeFontSource, scope: InlineScope): ThemeFontSource {
	if (typeof source === "string") return inlined(source, scope);
	if ("url" in source) return { ...source, url: inlined(source.url, scope) };
	return source;
}

function inlinedArt<T extends ThemeFrameParams>(art: T, scope: InlineScope): T {
	return typeof art.src === "string" && art.src ? { ...art, src: inlined(art.src, scope) } : art;
}

/** Options for {@link inlineThemeAssets}. */
export interface InlineAssetsOptions {
	/** Carry font and raster files inline too. Defaults to `true`; `false` leaves them as relative paths for the target to reference. */
	binaries?: boolean;
}

/**
 * A theme's fonts and frames with the relative files they name read off disk and carried inline, resolved against
 * the theme file's own directory, so an emitted resource works without the files beside it. SVG art is always read in,
 * since a frame's `tint` is baked into the drawing; font and raster files are read in unless `binaries` is false. A
 * file that isn't there keeps its relative path.
 */
export function inlineThemeAssets(
	bundle: { fonts?: readonly ThemeFontFace[]; frames?: ThemeFrames },
	themePath: string,
	options: InlineAssetsOptions = {},
): { fonts?: ThemeFontFace[]; frames?: ThemeFrames } {
	const scope: InlineScope = { dir: dirname(resolve(themePath)), binaries: options.binaries ?? true };
	const fonts = bundle.fonts?.map((face) => ({ ...face, src: Array.isArray(face.src) ? face.src.map((each) => inlinedSource(each, scope)) : inlinedSource(face.src, scope) }));
	const frames = bundle.frames
		? Object.fromEntries(
				Object.entries(bundle.frames).map(([name, frame]: [string, ThemeFrame]) => [
					name,
					{
						...inlinedArt(frame, scope),
						...(frame.states ? { states: Object.fromEntries(Object.entries(frame.states).map(([state, art]) => [state, typeof art === "string" || !art ? art : inlinedArt(art, scope)])) } : {}),
					},
				]),
			)
		: undefined;
	return { ...(fonts ? { fonts } : {}), ...(frames ? { frames } : {}) };
}
