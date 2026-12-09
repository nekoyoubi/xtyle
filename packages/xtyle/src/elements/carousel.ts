import { XtyleElement, define, type StyleMode } from "./base.js";
import {
	CAROUSEL_CONTROLS,
	CAROUSEL_DIRECTIONS,
	CAROUSEL_TRANSITIONS,
	resolveVocab,
	type CarouselTransition,
	type CarouselDirection,
} from "../vocab.js";
import { FragmentHost, type FragmentIntent } from "./fragment-host.js";
import { manifest, fragmentSources } from "./fragments/carousel/source.generated.js";
import { iconBody } from "../icon-registry.js";
import { CAROUSEL_DEFAULT_INTERVAL } from "../carousel-defaults.js";

/** The glyphs a carousel can draw — the four directional arrows and the play/pause pair — resolved
 * against the live roster so a mod reskin of any of them reaches the sandbox. */
function carouselIconBodies(): Record<string, string | null> {
	const names = ["chevron-left", "chevron-right", "chevron-up", "chevron-down", "play", "pause"];
	return Object.fromEntries(names.map((name) => [name, iconBody(name) ?? null]));
}

const SETTLE_MS = 600;

let carouselSeq = 0;

/**
 * A scroll-snap carousel of slotted slides. The chrome it invents — the viewport, the track, the
 * control bar, the prev/next arrows, the dots rail, and the play toggle — is drawn by the
 * `component.carousel` fragment, so an app can reskin or restructure any of it. The element keeps
 * the behavior: the scroll math, the intersection observer, the keyboard, autoplay, and the seam
 * clones that make `loop` continuous. The slides stay the consumer's own nodes, relocated into the
 * fill's track, so framework content stays live.
 */
export class XtyleCarousel extends XtyleElement {
	/**
	 * Light DOM, never a shadow root: the shared component sheet styles the carousel through
	 * `xtyle-carousel …` descendant selectors (the direction axis, the overlay controls, the
	 * stacked transitions), and a descendant combinator cannot cross a shadow boundary.
	 */
	protected override get styleMode(): StyleMode {
		return "scoped";
	}

	private uid = `xtyle-carousel-${carouselSeq++}`;
	private fragment = new FragmentHost(this.root, manifest, fragmentSources, "carousel", {
		applyIntent: (intent, event) => this.applyIntent(intent, event),
		afterApply: () => this.afterApply(),
	});

	static override readonly ownedData = ["data-controls", "data-enhanced"];

	static get observedAttributes(): string[] {
		return ["label", "autoplay", "interval", "loop", "controls", "dots", "transition", "direction", "pause-on-hover"];
	}

	private controller: AbortController | null = null;
	private observer: IntersectionObserver | null = null;
	private autoplayTimer = 0;
	private settleTimer = 0;
	private retryHandle = 0;
	private retried = false;
	private programmatic = false;
	private mq = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
	private index = 0;
	private slides: HTMLElement[] = [];
	private track: HTMLElement | null = null;
	private paused = false;
	private liveEl: HTMLElement | null = null;
	private announcedIndex = 0;
	private leadingClone: HTMLElement | null = null;
	private trailingClone: HTMLElement | null = null;
	private hasClones = false;
	private pendingSeam: number | null = null;
	private shape = "";
	private remounting = true;

	get label(): string {
		return this.getAttribute("label") ?? "";
	}
	set label(value: string) {
		this.setAttribute("label", value);
	}

	get autoplay(): boolean {
		return this.hasAttribute("autoplay");
	}
	set autoplay(value: boolean) {
		this.toggleAttribute("autoplay", value);
	}

	get interval(): number {
		const raw = Number(this.getAttribute("interval"));
		return Number.isFinite(raw) && raw > 0 ? raw : CAROUSEL_DEFAULT_INTERVAL;
	}
	set interval(value: number) {
		this.setAttribute("interval", String(value));
	}

