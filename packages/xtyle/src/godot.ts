import { cssToHex, flatten } from "./color.js";
import { rasterInfo, readThemeAsset, type RasterFormat } from "./theme-assets.js";
import type { ThemeFontFace } from "./theme-fonts.js";
import { resolveSliceArt, type SliceArt, type SliceRepeat } from "./theme-frames.js";
import { themeFrameKind, themeFrameParams, type ThemeFrames } from "./frames/theme.js";
import type { FrameInsets, FrameParamValue } from "./frames/types.js";
import { getFrameKind } from "./frames/kinds.js";
import { frameParamKey, frameTokenName, resolveFrameParams, type FrameLengthResolver } from "./frames/params.js";
import type { TokenRegister } from "./types.js";

/** A Godot `Color`: red, green, blue and alpha, each from 0 to 1. */
export type GodotColor = readonly [number, number, number, number];

/** A drop shadow a `StyleBoxFlat` draws, in pixels. */
export interface GodotShadow {
	color: GodotColor;
	size: number;
	offsetX: number;
	offsetY: number;
}

/** A `StyleBoxFlat`: a filled, bordered, rounded box. */
export interface GodotFlatBox {
	kind: "flat";
	bg: GodotColor;
	drawCenter: boolean;
	/** One width for every side, or the left, top, right and bottom widths. */
	borderWidth: number | readonly [number, number, number, number];
	borderColor: GodotColor;
	radius: number;
	marginX: number;
	marginY: number;
	expand: number;
	shadow: GodotShadow | null;
}

/** A `StyleBoxEmpty`: nothing drawn, only its content margins. */
export interface GodotEmptyBox {
	kind: "empty";
	marginX: number;
	marginY: number;
}

/** A `StyleBoxLine`: one line across or down the box. */
export interface GodotLineBox {
	kind: "line";
	color: GodotColor;
	thickness: number;
	vertical: boolean;
}

/** Left, top, right and bottom, the order Godot's margin properties run in. */
export type GodotEdges = readonly [number, number, number, number];

/**
 * Art a theme carries for Godot: inline SVG (written as a `DPITexture`), an inline PNG, JPEG or WebP (written as a
 * `PortableCompressedTexture2D`), or a file in the Godot project (an `ext_resource`).
 */
export type GodotTexture =
	| { kind: "svg"; svg: string }
	| { kind: "raster"; format: RasterFormat; width: number; height: number; bytes: Uint8Array }
	| { kind: "file"; path: string };

/** One of Godot's axis stretch modes. */
export type GodotStretch = "stretch" | "tile" | "tile-fit";

/** A `StyleBoxTexture`: nine-patch art from a theme's frame, cut at its margins. */
export interface GodotTextureBox {
	kind: "texture";
	texture: GodotTexture;
	/** Where the art is cut, in its own pixels. */
	margins: GodotEdges;
	/** How far the art draws past the box. */
	expand: GodotEdges;
	/** The content margins: the frame's `inset`, or the margins of the box it replaced. */
	content: GodotEdges;
	/** How the edges and center cover their run, across and down, as Godot's axis stretch modes. */
	stretch: readonly [across: GodotStretch, down: GodotStretch];
	drawCenter: boolean;
}

/** One of the style boxes a Godot theme built from a register uses. */
export type GodotStyleBox = GodotFlatBox | GodotEmptyBox | GodotLineBox | GodotTextureBox;

/**
 * A square icon rasterized into an `ImageTexture`: a rounded box with a border and an optional mark, which covers a
 * slider's thumb (a box rounded into a circle), a checkbox and a radio button.
 */
export interface GodotIcon {
	/** Across and down, in pixels. */
	size: number;
	/** The corner radius in pixels; half the size or more draws a circle. */
	radius: number;
	fill: GodotColor;
	border: GodotColor;
	borderWidth: number;
	/** What is drawn inside: nothing, a check, or a dot. */
	mark: "none" | "check" | "dot";
	markColor: GodotColor;
}

/** A face file a theme brings: its bytes inline, or a file in the Godot project. */
export type GodotFontSource = { kind: "data"; bytes: Uint8Array } | { kind: "file"; path: string };

/** The face a theme brings for a font's family, drawn ahead of the system stack. */
export interface GodotFontFace {
	family: string;
	source: GodotFontSource;
	/** The face covers a range of weights, so the font's weight is set on its `wght` axis. */
	variable: boolean;
}

/** A `SystemFont`: the families to try, in order, at one weight. With a `face`, that face draws first and the system stack is its fallback. */
export interface GodotFont {
	names: readonly string[];
	weight: number;
	face?: GodotFontFace;
}

