import { cssToHex } from "./color.js";
import { frameInsets } from "./frames/builtins.js";
import { frameTarget, themeFrameKind, themeFrameParams, type FrameState, type ThemeFrame, type ThemeFrameParams, type ThemeFrames } from "./frames/theme.js";
import type { FrameInsets } from "./frames/types.js";
import { ninePatchFrameStyle, ninePatchNaturalSize, ninePatchSource } from "./markup/nine-patch.js";
import { rasterInfo, readThemeAsset } from "./theme-assets.js";
import type { TokenRegister } from "./types.js";

export { FRAME_STATES, type FrameState, type ThemeFrame, type ThemeFrameParams, type ThemeFrames } from "./frames/theme.js";

/** The components a theme frame can target, each also taking a state (`button:hover`). `field` and `overlay` reach a family at once. */
export const FRAME_TARGETS = ["button", "panel", "card", "dialog", "field", "menu", "popover", "tooltip", "command-palette", "overlay"] as const;
export type FrameTargetComponent = (typeof FRAME_TARGETS)[number];

/** The components that wear a frame by name through their `frame` attribute, procedural kinds included. */
export const FRAME_WEARERS = ["button", "panel", "card", "dialog"] as const;

/** How the edges and center of sliced art cover their run, across and down. */
export type SliceRepeat = "stretch" | "repeat" | "round" | "space";

/** Sliced art resolved for drawing: the source with any tint baked in, and the cuts, padding, and reach in pixels. */
export interface SliceArt {
	src: string;
	/** The cuts as the frame wrote them, for CSS, which reads percentages and art pixels itself. */
	sliceText: string;
	/** The cuts in the art's own pixels, top, right, bottom, left; null when a percentage cut meets art of unknown size. */
	slice: FrameInsets | null;
	repeat: readonly [across: SliceRepeat, down: SliceRepeat];
	fill: boolean;
	/** The padding that holds content clear of the art, or null to keep the surface's own. */
	inset: FrameInsets | null;
	outset: FrameInsets;
	/** How thick the drawn edges are, in pixels, or null to draw them at the slice's own size. */
	width: FrameInsets | null;
}

const REPEATS: readonly SliceRepeat[] = ["stretch", "repeat", "round", "space"];

function repeatPair(value: unknown): readonly [SliceRepeat, SliceRepeat] {
	const words = String(value ?? "stretch").trim().split(/\s+/);
	const read = (word: string | undefined): SliceRepeat => (REPEATS.includes(word as SliceRepeat) ? (word as SliceRepeat) : "stretch");
	const across = read(words[0]);
	return [across, words[1] ? read(words[1]) : across];
}

