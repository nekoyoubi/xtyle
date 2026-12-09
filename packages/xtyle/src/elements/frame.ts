import { XtyleElement, define, type StyleMode } from "./base.js";
import { FragmentHost } from "./fragment-host.js";
import { manifest, fragmentSources } from "./fragments/frame/source.generated.js";
import { FrameMeasure } from "./frame-measure.js";
import { getFrameKind, onFrameKindsChanged } from "../frames/kinds.js";
import { getFrame, onFramesChanged, type WornFrame } from "../frames/theme.js";
import { computedLengths, frameParamAttribute, resolveFrameParams } from "../frames/params.js";
import type { FrameDrawing } from "../frames/types.js";
import { frameBindings, frameHostCss, type FrameBindings } from "../markup/frame.js";

const OWN_ATTRIBUTES = ["kind", "name", "heading", "label", "params"];
const BUILT_IN_PARAM_ATTRIBUTES: readonly string[] = [
	"corners",
	"size",
	"edge",
	"length",
	"line",
	"line-width",
	"line-style",
	"fill",
	"fill-alpha",
	"pattern",
	"pattern-spacing",
	"pattern-color",
	"pattern-alpha",
	"heading-style",
	"heading-edge",
	"heading-align",
	"heading-padding",
	"heading-color",
	"padding",
	"gap",
	"inset",
	"src",
	"slice",
	"width",
	"outset",
	"repeat",
	"tint",
];

let frameSeq = 0;
const warned = new Set<string>();

function warnOnce(message: string): void {
	if (warned.has(message)) return;
	warned.add(message);
	console.warn(message);
}

function parseParams(raw: string | null): Record<string, unknown> {
	if (!raw) return {};
	try {
		const parsed: unknown = JSON.parse(raw);
		return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
	} catch {
		console.warn("xtyle-frame: `params` is not a JSON object, so it was left out.");
		return {};
	}
}

/**
 * A frame drawn for its box: a registered frame kind (`shape`, `slice`, or one a mod added) measures the element,
 * its heading, and its actions, and draws its chrome to fit. A `shape` frame sets the heading in its line or a tab
 * when its `heading-style` says so, and its lengths and colors follow the theme. Each parameter the kind declares is
 * an attribute in kebab-case (`line-width`), or a key of `params`.
 */
export class XtyleFrame extends XtyleElement {
	protected override get styleMode(): StyleMode {
		return "auto";
	}

	protected override get resolvesThemeAtRuntime(): boolean {
		return true;
	}

	private uid = `xtyle-frame-${frameSeq++}`;
	private measure = new FrameMeasure(() => {
		if (this.isConnected && this.root.firstChild) this.render();
	});
	private stopKinds: (() => void) | null = null;
	private stopFrames: (() => void) | null = null;
	private attributeWatch: MutationObserver | null = null;
	private paramsProp: Record<string, unknown> | null = null;
	private last: FrameBindings | null = null;

	private fragment = new FragmentHost(this.root, manifest, fragmentSources, "frame", {
		applyIntent: () => {},
		afterApply: () => this.watch(),
	});

	static get observedAttributes(): string[] {
		return [...OWN_ATTRIBUTES, ...BUILT_IN_PARAM_ATTRIBUTES];
	}

	/** The kind that draws the frame: the attribute, else the kind of the theme frame `name` wears, else `shape`. */
	get kind(): string {
		return this.getAttribute("kind") || this.themeFrame()?.kind || "shape";
	}
	set kind(value: string | null | undefined) {
		this.reflectString("kind", value);
	}

	/** A theme frame to wear, by name: its kind and parameters, which `kind`, `params`, and the parameter attributes lay over. */
	get name(): string {
		return this.getAttribute("name") ?? "";
	}
	set name(value: string | null | undefined) {
		this.reflectString("name", value);
	}

	private themeFrame(): WornFrame | null {
		const name = this.getAttribute("name");
		return name ? getFrame(name) : null;
	}

	/** The frame's heading: set in the frame's own chrome when its kind places it there (a legend, a tab), else leading the content. */
	get heading(): string {
		return this.getAttribute("heading") ?? "";
	}
	set heading(value: string | null | undefined) {
		this.reflectString("heading", value);
	}

	/** The accessible name of a frame with no heading. */
	get label(): string {
		return this.getAttribute("label") ?? "";
	}
	set label(value: string | null | undefined) {
		this.reflectString("label", value);
	}

	/** The kind's parameters as an object; a parameter's own attribute wins over a key here. Set the property with an object, or the attribute with JSON. */
	get params(): Record<string, unknown> {
		return this.paramsProp ?? parseParams(this.getAttribute("params"));
	}
	set params(value: Record<string, unknown> | null | undefined) {
		this.paramsProp = value ?? null;
		if (this.root.firstChild) this.render();
	}