/** The theme items one Godot theme type carries, each map keyed by the item's Godot name. */
export interface GodotThemeType {
	/** For a type variation, the Control class it varies, such as `Label` for `HeaderLarge`. */
	base?: string;
	colors?: Record<string, GodotColor>;
	constants?: Record<string, number>;
	fontSizes?: Record<string, number>;
	/** Each font item's key into {@link GodotTheme.fonts}. */
	fonts?: Record<string, string>;
	styles?: Record<string, GodotStyleBox>;
	icons?: Record<string, GodotIcon>;
}

/**
 * A Godot `Theme` described as data, built from a derived register by {@link godotTheme}. The `godot` emitter writes
 * it as a `.tres`; a host can also build a `Theme` from it at runtime.
 */
export interface GodotTheme {
	/** The key into `fonts` of the theme's default font. */
	defaultFont: string;
	defaultFontSize: number;
	fonts: Record<string, GodotFont>;
	types: Record<string, GodotThemeType>;
	/** Every color token, keyed by its name without the leading `--`. */
	colors: Record<string, GodotColor>;
	/** Every single-number token: lengths in pixels, durations in seconds, anything unitless as written. */
	numbers: Record<string, number>;
	/** Every `cubic-bezier` token as its four control values. */
	curves: Record<string, readonly [number, number, number, number]>;
	/** Every other token, as written in the register. */
	strings: Record<string, string>;
	/** Every procedural frame, keyed by its name, for a game to draw: written as the `xtyle_frames` metadata. */
	frames: Record<string, GodotFrame>;
}

/** Options for {@link godotTheme}. */
export interface GodotThemeOptions {
	/** Pixels in one `rem`. Defaults to `16`. */
	remPixels?: number;
	/** The faces the theme brings. A face whose family a font names, with a source inline or relative, draws ahead of that font's system stack. */
	fonts?: readonly ThemeFontFace[];
	/** The theme's frames: each `slice` frame drawn as a `StyleBoxTexture` on the theme items its `skins` name. */
	frames?: ThemeFrames;
	/** Where a relative source lands in the Godot project. Defaults to `res://`. */
	resRoot?: string;
}

const GENERIC_FAMILIES: Record<string, string> = {
	"system-ui": "sans-serif",
	"-apple-system": "sans-serif",
	BlinkMacSystemFont: "sans-serif",
	"ui-sans-serif": "sans-serif",
	"ui-serif": "serif",
	"ui-monospace": "monospace",
	"sans-serif": "sans-serif",
	serif: "serif",
	monospace: "monospace",
};

const TRANSPARENT: GodotColor = [0, 0, 0, 0];

/**
 * Maps a derived register onto a Godot theme: the Control types Godot ships, skinned the way xtyle's own components
 * read the same tokens, plus every token as a typed value for a host to read by name.
 *
 * @returns the theme as data, for the `godot` emitter or a runtime builder
 */
