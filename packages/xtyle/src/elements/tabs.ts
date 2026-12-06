import { XtyleElement, define, readAttrOrProp, readBoolAttrOrProp, type StyleMode } from "./base.js";
import type { Size } from "../index.js";
import { tabsHostCss, type TabItemData, type TabsVariant, type TabsActivation, type TabsOverflow } from "../markup/index.js";
import { FragmentHost, type FragmentIntent } from "./fragment-host.js";
import { NAME_ATTRIBUTES, hiddenFromAssistiveTech } from "./accessible-name.js";
import { manifest, fragmentSources } from "./fragments/tabs/source.generated.js";
import { resolveVocab, TABS_ACTIVATIONS, TABS_VARIANTS, TABS_SIZES, TABS_OVERFLOWS } from "../vocab.js";

let tabsSeq = 0;

interface TabPair {
	tab: HTMLElement;
	panel: HTMLElement | null;
	disabled: boolean;
}

interface NavContext {
	keys: string[];
	enabledKeys: string[];
	activation: TabsActivation;
}

export class XtyleTabs extends XtyleElement {
	static override readonly delegatesFocus = true;
	protected override get styleMode(): StyleMode {
		return "auto";
	}

	private uid = `xtyle-tabs-${tabsSeq++}`;
	private fragment = new FragmentHost(this.root, manifest, fragmentSources, "tabs", {
		nameTarget: '[role="tablist"]',
		context: (handler) => (handler === "navKeydown" ? this.navContext() : undefined),
		applyIntent: (intent, event) => this.applyIntent(intent, event),
	});

	static get observedAttributes(): string[] {
		return ["variant", "size", "activation", "value", "label", "labelledby", "items", "sticky", "tablist", "fill", "overflow", ...NAME_ATTRIBUTES];
	}

	get variant(): TabsVariant {
		return resolveVocab(this.getAttribute("variant"), TABS_VARIANTS, "underline", "tabs variant");
	}
	set variant(value: TabsVariant) {
		this.setAttribute("variant", value);
	}

	get size(): Size {
		return resolveVocab(this.getAttribute("size"), TABS_SIZES, "md", "tabs size");
	}
	set size(value: Size) {
		this.setAttribute("size", value);
	}

	get overflow(): TabsOverflow {
		return resolveVocab(this.getAttribute("overflow"), TABS_OVERFLOWS, "wrap", "tabs overflow");
	}
	set overflow(value: TabsOverflow) {
		this.setAttribute("overflow", value);
	}

	get activation(): TabsActivation {
		return resolveVocab(this.getAttribute("activation"), TABS_ACTIVATIONS, "automatic", "tabs activation");
	}
	set activation(value: TabsActivation) {
		this.setAttribute("activation", value);
	}

	get value(): string | null {
		return this.getAttribute("value");
	}
	set value(value: string | null | undefined) {
		this.reflectString("value", value);
	}

	get sticky(): boolean {
		return this.hasAttribute("sticky");
	}
	set sticky(value: boolean) {
		this.reflectBoolean("sticky", value);
	}

	/** Take the remaining height of a bounded parent and scroll the active panel rather than overflowing it. */
	get fill(): boolean {
		return this.hasAttribute("fill");
	}
	set fill(value: boolean) {
		this.reflectBoolean("fill", value);
	}

	get tablist(): boolean {
		return this.hasAttribute("tablist");
	}
	set tablist(value: boolean) {
		this.reflectBoolean("tablist", value);
	}

	get items(): TabItemData[] {
		const raw = this.getAttribute("items");
		if (!raw) return [];
		try {
			const parsed = JSON.parse(raw);
			return Array.isArray(parsed) ? parsed : [];
		} catch {
			console.warn("xtyle-tabs: `items` is not valid JSON; reading the light-DOM tabs instead.");
			return [];
		}
	}
	set items(value: TabItemData[] | null | undefined) {
		if (value == null) this.removeAttribute("items");
		else this.setAttribute("items", JSON.stringify(value));
	}

	private settleHandle = 0;