	get loop(): boolean {
		return this.hasAttribute("loop");
	}
	set loop(value: boolean) {
		this.toggleAttribute("loop", value);
	}

	/** Where the prev/next arrows sit: `bar` (default, below the track), `overlay` (on the slides,
	 * left/right edges), or `none`. */
	get controlsMode(): "bar" | "overlay" | "none" {
		const value = resolveVocab(this.getAttribute("controls"), CAROUSEL_CONTROLS, "true", "carousel controls");
		if (value === "false") return "none";
		if (value === "overlay") return "overlay";
		return "bar";
	}

	get controls(): boolean {
		return this.controlsMode !== "none";
	}

	get dots(): boolean {
		return this.getAttribute("dots") !== "false";
	}

	/** Whether hovering or focusing the carousel pauses autoplay (default true). Set `false` for a
	 * decorative carousel that should keep cycling under the pointer, e.g. an Image hover-preview. */
	get pauseOnHover(): boolean {
		return this.getAttribute("pause-on-hover") !== "false";
	}

	get transition(): CarouselTransition {
		return resolveVocab(this.getAttribute("transition"), CAROUSEL_TRANSITIONS, "slide", "carousel transition");
	}

	/** A stacked transition (`fade` / `scale` / `flip`) overlays the slides and cross-fades the active
	 * one, rather than scrolling a track; it has no scroll, no seam clones, and no scroll observer. */
	private get stacked(): boolean {
		return this.transition !== "slide";
	}

	get direction(): CarouselDirection {
		return resolveVocab(this.getAttribute("direction"), CAROUSEL_DIRECTIONS, "right", "carousel direction");
	}

	/** `up` / `down` scroll a vertical track; `right` / `left` a horizontal one. The reverse sense
	 * (`left` / `up`) is pure CSS (a `*-reverse` flex track), so the scroll math stays offset-based. */
	private get vertical(): boolean {
		return this.direction === "up" || this.direction === "down";
	}

	/** The active scroll offset of a slide along the track's axis. */
	private offsetOf(el: HTMLElement): number {
		return this.vertical ? el.offsetTop : el.offsetLeft;
	}

	/** Scroll the track to an axis offset. */
	private scrollTrackTo(offset: number, behavior: ScrollBehavior): void {
		this.track?.scrollTo(this.vertical ? { top: offset, behavior } : { left: offset, behavior });
	}

	/** The track's current scroll position along its axis. */
	private get trackScroll(): number {
		if (!this.track) return 0;
		return this.vertical ? this.track.scrollTop : this.track.scrollLeft;
	}

	override connectedCallback(): void {
		super.connectedCallback();
		this.observeChildren();
		this.activate();
	}

	protected override isOwnPaint(node: Node | null): boolean {
		return this.fragment.ownsPaint(node);
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		if (this.retryHandle && typeof cancelAnimationFrame === "function") cancelAnimationFrame(this.retryHandle);
		this.retryHandle = 0;
		this.teardown();
	}

	attributeChangedCallback(name: string): void {
		if (name === "label") this.setAttribute("aria-label", this.label || "Carousel");
		if (!this.scaffolded) return;
		this.render();
		if (name === "autoplay" || name === "interval") this.syncAutoplay();
	}

	private get reducedMotion(): boolean {
		return this.mq?.matches ?? false;
	}

	private get showPlay(): boolean {
		return this.autoplay && !this.reducedMotion;
	}

	private get lastIndex(): number {
		return this.slides.length - 1;
	}