export function godotTheme(register: TokenRegister, options: GodotThemeOptions = {}): GodotTheme {
	const remPixels = options.remPixels ?? 16;
	const values = readTokens(register, remPixels);
	const color = (token: string): GodotColor => values.colors[token.slice(2)] ?? TRANSPARENT;
	const number = (token: string, fallback = 0): number => values.numbers[token.slice(2)] ?? fallback;
	const washed = (wash: string, under: string): GodotColor => {
		const top = register[wash];
		const base = register[under];
		return top && base ? godotColor(cssToHex(flatten(top, base))) : color(under);
	};

	const radius = number("--radius-md", 4);
	const thin = number("--border-thin", 1);
	const thick = number("--border-thick", 2);
	const space = (step: number): number => number(`--space-${step}`, step * 4);
	const flat = (bg: GodotColor, extra: Partial<GodotFlatBox> = {}): GodotFlatBox => ({
		kind: "flat",
		bg,
		drawCenter: true,
		borderWidth: 0,
		borderColor: TRANSPARENT,
		radius,
		marginX: space(4),
		marginY: space(2),
		expand: 0,
		shadow: null,
		...extra,
	});
	const empty = (marginX: number, marginY: number): GodotEmptyBox => ({ kind: "empty", marginX, marginY });
	const ring = (round = radius): GodotFlatBox => flat(TRANSPARENT, { drawCenter: false, borderWidth: thick, borderColor: color("--ring"), radius: round, expand: thick, marginX: 0, marginY: 0 });
	const shadow = readShadow(register["--elevation-2"], remPixels);
	const overlay = (extra: Partial<GodotFlatBox> = {}): GodotFlatBox =>
		flat(color("--surface-overlay"), { borderWidth: thin, borderColor: color("--surface-overlay-border"), shadow, marginX: space(3), marginY: space(2), ...extra });
	const field = flat(color("--field-bg"), { borderWidth: thin, borderColor: color("--field-border"), marginX: space(3), marginY: space(2) });
	const textColors = { font_color: color("--fg-0"), font_hover_color: color("--fg-0"), font_pressed_color: color("--fg-0"), font_hover_pressed_color: color("--fg-0"), font_focus_color: color("--fg-0"), font_disabled_color: color("--fg-disabled") };
	const quiet = (under: string): Record<string, GodotStyleBox> => ({
		normal: empty(space(1), space(1)),
		hover: flat(washed("--state-hover", under), { marginX: space(1), marginY: space(1) }),
		pressed: empty(space(1), space(1)),
		hover_pressed: flat(washed("--state-hover", under), { marginX: space(1), marginY: space(1) }),
		disabled: empty(space(1), space(1)),
		focus: ring(),
	});

	const buttonVariant = (normal: GodotFlatBox, see: boolean): GodotThemeType => {
		const over = (wash: string): GodotFlatBox => ({ ...normal, bg: washed(wash, see ? "--bg-0" : "--accent-bg") });
		const text = color("--accent-text");
		return {
			base: "Button",
			colors: { font_color: text, font_hover_color: text, font_pressed_color: text, font_hover_pressed_color: text, font_focus_color: text, font_disabled_color: color("--fg-disabled") },
			styles: {
				normal,
				hover: over("--state-hover"),
				pressed: over("--state-press"),
				hover_pressed: over("--state-press"),
				disabled: { ...normal, bg: see ? TRANSPARENT : color("--bg-1"), borderColor: normal.borderColor[3] > 0 ? color("--line") : TRANSPARENT },
				focus: ring(),
			},
		};
	};

	const iconSize = space(4);
	const icon = (fill: string, border: string, mark: GodotIcon["mark"] = "none", markColor = "--accent-fg", round = number("--radius-sm", 2)): GodotIcon => ({
		size: iconSize,
		radius: round,
		fill: color(fill),
		border: color(border),
		borderWidth: Math.max(1, Math.round(number("--border-normal", 1.5))),
		mark,
		markColor: color(markColor),
	});
	const thumb = (ring: string): GodotIcon => ({ ...icon("--bg-0", ring, "none", ring, iconSize / 2), borderWidth: Math.max(2, Math.round(number("--border-thick", 2))) });
	const thumbs = { grabber: thumb("--accent"), grabber_highlight: thumb("--accent-hover"), grabber_disabled: thumb("--line-strong") };
	const circle = iconSize / 2;
	const checks: Record<string, GodotIcon> = {
		unchecked: icon("--field-bg", "--line-strong"),
		checked: icon("--accent", "--accent", "check"),
		unchecked_disabled: icon("--bg-1", "--field-border"),
		checked_disabled: icon("--bg-1", "--field-border", "check", "--fg-disabled"),
		radio_unchecked: icon("--field-bg", "--line-strong", "none", "--accent-fg", circle),
		radio_checked: icon("--accent", "--accent", "dot", "--accent-fg", circle),
		radio_unchecked_disabled: icon("--bg-1", "--field-border", "none", "--fg-disabled", circle),
		radio_checked_disabled: icon("--bg-1", "--field-border", "dot", "--fg-disabled", circle),
	};
	const untinted: GodotColor = [1, 1, 1, 1];

	const body = number("--text-body", remPixels);
	const fonts: Record<string, GodotFont> = {
		sans: { names: families(register["--font-sans"], "sans-serif"), weight: number("--weight-normal", 400) },
		sansMedium: { names: families(register["--font-sans"], "sans-serif"), weight: number("--weight-medium", 500) },
		display: { names: families(register["--font-display"] ?? register["--font-sans"], "sans-serif"), weight: number("--weight-semibold", 600) },
		mono: { names: families(register["--font-mono"], "monospace"), weight: number("--weight-normal", 400) },
	};
	const heading = (size: string): GodotThemeType => ({ base: "Label", colors: { font_color: values.colors["fg-heading"] ?? color("--fg-0") }, fontSizes: { font_size: Math.round(number(size, body)) }, fonts: { font: "display" } });

	const types: Record<string, GodotThemeType> = {
		Label: { colors: { font_color: color("--fg-0"), font_outline_color: color("--body-bg") } },
		HeaderLarge: heading("--text-3xl"),
		HeaderMedium: heading("--text-2xl"),
		HeaderSmall: heading("--text-xl"),
		RichTextLabel: { colors: { default_color: color("--fg-0") } },
		Button: {
			colors: {
				font_color: color("--accent-fg"),
				font_hover_color: color("--accent-fg"),
				font_pressed_color: color("--accent-fg"),
				font_hover_pressed_color: color("--accent-fg"),
				font_focus_color: color("--accent-fg"),
				font_disabled_color: color("--fg-disabled"),
			},
			constants: { h_separation: space(2) },
			fonts: { font: "sansMedium" },
			styles: {
				normal: flat(color("--accent"), { borderWidth: thin }),
				hover: flat(washed("--state-hover", "--accent"), { borderWidth: thin }),
				pressed: flat(washed("--state-press", "--accent"), { borderWidth: thin }),
				hover_pressed: flat(washed("--state-press", "--accent"), { borderWidth: thin }),
				disabled: flat(washed("--state-disabled", "--bg-2"), { borderWidth: thin }),
				focus: ring(),
			},
		},
		ButtonOutline: buttonVariant(flat(TRANSPARENT, { borderWidth: thin, borderColor: color("--accent") }), true),
		ButtonGhost: buttonVariant(flat(TRANSPARENT, { borderWidth: thin }), true),
		FlatButton: buttonVariant(flat(TRANSPARENT, { borderWidth: thin }), true),
		ButtonSubtle: buttonVariant(flat(color("--accent-bg"), { borderWidth: thin }), false),
		ButtonLink: {
			base: "Button",
			colors: { font_color: color("--link"), font_hover_color: color("--link-hover"), font_pressed_color: color("--link-hover"), font_hover_pressed_color: color("--link-hover"), font_focus_color: color("--link"), font_disabled_color: color("--fg-disabled") },
			styles: { normal: empty(0, 0), hover: empty(0, 0), pressed: empty(0, 0), hover_pressed: empty(0, 0), disabled: empty(0, 0), focus: ring(number("--radius-sm", 2)) },
		},
		MenuButton: { colors: textColors, styles: quiet("--bg-0") },
		LinkButton: { colors: { font_color: color("--link"), font_hover_color: color("--link-hover"), font_pressed_color: color("--link-hover"), font_focus_color: color("--link"), font_disabled_color: color("--fg-disabled") }, styles: { focus: ring(number("--radius-sm", 2)) } },
		CheckBox: { colors: { ...textColors, checkbox_checked_color: untinted, checkbox_unchecked_color: untinted }, constants: { h_separation: space(2) }, styles: quiet("--bg-0"), icons: checks },
		CheckButton: { colors: { ...textColors, button_checked_color: color("--accent"), button_unchecked_color: color("--fg-2") }, constants: { h_separation: space(2) }, styles: quiet("--bg-0") },
		OptionButton: {
			colors: textColors,
			constants: { modulate_arrow: 1 },
			styles: {
				normal: field,
				hover: { ...field, bg: washed("--state-hover", "--field-bg") },
				pressed: { ...field, bg: washed("--state-press", "--field-bg") },
				hover_pressed: { ...field, bg: washed("--state-press", "--field-bg") },
				disabled: { ...field, bg: color("--bg-1"), borderColor: color("--line") },
				focus: ring(),
			},
		},
		LineEdit: {
			colors: { font_color: color("--fg-0"), font_placeholder_color: color("--placeholder"), font_selected_color: color("--fg-0"), font_uneditable_color: color("--fg-disabled"), selection_color: color("--selection"), caret_color: color("--accent") },
			styles: { normal: field, focus: ring(), read_only: { ...field, bg: color("--bg-1"), borderColor: color("--line") } },
		},
		TextEdit: {
			colors: { font_color: color("--fg-0"), font_placeholder_color: color("--placeholder"), font_selected_color: color("--fg-0"), font_readonly_color: color("--fg-disabled"), selection_color: color("--selection"), caret_color: color("--accent"), current_line_color: color("--code-line-highlight") },
			styles: { normal: field, focus: ring(), read_only: { ...field, bg: color("--bg-1"), borderColor: color("--line") } },
		},
		CodeEdit: { colors: { background_color: color("--code-bg") }, fonts: { font: "mono" } },
		Panel: { styles: { panel: flat(color("--bg-0"), { borderWidth: thin, borderColor: color("--line"), radius: number("--radius-lg", 8), marginX: space(4), marginY: space(4) }) } },
		PanelContainer: { styles: { panel: flat(color("--bg-0"), { borderWidth: thin, borderColor: color("--line"), radius: number("--radius-lg", 8), marginX: space(4), marginY: space(4) }) } },
		PopupPanel: { styles: { panel: overlay() } },
		AcceptDialog: { styles: { panel: overlay({ marginX: space(4), marginY: space(4) }) } },
		TooltipPanel: { styles: { panel: overlay({ marginX: space(2), marginY: space(1) }) } },
		TooltipLabel: { colors: { font_color: color("--fg-0") } },
		PopupMenu: {
			colors: { font_color: color("--fg-0"), font_hover_color: color("--fg-0"), font_disabled_color: color("--fg-disabled"), font_separator_color: color("--fg-2"), font_accelerator_color: color("--fg-2") },
			constants: { v_separation: space(2), h_separation: space(2) },
			styles: { panel: overlay({ marginX: space(1), marginY: space(1) }), hover: flat(washed("--state-hover", "--surface-overlay"), { marginX: space(2), marginY: space(1) }), separator: { kind: "line", color: color("--line"), thickness: thin, vertical: false } },
		},
		ProgressBar: { colors: { font_color: color("--fg-0") }, styles: { background: flat(color("--neutral-bg"), { radius: number("--radius-full", 9999), marginX: 0, marginY: space(1) }), fill: flat(color("--accent"), { radius: number("--radius-full", 9999), marginX: 0, marginY: space(1) }) } },
		HSlider: { icons: thumbs, styles: { slider: flat(color("--neutral-bg"), { radius: number("--radius-full", 9999), marginX: 0, marginY: space(1) / 2 }), grabber_area: flat(color("--accent"), { radius: number("--radius-full", 9999), marginX: 0, marginY: space(1) / 2 }), grabber_area_highlight: flat(color("--accent-hover"), { radius: number("--radius-full", 9999), marginX: 0, marginY: space(1) / 2 }) } },
		VSlider: { icons: thumbs, styles: { slider: flat(color("--neutral-bg"), { radius: number("--radius-full", 9999), marginX: space(1) / 2, marginY: 0 }), grabber_area: flat(color("--accent"), { radius: number("--radius-full", 9999), marginX: space(1) / 2, marginY: 0 }), grabber_area_highlight: flat(color("--accent-hover"), { radius: number("--radius-full", 9999), marginX: space(1) / 2, marginY: 0 }) } },
		HScrollBar: scrollBar(color, number, space(1)),
		VScrollBar: scrollBar(color, number, space(1)),
		TabContainer: tabs(color, flat, empty, washed, space, thin, thick),
		TabBar: tabs(color, flat, empty, washed, space, thin, thick),
		ItemList: {
			colors: { font_color: color("--fg-1"), font_selected_color: color("--fg-0"), font_hovered_color: color("--fg-0") },
			constants: { v_separation: space(1), h_separation: space(2) },
			styles: { panel: { ...field, marginX: space(1), marginY: space(1) }, focus: ring(), hovered: flat(washed("--state-hover", "--field-bg"), { marginX: space(2), marginY: space(1) }), selected: flat(washed("--state-selected", "--field-bg"), { marginX: space(2), marginY: space(1) }), selected_focus: flat(washed("--state-selected", "--field-bg"), { marginX: space(2), marginY: space(1) }) },
		},
		Tree: {
			colors: { font_color: color("--fg-1"), font_selected_color: color("--fg-0"), guide_color: color("--line"), relationship_line_color: color("--line") },
			styles: { panel: { ...field, marginX: space(1), marginY: space(1) }, focus: ring(), hovered: flat(washed("--state-hover", "--field-bg"), { marginX: space(1), marginY: 0 }), selected: flat(washed("--state-selected", "--field-bg"), { marginX: space(1), marginY: 0 }), selected_focus: flat(washed("--state-selected", "--field-bg"), { marginX: space(1), marginY: 0 }) },
		},
		HSeparator: { constants: { separation: space(2) }, styles: { separator: { kind: "line", color: color("--line"), thickness: thin, vertical: false } } },
		VSeparator: { constants: { separation: space(2) }, styles: { separator: { kind: "line", color: color("--line"), thickness: thin, vertical: true } } },
	};

	for (const [name, items] of Object.entries(types)) {
		if (name === "Button" || name === "MenuButton" || name === "OptionButton" || items.base === "Button") tintIcons(items);
	}
	const resRoot = options.resRoot ?? "res://";
	for (const font of Object.values(fonts)) {
		const face = matchFace(font, options.fonts ?? [], resRoot);
		if (face) font.face = face;
	}
	if (options.frames) applyFrames(types, options.frames, register, resRoot);
	return { defaultFont: "sans", defaultFontSize: Math.round(body), fonts, types, ...values, frames: options.frames ? proceduralFrames(options.frames, register, options.remPixels ?? 16) : {} };
}

