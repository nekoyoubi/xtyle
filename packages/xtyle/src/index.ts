import { invertedOptions } from "./derivation.js";
import type { Algorithm } from "./types.js";

export { derive, deriveTraced, invertedOptions, invertBgFg } from "./derivation.js";
export * from "./types.js";
export * from "./vocab.js";
export * from "./sandbox.js";
export * from "./reveal-shapes.js";
export * from "./icon-shapes.js";
export * from "./icons.js";
export * from "./icon-registry.js";
export * from "./icon-builder.js";
export * from "./icon-examples.js";
export * from "./icon-measure.js";
export * from "./effects.js";
export * from "./frames/index.js";
export * from "./fx.js";
export * from "./scheme.js";
export * from "./fonts/google.js";
export * from "./fonts/embed.js";
export * from "./token-meta.js";
export * from "./color.js";
export * from "./audit.js";
export * from "./convert.js";
export * from "./series.js";
export * from "./timeseries.js";
export { encodeQr, qrPath } from "./qr.js";
export type { QrEcLevel, QrMatrix, QrModuleShape, EncodeQrOptions, QrPathOptions, QrPath } from "./qr.js";
export type { QrMode, QrIconSize } from "./markup/qr.js";
export { qrLogoModules, qrLinkHref, QR_LOGO_SCALE, QR_ICON_SCALES, QR_ICON_SIZES } from "./markup/qr.js";
export { constraintsFrom } from "./constraints.js";
export { tableParts } from "./markup/table.js";
export { avatarInitials } from "./markup/avatar.js";
export { schemeToggleGlyphs, schemeToggleHostClass } from "./markup/scheme-toggle.js";
export type { SchemeToggleGlyphOptions, SchemeToggleClassOptions } from "./markup/scheme-toggle.js";
export type { TablePart } from "./markup/table.js";
export type { TourSpec, TourStepSpec, TourProgress } from "./markup/tour.js";
export type { MethodDef } from "./manifest/types.js";
export { resolveSparklineBounds, formatSparklineValue } from "./markup/sparkline.js";
export { formatNumber, formatNumberParts, parseNumberValue, type NumberPart } from "./markup/number-format.js";
export type {
	NumberFormatOptions,
	NumberFormatStyle,
	NumberCurrencyDisplay,
	NumberUnitDisplay,
	NumberSign,
} from "./markup/number-format.js";
export { resolveHints } from "./markup/hint-bar.js";
export type { HintBarHint, HintBarJustify } from "./markup/hint-bar.js";
export { resolveKeyboard, parseKeyboardRows, parseKeyboardActions, KEYBOARD_DEFAULT_ROWS, KEYBOARD_DEFAULT_ACTIONS } from "./markup/keyboard.js";
export type { KeyboardAction, KeyboardActionInput, KeyboardActionId } from "./markup/keyboard.js";
export { resolveChartPlot, CHART_VARIANTS, CHART_CURVES, CHART_X_SCALES } from "./markup/chart.js";
export { hoverMediaHtml } from "./markup/image.js";
export {
	renderBbcode,
	registerBbcodeTags,
	defineBbcodeVocabulary,
	onBbcodeRegistryChanged,
	bbcodeVocabulary,
	bbcodeVocabularies,
	bbcodeTags,
	DEFAULT_VOCABULARY,
} from "./markup/bbcode.js";
export type { BbcodeTag, BbcodeTagContext, BbcodeOptions } from "./markup/bbcode.js";
export type {
	BarSeries,
	BarScheme,
	LabelAngle,
	ChartSeries,
	ChartScheme,
	ChartVariant,
	ChartCurve,
	ChartXScale,
	ChartPlot,
	ChartPlotSeries,
	ChartPlotOptions,
	HeatmapScheme,
	PieDatum,
	PieScheme,
	PieVariant,
	SparklineVariant,
	SparklineTone,
	SparklineBounds,
	SparklineFormat,
	ImageFit,
	ImageRadius,
	ImageLoading,
	ImageTrigger,
	ImageHoverAudio,
	DialogSize,
	SheetSide,
	SheetSize,
	TreeNode,
	TreeAction,
	TreeBadge,
} from "./markup/index.js";
export * from "./graph.js";
export {
	emit,
	emitCss,
	emitGodot,
	emitJson,
	emitMonaco,
	emitPrism,
	emitTerminal,
	emitters,
	registerEmitter,
} from "./emit/index.js";
export {
	godotTheme,
	godotSkin,
	godotPaint,
	type GodotColor,
	type GodotEdges,
	type GodotEmptyBox,
	type GodotFlatBox,
	type GodotFont,
	type GodotFontFace,
	type GodotFontSource,
	type GodotFrame,
	type GodotIcon,
	type GodotLineBox,
	type GodotShadow,
	type GodotStyleBox,
	type GodotStretch,
	type GodotTexture,
	type GodotTextureBox,
	type GodotTheme,
	type GodotThemeOptions,
	type GodotThemeType,
} from "./godot.js";
export {
	frameSkin,
	resolveSliceArt,
	resolveTint,
	tintSvg,
	FRAME_TARGETS,
	FRAME_WEARERS,
	type FrameTargetComponent,
	type SliceArt,
	type SliceRepeat,
	type FrameSkinOptions,
} from "./theme-frames.js";
export { coverage, coverComponent, coverComponents } from "./coverage.js";
export { validateKnobs } from "./knobs.js";
export {
	THEME_FILE_FORMAT,
	THEME_FILE_VERSION,
	THEME_FILE_SCHEMA_URL,
	buildThemeFile,
	serializeThemeFile,
	isThemeFile,
	parseThemeFile,
	migrateRecipe,
	migratedTarget,
	type ThemeFileMeta,
	type ThemeRecipe,
	type XtyleThemeFile,
} from "./theme-file.js";
export {
	PACK_KEYWORD,
	PACK_MANIFEST_FILE,
	PACK_MANIFEST_FIELD,
	parsePackManifest,
	parsePackRef,
	packEntries,
	packInstallSpec,
	selectPackEntry,
	type PackEntry,
	type PackEntryKind,
	type PackManifest,
	type PackManifestResult,
	type PackRef,
	type PackRefKind,
} from "./pack.js";
export { NPM_REGISTRY, packSearchQuery, searchPacks, type PackSearchHit, type SearchPacksOptions } from "./discovery.js";
export {
	type Binding,
	type ComponentCategory,
	type AnatomyPart,
	type PropDef,
	type EventDef,
	type VariantDef,
	type SizeDef,
	type StateDef,
	type SlotDef,
	type ComponentExample,
	type ComponentManifest,
	type ComponentRegistry,
	components,
	getComponent,
	listComponents,
	diagnoseAuthoring,
	warnAuthoring,
	tokensInCss,
	declaredPropsInCss,
	styleQueriedTokensInCss,
	styleQueryPairsInCss,
	consumedTokensInCss,
	lintManifest,
	lintStyleQueryDomains,
	lintHostControls,
} from "./manifest/index.js";
/**
 * The battery, wired to the real {@link invertedOptions} so every seeded run is judged in both
 * schemes. Injected here rather than imported inside `gauntlet.ts`, which would close a cycle.
 */
import { gauntlet as runGauntlet } from "./gauntlet.js";
import type { GauntletOptions, GauntletReport } from "./gauntlet.js";

export function gauntlet(algorithm: Algorithm, opts: GauntletOptions = {}): GauntletReport {
	return runGauntlet(algorithm, { invertedOptions, ...opts });
}
export type {
	GauntletOptions,
	GauntletReport,
	GauntletFailure,
} from "./gauntlet.js";
export {
	makeXtyleAlgorithm,
	makeXtylePipelineAlgorithm,
	runPipeline,
	settlePass,
	registerToNodes,
	resolveBaseInputs,
	buildPassContext,
	DEFAULT_ANCHORS,
	PRESET_DEFAULTS,
	resolvePreset,
	SHARED_KNOBS,
	SHARED_KNOB_SPECS,
	resolveKnobSpecs,
	KEYWORD_DOMAINS,
	type PresetDefaults,
	type PresetInput,
	type PresetAnchors,
} from "./algorithms/factory.js";
export { loadAlgorithm, loadAuthoredAlgorithm } from "./host/index.js";