	/**
	 * The nearest element carrying `marker` that belongs to *this* carousel's own fill. A carousel can
	 * hold another carousel in a slide, and in light DOM both trees are one — so a plain query would
	 * happily return the inner track, or (since the host reflects `data-controls` for the overlay mode)
	 * the inner carousel element itself. The fill's chrome is always plain markup under this element and
	 * under no other component, which is what this walk asks for.
	 */
	private own<T extends HTMLElement>(marker: string): T | null {
		for (const candidate of this.querySelectorAll<T>(`[${marker}]`)) {
			if (candidate.tagName.includes("-")) continue;
			let parent = candidate.parentElement;
			let foreign = false;
			while (parent && parent !== this) {
				if (parent.tagName.includes("-")) {
					foreign = true;
					break;
				}
				parent = parent.parentElement;
			}
			if (!foreign) return candidate;
		}
		return null;
	}

	private get scaffolded(): boolean {
		return this.own("data-root") !== null;
	}

	private get bindings(): Record<string, unknown> {
		return {
			uid: this.uid,
			slideCount: this.slides.length,
			index: this.index,
			controls: this.controlsMode,
			dots: this.dots,
			showPlay: this.showPlay,
			playing: !this.paused,
			loop: this.loop,
			label: this.label,
			direction: this.direction,
			iconBodies: carouselIconBodies(),
		};
	}

	/** What the fill's structure depends on: a change here rebuilds the control bar (and, through the
	 * mount's slot relocation, the track's children), rather than patching the nodes in place. */
	private shapeSignature(): string {
		return [
			this.slides.length,
			this.controlsMode,
			this.dots,
			this.showPlay,
			this.loop,
			this.stacked,
			this.direction,
		].join("|");
	}

	protected template(): string {
		return "";
	}

	/**
	 * A framework binding can connect the element before it has appended the slides (Svelte creates
	 * the custom element, then fills it), and the scaffold paint captures whatever children are there
	 * at that moment — so scaffolding an empty carousel would strand every slide that arrives after.
	 * Wait a frame for the children to land before painting anything.
	 */
	private scheduleRetry(): void {
		if (this.retried || typeof requestAnimationFrame !== "function") return;
		this.retried = true;
		this.retryHandle = requestAnimationFrame(() => {
			this.retryHandle = 0;
			if (this.isConnected) this.render();
		});
	}

	private hasSlideChildren(): boolean {
		return Array.from(this.children).some((child) => child instanceof HTMLElement);
	}

	private checkVocab(): void {
		void this.controlsMode;
		void this.transition;
		void this.direction;
	}

	protected override render(): void {
		this.checkVocab();
		if (!this.scaffolded && !this.hasSlideChildren()) {
			this.scheduleRetry();
			return;
		}
		this.adoptComponentSheet();
		this.fragment.ensureScaffold("");
		this.claimScaffold();
		if (this.fragment.recaptureSlotted()) {
			this.fragment.remount();
			this.remounting = true;
		}
		this.slides = this.fragment.slottedNodes().filter((node): node is HTMLElement => node instanceof HTMLElement);
		if (this.slides.length === 0) return;
		this.index = Math.min(this.index, this.lastIndex);
		const shape = this.shapeSignature();
		if (shape !== this.shape) {
			this.fragment.remount();
			this.remounting = true;
			this.shape = shape;
		}
		this.reflectHostState();
		this.fragment.update(this.bindings);
		this.announce();
	}

	/** Stamp this instance's id onto the two scaffold nodes the fill's ops address, so an outer
	 * carousel's ops can never land on an inner one's track or control bar. Every control the fill
	 * draws carries the same id, keyed from `bindings.uid`. */
	private claimScaffold(): void {
		this.own("data-track")?.setAttribute("data-uid", this.uid);
		this.own("data-controls")?.setAttribute("data-uid", this.uid);
	}

	private reflectHostState(): void {
		this.setAttribute("role", "region");
		this.setAttribute("aria-roledescription", "carousel");
		this.setAttribute("aria-label", this.label || "Carousel");
		if (this.controlsMode === "overlay") this.setAttribute("data-controls", "overlay");
		else this.removeAttribute("data-controls");
	}