function resPath(path: string, root: string): string {
	const relative = path.replace(/^(\.\/|\/)+/, "");
	return root.endsWith("/") ? `${root}${relative}` : `${root}/${relative}`;
}

function frameTexture(src: string, resRoot: string): GodotTexture | null {
	const asset = readThemeAsset(src);
	if (asset.kind === "svg") return { kind: "svg", svg: asset.svg };
	if (asset.kind === "file") return { kind: "file", path: resPath(asset.path, resRoot) };
	if (asset.kind !== "bytes") return null;
	const info = rasterInfo(asset.bytes);
	return info ? { kind: "raster", ...info, bytes: asset.bytes } : null;
}

function godotEdges(edges: FrameInsets): GodotEdges {
	const [top, right, bottom, left] = edges;
	return [left, top, right, bottom];
}

const STRETCH: Record<SliceRepeat, GodotStretch> = { stretch: "stretch", repeat: "tile", round: "tile-fit", space: "tile-fit" };

function textureBox(art: SliceArt, resRoot: string): GodotTextureBox | null {
	const texture = frameTexture(art.src, resRoot);
	if (!texture || !art.slice) return null;
	return {
		kind: "texture",
		texture,
		margins: godotEdges(art.slice),
		expand: godotEdges(art.outset),
		content: godotEdges(art.inset ?? art.slice),
		stretch: [STRETCH[art.repeat[0]], STRETCH[art.repeat[1]]],
		drawCenter: art.fill,
	};
}