	override connectedCallback(): void {
		super.connectedCallback();
		this.observeChildren();
		this.scheduleSettle();
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		if (this.settleHandle && typeof cancelAnimationFrame !== "undefined") {
			cancelAnimationFrame(this.settleHandle);
		}
		this.settleHandle = 0;
	}

	/**
	 * Re-assert the panel↔slot mapping once the DOM settles after connect. A view-transition
	 * swap (Astro's ClientRouter) or a framework re-render can connect this element while a
	 * stale panel from the outgoing tree is still present, inflating the panel query and
	 * shifting the index-based slot assignment by one — which leaves the last panel unslotted,
	 * and an unslotted node inherits nothing, so its themed content renders unstyled until the
	 * next render. A second pass on the next frame runs against the settled child set.
	 */
	private scheduleSettle(): void {
		if (typeof requestAnimationFrame === "undefined") return;
		if (this.settleHandle) cancelAnimationFrame(this.settleHandle);
		this.settleHandle = requestAnimationFrame(() => {
			this.settleHandle = 0;
			if (this.isConnected && this.root.firstChild) this.render();
		});
	}

	attributeChangedCallback(): void {
		if (this.root.firstChild) this.render();
	}

	/**
	 * `data-xtyle-tab` / `data-xtyle-panel` are the markers that survive every host. Astro consumes a
	 * child's `slot` attribute to route it through its own `<slot name>`, so `slot="tab"` never reaches
	 * the element there; it stays supported for plain HTML and Svelte, which pass it through untouched.
	 */
	private get pairs(): TabPair[] {
		const direct = (Array.from(this.children) as HTMLElement[]).filter((el) => !el.hasAttribute("data-root"));
		const isPanelSlot = (slot: string | null) => slot === "panel" || (slot?.startsWith("panel-") ?? false);
		const isTabSlot = (slot: string | null) => slot === "tab" || (slot?.startsWith("label-") ?? false);
		let tabs = direct.filter((el) => el.hasAttribute("data-xtyle-tab") || isTabSlot(el.getAttribute("slot")));
		let panels = direct.filter((el) => el.hasAttribute("data-xtyle-panel") || isPanelSlot(el.getAttribute("slot")));
		if (tabs.length === 0) {
			tabs = direct.filter((el) => el.tagName === "BUTTON");
			panels = direct.filter((el) => el.tagName !== "BUTTON");
		}
		return tabs.map((tab, i) => ({
			tab,
			panel: panels[i] ?? null,
			disabled: readBoolAttrOrProp(tab, "disabled") || tab.getAttribute("aria-disabled") === "true",
		}));
	}

	/**
	 * Project each light-DOM panel through its own named slot so live framework
	 * content stays mounted and reactive — the snapshot path would freeze it to
	 * static HTML and strip handlers and effects.
	 */
	private assignPanelSlots(): void {
		if (this.items.length > 0) return;
		this.pairs.forEach((pair, i) => {
			pair.tab.setAttribute("slot", `label-${i}`);
			if (!this.tablist) pair.panel?.setAttribute("slot", `panel-${i}`);
		});
	}

	/**
	 * The tabs a composed (Astro SSR) scaffold already holds. Slotted authoring that went through the
	 * server binding has no pairable children left — the authored label and panel sit inside the fill's
	 * own regions — so identity and state are read back off the rendered tab strip instead. Safe
	 * because the `update` hook only ever toggles attributes; it never rebuilds the structure, so the
	 * authored content (nested components included) is never re-rendered or lost.
	 */
	private composedItems(): TabItemData[] | null {
		const scaffold = Array.from(this.children).find((el) => el.hasAttribute("data-root"));
		const tablist = scaffold?.querySelector("[data-tablist]");
		if (!scaffold || !tablist) return null;
		return Array.from(tablist.children).map((tab, i) => ({
			label: "",
			labelSlot: `label-${i}`,
			panel: "",
			panelSlot: `panel-${i}`,
			value: tab.getAttribute("data-key") ?? String(i),
			disabled: tab.hasAttribute("disabled") || tab.getAttribute("aria-disabled") === "true",
		}));
	}