	/**
	 * The seam between the fill and the behavior. A `mount` rebuilds the control bar and re-places the
	 * consumer's slides into the fill's track, which drops the seam clones with them — so they are
	 * rebuilt here, after every mount, or `loop` silently stops wrapping.
	 */
	private afterApply(): void {
		const mounted = this.remounting;
		this.remounting = false;
		const track = this.own<HTMLElement>("data-track");
		if (track !== this.track) {
			this.teardown();
			this.track = track;
		}
		if (!this.track) return;
		this.decorateSlides();
		if (mounted) {
			this.syncClones();
			this.parkScroll();
		}
		this.ensureLive();
		this.activate();
		this.setAttribute("data-enhanced", "");
	}

	private decorateSlides(): void {
		for (const [i, slide] of this.slides.entries()) {
			slide.classList.add("xtyle-carousel__slide");
			slide.setAttribute("role", "group");
			slide.setAttribute("aria-roledescription", "slide");
			slide.setAttribute("aria-label", `${i + 1} of ${this.slides.length}`);
			if (!this.stacked) continue;
			const active = i === this.index;
			slide.classList.toggle("is-active", active);
			slide.inert = !active;
			if (active) slide.removeAttribute("aria-hidden");
			else slide.setAttribute("aria-hidden", "true");
		}
	}

	/** Build the seam clones when the loop wants them and they are absent (a fresh mount, or a `loop`
	 * that just turned on), and clear them when it doesn't. */
	private syncClones(): void {
		const wanted = this.loop && !this.stacked && this.slides.length >= 2 && this.track !== null;
		if (wanted && this.leadingClone?.isConnected && this.trailingClone?.isConnected) return;
		this.dropClones();
		if (wanted) this.buildClones();
	}

	private dropClones(): void {
		this.leadingClone?.remove();
		this.trailingClone?.remove();
		this.leadingClone = null;
		this.trailingClone = null;
		this.hasClones = false;
	}

	/** Prepend a clone of the last slide and append a clone of the first, so scrolling off either end
	 * lands on a look-alike that we then silently snap back from. */
	private buildClones(): void {
		const first = this.slides[0];
		const last = this.slides[this.lastIndex];
		if (!this.track || !first || !last) return;
		this.leadingClone = this.makeClone(last);
		this.trailingClone = this.makeClone(first);
		this.track.insertBefore(this.leadingClone, this.track.firstChild);
		this.track.appendChild(this.trailingClone);
		this.hasClones = true;
	}

	/** An inert, id-stripped, screen-reader-hidden copy of a slide, used as a seam look-alike. */
	private makeClone(slide: HTMLElement): HTMLElement {
		const clone = slide.cloneNode(true) as HTMLElement;
		clone.removeAttribute("id");
		for (const withId of clone.querySelectorAll("[id]")) withId.removeAttribute("id");
		clone.setAttribute("data-clone", "");
		clone.setAttribute("aria-hidden", "true");
		clone.removeAttribute("aria-label");
		clone.inert = true;
		return clone;
	}

	/** Park the track on the active slide. With clones that also means resting just past the leading
	 * one, so the loop has room to scroll backward into it on the very first `prev`. The second pass
	 * runs after layout, when the freshly-placed slides finally have offsets. */
	private parkScroll(): void {
		if (this.stacked || !this.track) return;
		const park = (): void => {
			const slide = this.slides[this.index];
			if (this.track && slide) this.scrollTrackTo(this.offsetOf(slide), "instant");
		};
		park();
		if (typeof requestAnimationFrame === "function") requestAnimationFrame(park);
	}

	private ensureLive(): void {
		if (this.liveEl?.isConnected) return;
		const live = document.createElement("div");
		live.className = "xtyle-carousel__live";
		live.setAttribute("role", "status");
		live.setAttribute("aria-live", "polite");
		this.fragment.ownNode(live);
		this.append(live);
		this.liveEl = live;
	}