/**
 * A procedural frame for a game to draw: its kind, and every parameter the kind declares, resolved, a color as
 * `#rrggbb` (or `#rrggbbaa`), keyed by the parameters' camelCase names.
 */
export interface GodotFrame {
	kind: string;
	params: Record<string, FrameParamValue>;
	/** The parameters declared whole numbers, written as Godot `int`s rather than `float`s. */
	integers: readonly string[];
}

function tokenValue(name: string, register: TokenRegister): string | null {
	let value: string | undefined = name;
	for (let depth = 0; depth < 8 && value !== undefined; depth++) {
		const reference = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(value.trim());
		const token: string | null = reference?.[1] ?? (/^--[\w-]+$/.test(value.trim()) ? value.trim() : null);
		if (!token) return value.trim();
		value = register[token] ?? reference?.[2];
	}
	return value?.trim() ?? null;
}

/** A color parameter as Godot reads it: a token resolved against the register, any CSS color as `#hex`. Unresolvable text is kept. */
export function godotPaint(value: string, register: TokenRegister): string {
	const token = frameTokenName(value);
	const css = tokenValue(token ?? value, register);
	if (css === null) return value;
	try {
		const hex = cssToHex(css);
		return /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(hex) ? (hex.length === 9 && hex.endsWith("ff") ? hex.slice(0, 7) : hex) : css;
	} catch {
		return css;
	}
}