	private get markupItems(): TabItemData[] {
		const fromAttr = this.items;
		if (fromAttr.length > 0) return fromAttr;
		const composed = this.composedItems();
		if (composed) return composed;
		return this.pairs.map((pair, i) => ({
			label: "",
			labelSlot: `label-${i}`,
			panel: "",
			panelSlot: `panel-${i}`,
			value: readAttrOrProp(pair.tab, "data-value") ?? readAttrOrProp(pair.tab, "value") ?? String(i),
			disabled: pair.disabled,
		}));
	}

	private get bindings(): Record<string, unknown> {
		return {
			tabs: this.markupItems.map((item, i) => ({
				key: item.value ?? String(i),
				label: item.label,
				labelSlot: item.labelSlot,
				panelSlot: item.panelSlot,
				panel: item.panel ?? "",
				disabled: item.disabled,
			})),
			activeId: this.value,
			variant: this.variant,
			size: this.size,
			overflow: this.overflow,
			sticky: this.sticky,
			fill: this.fill,
			tablist: this.tablist,
			label: this.getAttribute("label"),
			labelledby: this.getAttribute("labelledby"),
			uid: this.uid,
		};
	}

	private navContext(): NavContext {
		const items = this.markupItems;
		const keys = items.map((item, i) => item.value ?? String(i));
		const enabledKeys = items
			.map((item, i) => ({ key: item.value ?? String(i), disabled: item.disabled }))
			.filter((entry) => !entry.disabled)
			.map((entry) => entry.key);
		return { keys, enabledKeys, activation: this.activation };
	}

	private applyIntent(intent: FragmentIntent, event: Event): void {
		if (intent.preventDefault) event.preventDefault();
		if (intent.select !== undefined) {
			this.setAttribute("value", intent.select);
			this.dispatchEvent(new CustomEvent("change", { bubbles: true, composed: true, detail: { value: intent.select } }));
		}
		if (intent.focus !== undefined) {
			const tab = this.root.querySelector<HTMLElement>(`[role="tab"][data-key="${CSS.escape(intent.focus)}"]`);
			tab?.focus();
		}
	}

	private warnIfUnnamed(): void {
		if (hiddenFromAssistiveTech(this)) return;
		if (!this.getAttribute("label") && !this.getAttribute("labelledby")) {
			console.warn(
				"xtyle-tabs: no accessible name. Provide a `label` or `labelledby` so the tablist is announced.",
			);
		}
	}

	private warnedUnmapped = false;

	/**
	 * Slotted mode maps children by marker, so a framework that claims `slot` before the element
	 * sees it (Astro's `<slot name>` consumes the attribute) leaves nothing to match and the strip
	 * renders empty with no other symptom. Name the cause rather than let it fail silently.
	 */
	private warnIfUnmapped(): void {
		if (this.warnedUnmapped || this.items.length > 0 || this.pairs.length > 0) return;
		const authored = Array.from(this.children).filter((el) => !el.hasAttribute("data-root"));
		if (authored.length === 0) return;
		this.warnedUnmapped = true;
		console.warn(
			"xtyle-tabs: has children but matched no tabs. Mark each tab with `slot=\"tab\"` or `data-xtyle-tab`, and each panel with `slot=\"panel\"` or `data-xtyle-panel`. Under Astro use the `data-` markers: its own named-slot handling consumes `slot`.",
		);
	}

	protected template(): string {
		return "";
	}

	private shapeSignature(): string {
		const items = this.markupItems.map((item, i) =>
			JSON.stringify([item.value ?? String(i), item.disabled ? 1 : 0, item.label ?? "", item.panel ?? ""]),
		);
		return `${this.tablist}|${items.join("\u0000")}`;
	}

	private checkVocab(): void {
		void this.activation;
	}

	protected override render(): void {
		this.assignPanelSlots();
		this.adoptComponentSheet();
		this.fragment.ensureScaffold(tabsHostCss);
		this.fragment.reshapeIfChanged(this.shapeSignature());
		this.fragment.update(this.bindings);
		this.warnIfUnnamed();
		this.warnIfUnmapped();
		this.checkVocab();
	}
}

define("xtyle-tabs", XtyleTabs);