	/** Announce only real changes, leaving the initial slide unspoken so nothing fires on load. */
	private announce(): void {
		if (!this.liveEl || this.index === this.announcedIndex) return;
		this.liveEl.textContent = `Slide ${this.index + 1} of ${this.slides.length}`;
		this.announcedIndex = this.index;
	}

	private activate(): void {
		if (!this.track || this.controller) return;
		this.controller = new AbortController();
		this.wire(this.controller.signal);
		if (!this.stacked) this.observeSlides();
		this.syncAutoplay();
	}

	/**
	 * Whether an event came from this carousel's own chrome rather than from a carousel nested inside
	 * one of its slides. Both the fill's delegated handlers and the keyboard listener sit on the host,
	 * so an inner carousel's button click or arrow key bubbles straight through this one — and would
	 * page both.
	 */
	private ownsEvent(event: Event): boolean {
		for (const node of event.composedPath()) {
			if (node === this) return true;
			if (node instanceof HTMLElement && node !== event.target && node.tagName.includes("-")) return false;
		}
		return false;
	}

	private applyIntent(intent: FragmentIntent, event: Event): void {
		if (!this.ownsEvent(event)) return;
		if (intent.nudge) this.go(this.index + (intent.nudge > 0 ? 1 : -1));
		if (intent.select !== undefined) {
			const target = Number(intent.select);
			if (Number.isFinite(target)) this.go(target);
		}
		if (intent.togglePlay) this.togglePlay();
	}

	private wire(signal: AbortSignal): void {
		this.addEventListener(
			"keydown",
			(event) => {
				if (!this.ownsEvent(event)) return;
				const prevKey = this.vertical ? "ArrowUp" : "ArrowLeft";
				const nextKey = this.vertical ? "ArrowDown" : "ArrowRight";
				if (event.key === prevKey) {
					event.preventDefault();
					this.go(this.index - 1);
				} else if (event.key === nextKey) {
					event.preventDefault();
					this.go(this.index + 1);
				} else if (event.key === "Home") {
					event.preventDefault();
					this.go(0);
				} else if (event.key === "End") {
					event.preventDefault();
					this.go(this.lastIndex);
				}
			},
			{ signal },
		);

		if (this.pauseOnHover) {
			this.addEventListener("pointerenter", () => this.stopAutoplay(), { signal });
			this.addEventListener("focusin", () => this.stopAutoplay(), { signal });
			this.addEventListener("pointerleave", () => this.resumeAutoplay(), { signal });
			this.addEventListener("focusout", () => this.resumeAutoplay(), { signal });
		}

		this.track?.addEventListener("scrollend", () => this.onSettle(), { signal });
	}

	private observeSlides(): void {
		if (typeof IntersectionObserver === "undefined" || !this.track) return;
		this.observer = new IntersectionObserver(
			(entries) => {
				if (this.programmatic) return;
				let best: { i: number; ratio: number } | null = null;
				for (const entry of entries) {
					const i = this.slides.indexOf(entry.target as HTMLElement);
					if (i < 0) continue;
					if (entry.isIntersecting && (!best || entry.intersectionRatio > best.ratio)) {
						best = { i, ratio: entry.intersectionRatio };
					}
				}
				if (best && best.i !== this.index) {
					this.index = best.i;
					this.render();
				}
			},
			{ root: this.track, threshold: [0.5, 0.75, 1] },
		);
		for (const slide of this.slides) this.observer.observe(slide);
	}

	/** Scroll to a real slide by index and mark it active. */
	private snapToIndex(index: number, behavior: ScrollBehavior): void {
		const slide = this.slides[index];
		if (!slide || !this.track) return;
		this.scrollTrackTo(this.offsetOf(slide), behavior);
		this.index = index;
		this.render();
	}