function godotLengths(register: TokenRegister, remPixels: number): FrameLengthResolver {
	return (token) => {
		const value = tokenValue(token, register);
		return value === null ? null : readNumber(value, remPixels);
	};
}

function passThrough(value: unknown, register: TokenRegister, remPixels: number): FrameParamValue | null {
	if (typeof value === "number" || typeof value === "boolean") return value;
	if (typeof value !== "string") return null;
	const token = frameTokenName(value);
	if (!token || register[token] === undefined) return value;
	const resolved = tokenValue(token, register);
	return (resolved === null ? null : readNumber(resolved, remPixels)) ?? godotPaint(value, register);
}

function proceduralFrames(frames: ThemeFrames, register: TokenRegister, remPixels: number): Record<string, GodotFrame> {
	const out: Record<string, GodotFrame> = {};
	for (const [name, frame] of Object.entries(frames)) {
		const kind = frame ? themeFrameKind(frame) : null;
		if (!kind || kind === "slice") continue;
		const definition = getFrameKind(kind);
		if (!definition) {
			const params = Object.entries(themeFrameParams(frame)).flatMap(([key, value]) => {
				const read = passThrough(value, register, remPixels);
				return read === null ? [] : [[frameParamKey(key), read] as const];
			});
			out[name] = { kind, params: Object.fromEntries(params), integers: [] };
			continue;
		}
		const { params } = resolveFrameParams(definition.params, themeFrameParams(frame), (value) => godotPaint(value, register), godotLengths(register, remPixels));
		out[name] = { kind, params, integers: definition.params.filter((param) => param.type === "integer").map((param) => param.name) };
	}
	return out;
}