	/** The drawing on screen, or null before the frame has been measured. */
	get drawing(): FrameDrawing | null {
		return this.last?.measured ? this.last.drawing : null;
	}

	/** The parameters as given: the theme frame's, then `params`, then each declared parameter's attribute over it. */
	protected givenParams(): Record<string, unknown> {
		const worn = this.themeFrame();
		const given: Record<string, unknown> = { ...(worn && worn.kind === this.kind ? worn.params : {}), ...this.params };
		for (const param of getFrameKind(this.kind)?.params ?? []) {
			const attribute = frameParamAttribute(param.name);
			if (!this.hasAttribute(attribute)) continue;
			const raw = this.getAttribute(attribute) ?? "";
			given[param.name] = param.type === "boolean" ? raw !== "false" : raw;
		}
		return given;
	}

	attributeChangedCallback(): void {
		if (this.root.firstChild) this.render();
	}

	override connectedCallback(): void {
		this.adoptScaffoldId();
		this.stopKinds ??= onFrameKindsChanged(() => {
			if (this.root.firstChild) this.render();
		});
		this.stopFrames ??= onFramesChanged(() => {
			if (this.root.firstChild && this.hasAttribute("name")) this.render();
		});
		this.watchAttributes();
		super.connectedCallback();
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		this.stopKinds?.();
		this.stopKinds = null;
		this.stopFrames?.();
		this.stopFrames = null;
		this.attributeWatch?.disconnect();
		this.attributeWatch = null;
		this.measure.disconnect();
	}

	private adoptScaffoldId(): void {
		const scaffold = Array.from(this.children).find((child) => child.hasAttribute("data-frame"));
		const id = scaffold?.getAttribute("data-frame");
		if (id) this.uid = id;
	}

	private watchAttributes(): void {
		if (this.attributeWatch || typeof MutationObserver === "undefined") return;
		this.attributeWatch = new MutationObserver((records) => {
			if (!this.root.firstChild) return;
			const declared = (getFrameKind(this.kind)?.params ?? []).map((param) => frameParamAttribute(param.name));
			if (records.some(({ attributeName }) => attributeName && declared.includes(attributeName) && !BUILT_IN_PARAM_ATTRIBUTES.includes(attributeName))) this.render();
		});
		this.attributeWatch.observe(this, { attributes: true });
	}

	private ownPart(selector: string): HTMLElement | null {
		return this.root.querySelector<HTMLElement>(`[${selector}="${this.uid}"]`);
	}

	private watch(): void {
		this.measure.watch({ surface: this, title: this.ownPart("data-frame-title-text"), actions: this.ownPart("data-frame-actions-row") });
	}

	private shapeSignature(bindings: FrameBindings): string {
		return `${bindings.titled}|${Boolean(bindings.heading)}`;
	}

	private warnAbout(kind: string, params: Record<string, unknown>): void {
		const definition = getFrameKind(kind);
		if (!definition) {
			this.warnIfStillUnregistered(kind);
			return;
		}
		const declared = definition.params.map((param) => frameParamAttribute(param.name));
		for (const attribute of BUILT_IN_PARAM_ATTRIBUTES) {
			if (this.hasAttribute(attribute) && !declared.includes(attribute)) {
				warnOnce(`xtyle-frame: "${attribute}" is ${JSON.stringify(this.getAttribute(attribute))}, but the "${kind}" kind takes no such parameter, so it was left out.`);
			}
		}
		for (const issue of resolveFrameParams(definition.params, params).issues) warnOnce(`xtyle-frame: ${issue.message}.`);
	}

	private warnIfStillUnregistered(kind: string): void {
		const check = () =>
			setTimeout(() => {
				if (this.isConnected && this.kind === kind && !getFrameKind(kind)) {
					warnOnce(`xtyle-frame: no frame kind is registered as "${kind}", so it draws no chrome.`);
				}
			});
		if (document.readyState === "complete") check();
		else window.addEventListener("load", check, { once: true });
	}

	protected template(): string {
		return "";
	}

	protected override render(): void {
		this.adoptComponentSheet();
		this.fragment.ensureScaffold(frameHostCss);
		const kind = this.kind;
		const params = this.givenParams();
		this.warnAbout(kind, params);
		const bindings = frameBindings({
			uid: this.uid,
			kind,
			params,
			heading: this.heading || null,
			label: this.label || null,
			hasActions: this.fragment.hasSlotted("actions"),
			box: this.measure.box ?? this.measure.read({ surface: this, title: this.ownPart("data-frame-title-text"), actions: this.ownPart("data-frame-actions-row") }),
			length: computedLengths(this),
		});
		this.last = bindings;
		this.fragment.reshapeIfChanged(this.shapeSignature(bindings));
		this.fragment.update(bindings as unknown as Record<string, unknown>);
	}
}

define("xtyle-frame", XtyleFrame);