	private go(target: number): void {
		const n = this.slides.length;
		if (n === 0) return;

		if (this.stacked) {
			this.index = this.loop ? (target + n) % n : Math.max(0, Math.min(n - 1, target));
			this.render();
			return;
		}

		if (!this.track) return;
		if (this.pendingSeam != null) this.finishSeam();

		if (this.hasClones && !this.reducedMotion) {
			if (target >= n) return this.seamTo(this.trailingClone, 0);
			if (target < 0) return this.seamTo(this.leadingClone, this.lastIndex);
		}

		const i = this.loop ? (target + n) % n : Math.max(0, Math.min(n - 1, target));
		this.programmatic = true;
		this.snapToIndex(i, this.reducedMotion ? "instant" : "smooth");
		this.armSettle();
	}

	private seamTo(clone: HTMLElement | null, realIndex: number): void {
		const real = this.slides[realIndex];
		if (!clone || !real || !this.track) return;
		this.programmatic = true;
		this.pendingSeam = this.offsetOf(real);
		this.index = realIndex;
		this.render();
		this.scrollTrackTo(this.offsetOf(clone), "smooth");
		this.armSettle();
	}

	/** Jump (no animation) from a seam clone to the real slide it mirrors. `instant` is required over
	 * `auto` here: the track's CSS `scroll-behavior: smooth` would turn an `auto` scroll into a visible
	 * rewind, which is the exact jank the seam exists to avoid. */
	private finishSeam(): void {
		if (this.pendingSeam == null || !this.track) return;
		const offset = this.pendingSeam;
		this.pendingSeam = null;
		this.scrollTrackTo(offset, "instant");
	}

	/** Fallback settle timer for engines without `scrollend`; a touch longer than one smooth slide so
	 * it never cuts the animation short. */
	private armSettle(): void {
		window.clearTimeout(this.settleTimer);
		this.settleTimer = window.setTimeout(() => this.onSettle(), SETTLE_MS + 150);
	}

	private onSettle(): void {
		if (this.pendingSeam != null) {
			this.finishSeam();
			window.clearTimeout(this.settleTimer);
			this.settleTimer = window.setTimeout(() => (this.programmatic = false), 80);
			return;
		}
		this.programmatic = false;
		if (this.hasClones) this.correctClonePosition();
	}

	/** A manual swipe can leave the track resting on a seam clone; snap it to the real mirror slide. */
	private correctClonePosition(): void {
		if (!this.track) return;
		const offset = this.trackScroll;
		const near = (clone: HTMLElement | null): boolean => clone != null && Math.abs(offset - this.offsetOf(clone)) < 4;
		if (near(this.trailingClone)) this.snapToIndex(0, "instant");
		else if (near(this.leadingClone)) this.snapToIndex(this.lastIndex, "instant");
	}

	/** Toggle the user's persistent play/pause intent. Delegates the start/stop to `syncAutoplay` so
	 * the one autoplay-eligibility guard stays the single source, and re-renders so the fill repaints
	 * the toggle. */
	private togglePlay(): void {
		this.paused = !this.paused;
		this.syncAutoplay();
		this.render();
	}

	private syncAutoplay(): void {
		if (this.autoplay && !this.reducedMotion && !this.paused) this.startAutoplay();
		else this.stopAutoplay();
	}

	private startAutoplay(): void {
		this.stopAutoplay();
		this.autoplayTimer = window.setInterval(() => this.go(this.index + 1), this.interval);
	}

	private stopAutoplay(): void {
		if (this.autoplayTimer) {
			window.clearInterval(this.autoplayTimer);
			this.autoplayTimer = 0;
		}
	}

	private resumeAutoplay(): void {
		if (this.autoplay && !this.reducedMotion && !this.paused && !this.autoplayTimer) this.startAutoplay();
	}

	private teardown(): void {
		this.controller?.abort();
		this.controller = null;
		this.observer?.disconnect();
		this.observer = null;
		this.stopAutoplay();
		window.clearTimeout(this.settleTimer);
		this.settleTimer = 0;
		this.pendingSeam = null;
		this.programmatic = false;
	}
}

define("xtyle-carousel", XtyleCarousel);