/** Splits a skin into its theme type and style box: `"Button/hover"` → `["Button", "hover"]`, or null for anything else. */
export function godotSkin(skin: unknown): readonly [type: string, item: string] | null {
	if (typeof skin !== "string") return null;
	const parts = skin.split("/");
	return parts.length === 2 && parts[0] && parts[1] ? [parts[0], parts[1]] : null;
}

function applyFrames(types: Record<string, GodotThemeType>, frames: ThemeFrames, register: TokenRegister, resRoot: string): void {
	for (const frame of Object.values(frames)) {
		if (!frame || themeFrameKind(frame) !== "slice" || !Array.isArray(frame.skins)) continue;
		const art = resolveSliceArt(themeFrameParams(frame), register);
		if (!art) continue;
		for (const skin of frame.skins) {
			const target = godotSkin(skin);
			if (!target) continue;
			const [type, item] = target;
			const items = (types[type] ??= {});
			const styles = (items.styles ??= {});
			const box = textureBox(art, resRoot);
			if (box) styles[item] = box;
		}
	}
}

const NAMED_WEIGHTS: Record<string, number> = { normal: 400, bold: 700, lighter: 300, bolder: 700 };

function weightRange(weight: string | undefined): readonly [number, number] {
	const parts = (weight ?? "400")
		.trim()
		.split(/\s+/)
		.map((part) => NAMED_WEIGHTS[part] ?? Number.parseFloat(part))
		.filter(Number.isFinite);
	const low = parts[0] ?? 400;
	return [low, parts[1] ?? low];
}

function fontSource(face: ThemeFontFace, resRoot: string): GodotFontSource | null {
	for (const each of Array.isArray(face.src) ? face.src : [face.src]) {
		const url = typeof each === "string" ? each : "url" in each ? each.url : null;
		if (!url) continue;
		const asset = readThemeAsset(url);
		if (asset.kind === "bytes") return { kind: "data", bytes: asset.bytes };
		if (asset.kind === "file") return { kind: "file", path: resPath(asset.path, resRoot) };
	}
	return null;
}

function matchFace(font: GodotFont, faces: readonly ThemeFontFace[], resRoot: string): GodotFontFace | null {
	for (const name of font.names) {
		const candidates = faces
			.filter((face) => face.family.toLowerCase() === name.toLowerCase())
			.map((face) => ({ face, range: weightRange(face.weight), source: fontSource(face, resRoot) }))
			.filter((each): each is typeof each & { source: GodotFontSource } => each.source !== null);
		if (candidates.length === 0) continue;
		const distance = ([low, high]: readonly [number, number]): number => (font.weight < low ? low - font.weight : font.weight > high ? font.weight - high : 0);
		const best = candidates.reduce((closest, each) => (distance(each.range) < distance(closest.range) ? each : closest));
		return { family: best.face.family, source: best.source, variable: best.range[0] !== best.range[1] };
	}
	return null;
}

type ColorOf = (token: string) => GodotColor;
type NumberOf = (token: string, fallback?: number) => number;

function scrollBar(color: ColorOf, number: NumberOf, margin: number): GodotThemeType {
	const thumb = (token: string): GodotFlatBox => ({ kind: "flat", bg: color(token), drawCenter: true, borderWidth: 0, borderColor: TRANSPARENT, radius: number("--radius-full", 9999), marginX: margin, marginY: margin, expand: 0, shadow: null });
	return {
		styles: {
			scroll: { kind: "flat", bg: color("--scrollbar-track"), drawCenter: true, borderWidth: 0, borderColor: TRANSPARENT, radius: 0, marginX: margin, marginY: margin, expand: 0, shadow: null },
			grabber: thumb("--scrollbar-thumb"),
			grabber_highlight: thumb("--scrollbar-thumb-hover"),
			grabber_pressed: thumb("--scrollbar-thumb-hover"),
		},
	};
}

const ICON_OF_FONT: Record<string, string> = {
	font_color: "icon_normal_color",
	font_pressed_color: "icon_pressed_color",
	font_hover_color: "icon_hover_color",
	font_hover_pressed_color: "icon_hover_pressed_color",
	font_focus_color: "icon_focus_color",
	font_disabled_color: "icon_disabled_color",
};

function tintIcons(items: GodotThemeType): void {
	const colors = items.colors;
	if (!colors) return;
	for (const [font, icon] of Object.entries(ICON_OF_FONT)) {
		const value = colors[font];
		if (value) colors[icon] = value;
	}
}

