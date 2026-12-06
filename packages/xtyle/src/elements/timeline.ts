import { XtyleElement, define, type StyleMode } from "./base.js";
import { FragmentHost } from "./fragment-host.js";
import { manifest, fragmentSources } from "./fragments/timeline/source.generated.js";
import { readListData, timelineListHtml, type TimelineEntry } from "../markup/data-lists.js";
import { parseList } from "./parse-list.js";


function attributesOf(el: Element): Record<string, string> {
	const out: Record<string, string> = {};
	for (const attr of Array.from(el.attributes)) out[attr.name] = attr.value;
	return out;
}

/**
 * A vertical activity feed. The element owns the reading of the authored `<ol>` — which `<li>`s are
 * events, which one is last, and re-reading them whenever the list changes. The dot and the
 * connector rail are the component's own furniture, so the fill renders them as real nodes around
 * each event's authored content — a mod can swap the dot for a per-event icon or draw the rail as a
 * dashed line.
 */
export class XtyleTimeline extends XtyleElement {
	protected override get styleMode(): StyleMode {
		return "scoped";
	}

	private fragment = new FragmentHost(this.root, manifest, fragmentSources, "timeline", {
		applyIntent: () => {},
		afterApply: () => this.placeContent(),
	});

	private observer: MutationObserver | null = null;
	private list: Element | null = null;
	private authored = new WeakMap<Element, Node[]>();
	private awaitingParse = false;

	override connectedCallback(): void {
		if (this.deferUntilParsed()) return;
		super.connectedCallback();
		this.watch();
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		this.observer?.disconnect();
	}

	/**
	 * An element upgrades as its own start tag is parsed, so its list may not exist yet. Painting the
	 * fill then would leave the parser appending the authored list *after* the rendered events, so the
	 * first render waits for the parse to finish. A client-created element (a framework, `createElement`)
	 * already has its children by `connectedCallback` and renders immediately.
	 */
	private deferUntilParsed(): boolean {
		if (typeof document === "undefined" || document.readyState !== "loading") return false;
		if (!this.awaitingParse) {
			this.awaitingParse = true;
			document.addEventListener(
				"DOMContentLoaded",
				() => {
					this.awaitingParse = false;
					if (this.isConnected) this.connectedCallback();
				},
				{ once: true },
			);
		}
		return true;
	}

	/**
	 * Adopt the authored list. It is detached from the element (the fill owns the rendered structure)
	 * but kept alive and referenced, so a framework re-rendering its own `<ol>` still mutates a node
	 * the observer is watching — which is what re-reads the feed.
	 */
	private syncList(): void {
		const found = Array.from(this.children).find(
			(child) => (child.tagName === "OL" || child.tagName === "UL") && !child.hasAttribute("data-root"),
		);
		if (found && found !== this.list) {
			this.list = found;
			this.listFromData = "";
			found.remove();
			this.fragment.remount();
			return;
		}
		if (found || (this.list && !this.listFromData)) return;
		const entries = this.events;
		const source = JSON.stringify(entries);
		if (source === this.listFromData) return;
		this.listFromData = entries.length ? source : "";
		this.list = entries.length
			? parseList(timelineListHtml(entries))
			: null;
		this.fragment.remount();
	}

	private listFromData = "";
	private eventsProp: TimelineEntry[] | null = null;
	private rendered = false;

	static get observedAttributes(): string[] {
		return ["events"];
	}

	attributeChangedCallback(): void {
		if (this.rendered) this.render();
	}

	/** The events, when built from data rather than an authored `<ol>`: a title, or `{ title, time?, text?, tone? }`.
	 * An authored list wins when both are present. */
	get events(): TimelineEntry[] {
		return readListData(this.eventsProp, this.getAttribute("events"));
	}
	set events(value: TimelineEntry[] | null | undefined) {
		this.eventsProp = value ?? null;
		if (this.rendered) this.render();
	}

	/** Each authored event and the nodes it contributes. Once relocated into the fill's content region
	 * an event's `<li>` is empty, so the nodes are read from the held map rather than re-read as nothing. */
	private items(): { li: Element; nodes: Node[] }[] {
		if (!this.list) return [];
		return Array.from(this.list.children)
			.filter((child) => child.tagName === "LI")
			.map((li) => {
				const live = Array.from(li.childNodes);
				if (live.length > 0) this.authored.set(li, live);
				return { li, nodes: this.authored.get(li) ?? [] };
			});
	}

	private get bindings(): Record<string, unknown> {
		const items = this.items();
		return {
			events: items.map(({ li }, index) => ({
				index,
				last: index === items.length - 1,
				attrs: attributesOf(li),
			})),
		};
	}

	/** A changed event count is a structural change the patch ops can't express (an event's dot, rail,
	 * and content region are three nodes, and the rail is dropped on the last one), so it rebuilds
	 * rather than patches. */
	private shapeSignature(): string {
		return String(this.items().length);
	}

	/** Move each event's authored content into the fill's content region. Nodes are relocated, never
	 * serialized, so framework-owned content stays mounted and reactive. */
	private placeContent(): void {
		this.observer?.disconnect();
		this.items().forEach(({ nodes }, index) => {
			if (nodes.length === 0) return;
			const region = this.querySelector(`[data-slot="event-${index}"]`);
			if (!region) return;
			if (region.firstChild === nodes[0] && region.lastChild === nodes[nodes.length - 1]) return;
			region.replaceChildren(...nodes);
		});
		this.watch();
	}

	/** Watch the element for a swapped-in list, and the list itself for added, removed, or rebuilt
	 * events. Every write this element makes happens with the observer detached, so its own relocation
	 * can never re-trigger it. */
	private watch(): void {
		if (typeof MutationObserver === "undefined" || !this.isConnected) return;
		if (!this.observer) {
			this.observer = new MutationObserver(() => {
				if (this.isConnected) this.render();
			});
		}
		this.observer.observe(this, { childList: true });
		if (this.list) this.observer.observe(this.list, { childList: true, subtree: true });
	}

	protected template(): string {
		return "";
	}

	protected override render(): void {
		this.observer?.disconnect();
		this.rendered = true;
		this.classList.add("xtyle-timeline");
		this.syncList();
		this.adoptComponentSheet();
		this.fragment.ensureScaffold("");
		this.fragment.reshapeIfChanged(this.shapeSignature());
		this.fragment.update(this.bindings);
		this.watch();
	}
}

define("xtyle-timeline", XtyleTimeline);