function edgesText(value: unknown): string | null {
	if (typeof value === "number") return String(value);
	if (Array.isArray(value)) return value.join(" ");
	return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function artSize(src: string): { width: number; height: number } | null {
	const asset = readThemeAsset(src);
	if (asset.kind === "svg") return ninePatchNaturalSize(asset.svg);
	if (asset.kind === "bytes") {
		const info = rasterInfo(asset.bytes);
		return info ? { width: info.width, height: info.height } : null;
	}
	return null;
}

function sliceInsets(text: string, size: { width: number; height: number } | null): FrameInsets | null {
	const parts = text.trim().split(/\s+/).filter(Boolean);
	if (parts.length < 1 || parts.length > 4) return null;
	const [top, right = top, bottom = top, left = right] = parts as [string, string?, string?, string?];
	const read = (part: string, extent: number | undefined): number | null => {
		if (/^-?[\d.]+%$/.test(part)) return extent === undefined ? null : (Number.parseFloat(part) / 100) * extent;
		return /^-?[\d.]+(px)?$/.test(part) ? Number.parseFloat(part) : null;
	};
	const sides = [read(top, size?.height), read(right, size?.width), read(bottom, size?.height), read(left, size?.width)];
	return sides.every((side): side is number => side !== null && Number.isFinite(side)) ? (sides as unknown as FrameInsets) : null;
}

/** A tint as a six-digit hex color, its token or `var()` reference read from the register. Null when it names nothing. */
export function resolveTint(tint: string, tokens: TokenRegister): string | null {
	let value = tint.trim();
	if (/^[a-z][\w-]*$/i.test(value) && !/^(none|transparent|currentcolor)$/i.test(value) && tokens[`--${value}`] !== undefined) value = `--${value}`;
	for (let depth = 0; depth < 8; depth++) {
		const reference = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(value);
		const name = reference?.[1] ?? (/^--[\w-]+$/.test(value) ? value : null);
		if (!name) break;
		const next = tokens[name] ?? reference?.[2];
		if (next === undefined) return null;
		value = next.trim();
	}
	try {
		const hex = cssToHex(value);
		return /^#[0-9a-f]{6}/i.test(hex) ? hex.slice(0, 7) : null;
	} catch {
		return null;
	}
}

const UNPAINTED = /^(none|transparent|inherit|url\(.*)$/i;

/** SVG art recolored to one color: every painted fill, stroke and stop takes it, and nothing's opacity changes. */
export function tintSvg(svg: string, color: string): string {
	const attributes = svg.replace(/\b(fill|stroke|stop-color|flood-color)(\s*=\s*)(["'])(.*?)\3/g, (whole, name: string, equals: string, quote: string, value: string) =>
		UNPAINTED.test(value.trim()) ? whole : `${name}${equals}${quote}${color}${quote}`,
	);
	const styled = attributes.replace(/\b(fill|stroke|stop-color|flood-color)(\s*:\s*)([^;"'}]+)/g, (whole, name: string, colon: string, value: string) =>
		UNPAINTED.test(value.trim()) ? whole : `${name}${colon}${color}`,
	);
	return styled.replace(/<svg\b([^>]*)>/, (whole, rest: string) => {
		const fill = /\sfill\s*=/.test(rest) ? "" : ` fill="${color}"`;
		const current = /\scolor\s*=/.test(rest) ? "" : ` color="${color}"`;
		return `<svg${rest}${fill}${current}>`;
	});
}

/**
 * A `slice` frame's parameters resolved for drawing: the pack's CSS-style strings (`"30"`, `"8 20"`,
 * `"stretch repeat"`) and xtyle's numbers and tuples alike, a `tint` baked into SVG art from the register so the
 * web and Godot draw the same picture. Null when there is no art.
 */
export function resolveSliceArt(params: ThemeFrameParams, tokens: TokenRegister): SliceArt | null {
	const src = typeof params.src === "string" ? params.src.trim() : "";
	if (!src) return null;
	const tint = typeof params.tint === "string" && params.tint.trim() !== "" && params.tint.trim() !== "none" ? resolveTint(params.tint, tokens) : null;
	const asset = readThemeAsset(src);
	const sliceText = edgesText(params.slice) ?? "33.333%";
	return {
		src: tint && asset.kind === "svg" ? tintSvg(asset.svg, tint) : src,
		sliceText,
		slice: sliceInsets(sliceText, artSize(src)),
		repeat: repeatPair(params.repeat),
		fill: params.fill === true,
		inset: frameInsets(params.inset),
		outset: frameInsets(params.outset) ?? [0, 0, 0, 0],
		width: params.width === undefined || params.width === "auto" ? null : frameInsets(params.width),
	};
}

interface TargetSelectors {
	surface: readonly string[];
	states: Partial<Record<FrameState, readonly string[]>>;
	quiet?: readonly string[];
	flat?: boolean;
}

function stateSelectors(surface: string): Partial<Record<FrameState, readonly string[]>> {
	return {
		hover: [`${surface}:hover`],
		pressed: [`${surface}:active`, `${surface}[aria-pressed="true"]`],
		focus: [`${surface}:focus-visible`],
		disabled: [`${surface}:disabled`, `${surface}[aria-disabled="true"]`],
	};
}

const FIELDS = [".xtyle-field__control", ".xtyle-select__field", ".xtyle-textarea__control", ".xtyle-combobox__control"];
const OVERLAYS = [".xtyle-menu__popup", ".xtyle-popover__panel", ".xtyle-tooltip__content", ".xtyle-command-palette"];

const TARGET_SELECTORS: Record<FrameTargetComponent, TargetSelectors> = {
	button: { surface: [".xtyle-button--solid"], states: stateSelectors(".xtyle-button--solid"), quiet: [".xtyle-button--solid::after"] },
	panel: { surface: [".xtyle-panel"], states: {}, flat: true },
	card: { surface: [".xtyle-card"], states: stateSelectors(".xtyle-card--interactive"), flat: true },
	dialog: { surface: [".xtyle-dialog"], states: {}, flat: true },
	field: {
		surface: FIELDS,
		states: {
			hover: FIELDS.map((each) => `${each}:hover`),
			focus: [".xtyle-field__control:focus-within", ".xtyle-select__field:focus-visible", ".xtyle-textarea__control:focus-visible", ".xtyle-combobox__control:focus-within"],
			disabled: [".xtyle-select__field:disabled", ".xtyle-textarea__control:disabled", ".xtyle-field__control:has(:disabled)", ".xtyle-combobox__control:has(:disabled)"],
		},
	},
	menu: { surface: [OVERLAYS[0]!], states: {}, flat: true },
	popover: { surface: [OVERLAYS[1]!], states: {}, flat: true },
	tooltip: { surface: [OVERLAYS[2]!], states: {}, flat: true },
	"command-palette": { surface: [OVERLAYS[3]!], states: {}, flat: true },
	overlay: { surface: [".xtyle-dialog", ...OVERLAYS], states: {}, flat: true },
};

const WEARER_SURFACES: Record<(typeof FRAME_WEARERS)[number], { tag: string; surface: string; quiet?: string }> = {
	button: { tag: "xtyle-button", surface: ".xtyle-button", quiet: ".xtyle-button::after" },
	panel: { tag: "xtyle-panel", surface: ".xtyle-panel" },
	card: { tag: "xtyle-card", surface: ".xtyle-card" },
	dialog: { tag: "xtyle-dialog", surface: ".xtyle-dialog" },
};

function weighted(selector: string): string {
	const head = /^\.[\w-]+/.exec(selector)?.[0] ?? "";
	return `${head}${head}${selector}`;
}

function px(edges: FrameInsets): string {
	return edges.map((edge) => (edge === 0 ? "0" : `${edge}px`)).join(" ");
}

function resolveSrc(src: string, base: string | URL | undefined): string {
	const asset = readThemeAsset(src);
	if (asset.kind !== "file" || base === undefined) return src;
	try {
		return new URL(src, base).href;
	} catch {
		return src;
	}
}

function artDeclarations(art: SliceArt, base: string | URL | undefined): string {
	const frame = ninePatchFrameStyle({
		source: ninePatchSource(resolveSrc(art.src, base)),
		slice: art.sliceText,
		width: art.width ? px(art.width) : art.slice ? px(art.slice) : "auto",
		outset: px(art.outset),
		repeat: art.repeat[0] === art.repeat[1] ? art.repeat[0] : art.repeat.join(" "),
		fill: art.fill,
	});
	return `${frame ?? ""}${art.inset ? ` padding: ${px(art.inset)};` : ""}`;
}

/** Options for {@link frameSkin}. */
export interface FrameSkinOptions {
	/** The register a frame's `tint` is read from. */
	tokens?: TokenRegister;
	/** What a relative `src` resolves against: the theme's own URL, typically. */
	base?: string | URL;
}

function stateParams(frames: ThemeFrames, frame: ThemeFrame, state: FrameState): ThemeFrameParams | null {
	const own = frame.states?.[state];
	if (typeof own === "string") {
		const named = frames[own];
		return named && themeFrameKind(named) === "slice" ? themeFrameParams(named) : null;
	}
	return own && typeof own === "object" ? { ...themeFrameParams(frame), ...own } : null;
}

function bare(flat: boolean | undefined): string {
	return `background: none; border-color: transparent;${flat ? " box-shadow: none;" : ""}`;
}

function attributeScopes(tag: string, name: string, selector: string): string[] {
	const value = JSON.stringify(name);
	return [`:host([frame=${value}]) ${weighted(selector)}`, `${tag}[frame=${value}] ${weighted(selector)}`];
}

/**
 * The CSS that draws a theme's `slice` frames as `border-image` over the surfaces they dress, replacing each
 * surface's fill and border the way Godot's `StyleBoxTexture` does, so a theme reads the same in both:
 *
 * - wherever a frame's `targets` say (`"button"`, `"button:hover"`, `"panel"`, `"field"`, `"overlay"`, …);
 * - on any `Button`, `Panel`, `Card` or `Dialog` wearing it by name (`frame="name"`), its `states` drawing the
 *   button's hover, press, focus and disabled art.
 *
 * Procedural kinds are drawn per instance by the components themselves, so they write no CSS here. Register the
 * result with `registerSkin`; `applyTheme` does that for a theme's `frames`.
 */
export function frameSkin(frames: ThemeFrames, options: FrameSkinOptions = {}): string {
	const tokens = options.tokens ?? {};
	const rules: string[] = [];
	const rule = (selectors: readonly string[], body: string): void => {
		if (selectors.length && body.trim()) rules.push(`${selectors.join(", ")} { ${body} }`);
	};
	for (const [name, frame] of Object.entries(frames)) {
		if (!frame || themeFrameKind(frame) !== "slice") continue;
		const art = resolveSliceArt(themeFrameParams(frame), tokens);
		if (!art) continue;
		const declarations = artDeclarations(art, options.base);
		for (const target of frame.targets ?? []) {
			const [component, state] = frameTarget(target);
			const selectors = TARGET_SELECTORS[component as FrameTargetComponent];
			if (!selectors) continue;
			if (state) {
				rule((selectors.states[state] ?? []).map(weighted), declarations);
				continue;
			}
			rule(selectors.surface.map(weighted), `${bare(selectors.flat)} ${declarations}`);
			if (selectors.quiet) rule(selectors.quiet.map(weighted), "display: none;");
		}
		for (const { tag, surface, quiet } of Object.values(WEARER_SURFACES)) {
			for (const selector of attributeScopes(tag, name, surface)) rule([selector], `${bare(tag !== "xtyle-button")} ${declarations}`);
			if (quiet) for (const selector of attributeScopes(tag, name, quiet)) rule([selector], "display: none;");
			for (const [state, selectors] of Object.entries(stateSelectors(surface)) as Array<[FrameState, readonly string[]]>) {
				const params = stateParams(frames, frame, state);
				const own = params ? resolveSliceArt(params, tokens) : null;
				if (!own) continue;
				const stateDeclarations = artDeclarations(own, options.base);
				for (const each of selectors) for (const selector of attributeScopes(tag, name, each)) rule([selector], stateDeclarations);
			}
		}
	}
	return rules.join("\n");
}
