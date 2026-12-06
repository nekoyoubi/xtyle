const DEFAULT_OWNER = "default";

/** One source a face can load from: a URL with an optional `format()` hint, or an installed face by name. */
export type ThemeFontSource = string | { url: string; format?: string } | { local: string };

/**
 * One `@font-face` a theme brings. The descriptors are the ones `FontFace` takes, so a pixel face can
 * carry its own metrics (`sizeAdjust: "200%"`, `lineGapOverride: "0%"`) rather than every `--text-*`
 * token being bent to fit it.
 */
export interface ThemeFontFace {
	/** The family name the theme's `--font-*` tokens name. */
	family: string;
	/** Where the face loads from, in preference order. A relative URL resolves against the `base` it was registered with. */
	src: ThemeFontSource | ThemeFontSource[];
	weight?: string;
	style?: string;
	stretch?: string;
	display?: FontDisplay;
	unicodeRange?: string;
	featureSettings?: string;
	sizeAdjust?: string;
	ascentOverride?: string;
	descentOverride?: string;
	lineGapOverride?: string;
}

/** Options for {@link registerFonts}. */
export interface FontOptions {
	/** Who the faces belong to. A second registration under the same owner replaces the first, and
	 * {@link unregisterFonts} takes them back out. Defaults to `"default"`. */
	owner?: string;
	/** What a relative `src` URL resolves against: the theme's own URL, typically. Defaults to the document's base. */
	base?: string | URL;
}

/** A face that failed to load, and why. */
export interface FontLoadFailure {
	family: string;
	error: unknown;
}

const owned = new Map<string, FontFace[]>();

function quote(value: string): string {
	return `"${value.replace(/[\\"]/g, "\\$&").replace(/[\n\r\f]/g, "")}"`;
}

function resolveUrl(url: string, base: string | URL | undefined): string {
	const fallback = typeof document !== "undefined" ? document.baseURI : undefined;
	try {
		return new URL(url, base ?? fallback).href;
	} catch {
		return url;
	}
}

/** The `src` of a face as the `FontFace` constructor takes it, with relative URLs resolved. */
export function fontSourceText(src: ThemeFontFace["src"], base?: string | URL): string {
	const list = Array.isArray(src) ? src : [src];
	return list
		.map((each) => {
			if (typeof each === "string") return `url(${quote(resolveUrl(each, base))})`;
			if ("local" in each) return `local(${quote(each.local)})`;
			const format = each.format ? ` format(${quote(each.format)})` : "";
			return `url(${quote(resolveUrl(each.url, base))})${format}`;
		})
		.join(", ");
}

function descriptorsOf(face: ThemeFontFace): FontFaceDescriptors {
	const descriptors: Record<string, string> = {};
	const keys = ["weight", "style", "stretch", "display", "unicodeRange", "featureSettings", "sizeAdjust", "ascentOverride", "descentOverride", "lineGapOverride"] as const;
	for (const key of keys) {
		const value = face[key];
		if (value !== undefined) descriptors[key] = value;
	}
	return descriptors as FontFaceDescriptors;
}

function fontSet(): FontFaceSet | null {
	if (typeof document === "undefined" || typeof FontFace === "undefined" || !document.fonts) return null;
	return document.fonts;
}

/**
 * Bring a theme's faces into the document and load them. The promise settles once every face has
 * either loaded or failed, so a theme can wait on it and apply its tokens with nothing drawn in a
 * fallback face first. A face that fails is reported in the result and left out of the document
 * rather than rejecting the whole set, since the theme's fallback stack still renders.
 *
 * Registering under an owner that already holds faces swaps them: the old faces leave the document
 * once the new ones have settled, so text never drops to a fallback between the two.
 */
export async function registerFonts(faces: ThemeFontFace[], options: FontOptions = {}): Promise<FontLoadFailure[]> {
	const owner = options.owner ?? DEFAULT_OWNER;
	const set = fontSet();
	if (!set) return [];
	const created = faces.map((face) => ({ face, font: new FontFace(face.family, fontSourceText(face.src, options.base), descriptorsOf(face)) }));
	for (const { font } of created) set.add(font);
	const failures: FontLoadFailure[] = [];
	await Promise.all(
		created.map(async ({ face, font }) => {
			try {
				await font.load();
			} catch (error) {
				set.delete(font);
				failures.push({ family: face.family, error });
			}
		}),
	);
	const previous = owned.get(owner) ?? [];
	for (const font of previous) set.delete(font);
	owned.set(
		owner,
		created.map(({ font }) => font).filter((font) => font.status !== "error"),
	);
	return failures;
}

/** Take an owner's faces back out of the document. With nothing registered under the owner it does nothing. */
export function unregisterFonts(owner: string = DEFAULT_OWNER): void {
	const fonts = owned.get(owner);
	if (!fonts) return;
	owned.delete(owner);
	const set = fontSet();
	if (set) for (const font of fonts) set.delete(font);
}

/** The faces registered under an owner, as `FontFace` objects. */
export function registeredFonts(owner: string = DEFAULT_OWNER): FontFace[] {
	return [...(owned.get(owner) ?? [])];
}