function tabs(
	color: ColorOf,
	flat: (bg: GodotColor, extra?: Partial<GodotFlatBox>) => GodotFlatBox,
	empty: (marginX: number, marginY: number) => GodotEmptyBox,
	washed: (wash: string, under: string) => GodotColor,
	space: (step: number) => number,
	thin: number,
	thick: number,
): GodotThemeType {
	return {
		colors: { font_selected_color: color("--fg-0"), font_unselected_color: color("--fg-2"), font_hovered_color: color("--fg-1"), font_disabled_color: color("--fg-disabled") },
		constants: { h_separation: space(2) },
		styles: {
			panel: flat(color("--bg-0"), { borderWidth: thin, borderColor: color("--line"), marginX: space(4), marginY: space(4) }),
			tab_selected: flat(color("--bg-1"), { borderWidth: [0, 0, 0, thick], borderColor: color("--accent"), marginX: space(3), marginY: space(2), radius: 0 }),
			tab_unselected: empty(space(3), space(2)),
			tab_hovered: flat(washed("--state-hover", "--bg-0"), { marginX: space(3), marginY: space(2), radius: 0 }),
			tab_disabled: empty(space(3), space(2)),
			tab_focus: flat(TRANSPARENT, { drawCenter: false, borderWidth: thick, borderColor: color("--ring"), radius: 0, expand: 0, marginX: 0, marginY: 0 }),
		},
	};
}

function readTokens(register: TokenRegister, remPixels: number): Pick<GodotTheme, "colors" | "numbers" | "curves" | "strings"> {
	const colors: Record<string, GodotColor> = {};
	const numbers: Record<string, number> = {};
	const curves: Record<string, readonly [number, number, number, number]> = {};
	const strings: Record<string, string> = {};
	for (const name of Object.keys(register).sort()) {
		const key = name.replace(/^--/, "");
		const value = (register[name] as string).trim();
		const amount = readNumber(value, remPixels);
		if (amount !== null) {
			numbers[key] = amount;
			continue;
		}
		const curve = readCurve(value);
		if (curve) {
			curves[key] = curve;
			continue;
		}
		const shade = readColor(value);
		if (shade) colors[key] = shade;
		else strings[key] = value;
	}
	return { colors, numbers, curves, strings };
}

function readNumber(value: string, remPixels: number): number | null {
	const match = /^(-?\d*\.?\d+)(px|rem|ms|s)?$/.exec(value);
	if (!match) return null;
	const amount = Number.parseFloat(match[1]!);
	switch (match[2]) {
		case "rem":
			return amount * remPixels;
		case "ms":
			return amount / 1000;
		default:
			return amount;
	}
}

function readCurve(value: string): readonly [number, number, number, number] | null {
	const match = /^cubic-bezier\(([^)]+)\)$/.exec(value);
	if (!match) return null;
	const parts = match[1]!.split(",").map((part) => Number.parseFloat(part));
	return parts.length === 4 && parts.every(Number.isFinite) ? [parts[0]!, parts[1]!, parts[2]!, parts[3]!] : null;
}

function readColor(value: string): GodotColor | null {
	if (!/^(#|rgba?\(|hsla?\(|oklch\(|oklab\(|transparent$)/.test(value)) return null;
	try {
		return godotColor(cssToHex(value));
	} catch {
		return null;
	}
}

function godotColor(hex: string): GodotColor {
	const digits = hex.replace("#", "");
	const channel = (at: number): number => Number.parseInt(digits.slice(at, at + 2), 16) / 255;
	return [channel(0), channel(2), channel(4), digits.length >= 8 ? channel(6) : 1];
}

function readShadow(value: string | undefined, remPixels: number): GodotShadow | null {
	if (!value || value.trim() === "none") return null;
	const first = value.split(/,(?![^(]*\))/)[0]!.trim();
	const shade = /(rgba?\([^)]*\)|#[0-9a-fA-F]{3,8})/.exec(first)?.[1];
	if (!shade) return null;
	const lengths = first
		.replace(shade, "")
		.trim()
		.split(/\s+/)
		.map((part) => readNumber(part, remPixels) ?? 0);
	const [offsetX = 0, offsetY = 0, blur = 0, spread = 0] = lengths;
	return { color: readColor(shade) ?? TRANSPARENT, size: Math.max(0, Math.round(blur / 2 + spread)), offsetX, offsetY };
}

function families(value: string | undefined, fallback: string): string[] {
	const names = (value ?? "")
		.split(",")
		.map((part) => part.trim().replace(/^["']|["']$/g, ""))
		.filter((part) => part.length > 0);
	const named = names.filter((part) => !Object.hasOwn(GENERIC_FAMILIES, part));
	const generic = names.filter((part) => Object.hasOwn(GENERIC_FAMILIES, part)).map((part) => GENERIC_FAMILIES[part]!);
	const unique = [...new Set([...named, ...generic])];
	return unique.length > 0 ? unique : [fallback];
}
