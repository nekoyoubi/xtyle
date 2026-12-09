import { CAROUSEL_DEFAULT_INTERVAL, carouselStateKey } from "../carousel-defaults.js";
import type { FragmentIntent } from "../elements/fragment-host.js";
import type { StaticFillPlan } from "../elements/fragment-ssr.js";
import { applyFillState, fillIntent, readFillPlan } from "./fill-plan.js";
import { observe, once, upgraded, within, type ControllerRoot } from "./shared.js";

const CAROUSEL_TAG = "xtyle-carousel";
const SETTLE_FALLBACK_MS = 150;

function ownedBy(host: Element, node: Element): boolean {
	return node.closest(CAROUSEL_TAG) === host;
}

function own<T extends Element>(host: Element, selector: string): T | null {
	for (const node of host.querySelectorAll<T>(selector)) if (ownedBy(host, node)) return node;
	return null;
}

function prefersReducedMotion(): boolean {
	return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

class StaticCarousel {
	private index = 0;
	private paused = false;
	private timer = 0;
	private settleTimer = 0;
	private readonly controller = new AbortController();
	private readonly slides: HTMLElement[];
	private readonly live: HTMLElement;
	private readonly plan: StaticFillPlan | null;
	private readonly owns = (node: Element): boolean => ownedBy(this.host, node);

	constructor(
		private readonly host: HTMLElement,
		private readonly track: HTMLElement,
	) {
		this.slides = Array.from(track.children).filter(
			(node): node is HTMLElement => node instanceof HTMLElement && !node.hasAttribute("data-clone"),
		);
		this.plan = readFillPlan(host, this.owns);
		this.live = this.liveRegion();
		this.decorate();
		this.wire();
		host.setAttribute("data-enhanced", "");
		this.sync();
		this.syncAutoplay();
	}

	private get vertical(): boolean {
		const direction = this.host.getAttribute("direction");
		return direction === "up" || direction === "down";
	}

	private get stacked(): boolean {
		const transition = this.host.getAttribute("transition");
		return transition === "fade" || transition === "scale" || transition === "flip";
	}

	private get loop(): boolean {
		return this.host.hasAttribute("loop");
	}

	private get interval(): number {
		const raw = Number(this.host.getAttribute("interval"));
		return Number.isFinite(raw) && raw > 0 ? raw : CAROUSEL_DEFAULT_INTERVAL;
	}

	private get autoplay(): boolean {
		return this.host.hasAttribute("autoplay") && !prefersReducedMotion();
	}

	private liveRegion(): HTMLElement {
		const live = document.createElement("div");
		live.className = "xtyle-carousel__live";
		live.setAttribute("role", "status");
		live.setAttribute("aria-live", "polite");
		this.host.append(live);
		return live;
	}

	private decorate(): void {
		const label = this.host.getAttribute("label") || "Carousel";
		this.host.setAttribute("role", "region");
		this.host.setAttribute("aria-roledescription", "carousel");
		this.host.setAttribute("aria-label", label);
		if (this.host.getAttribute("controls") === "overlay") this.host.setAttribute("data-controls", "overlay");
		this.slides.forEach((slide, i) => {
			slide.classList.add("xtyle-carousel__slide");
			slide.setAttribute("role", "group");
			slide.setAttribute("aria-roledescription", "slide");
			slide.setAttribute("aria-label", `${i + 1} of ${this.slides.length}`);
		});
		if (!this.autoplay) for (const toggle of this.playToggles()) toggle.hidden = true;
	}

	private playToggles(): HTMLElement[] {
		const selectors = (this.plan?.handlers ?? []).filter((handler) => Object.values(handler.intents).some((intent) => intent.togglePlay)).map((handler) => handler.selector);
		if (selectors.length === 0) return [];
		return Array.from(this.host.querySelectorAll<HTMLElement>(selectors.join(", "))).filter(this.owns);
	}

	private offsetOf(slide: HTMLElement): number {
		return this.vertical ? slide.offsetTop : slide.offsetLeft;
	}

	private go(target: number, announce = true): void {
		const n = this.slides.length;
		if (n === 0) return;
		const next = this.loop ? (target + n) % n : Math.max(0, Math.min(n - 1, target));
		this.index = next;
		if (!this.stacked) {
			const slide = this.slides[next];
			const behavior: ScrollBehavior = prefersReducedMotion() ? "instant" : "smooth";
			if (slide) this.track.scrollTo(this.vertical ? { top: this.offsetOf(slide), behavior } : { left: this.offsetOf(slide), behavior });
		}
		this.sync(announce);
	}

	private sync(announce = false): void {
		if (this.stacked) {
			this.slides.forEach((slide, i) => {
				const active = i === this.index;
				slide.classList.toggle("is-active", active);
				slide.inert = !active;
				if (active) slide.removeAttribute("aria-hidden");
				else slide.setAttribute("aria-hidden", "true");
			});
		}
		if (this.plan) applyFillState(this.host, this.plan, carouselStateKey(this.index, !this.paused), this.owns);
		if (announce) this.live.textContent = `Slide ${this.index + 1} of ${this.slides.length}`;
	}

	private settle(): void {
		if (this.stacked) return;
		const position = this.vertical ? this.track.scrollTop : this.track.scrollLeft;
		let nearest = this.index;
		let distance = Infinity;
		this.slides.forEach((slide, i) => {
			const gap = Math.abs(this.offsetOf(slide) - position);
			if (gap < distance) {
				distance = gap;
				nearest = i;
			}
		});
		if (nearest !== this.index) {
			this.index = nearest;
			this.sync(true);
		}
	}

	private togglePlay(): void {
		this.paused = !this.paused;
		this.sync();
		this.syncAutoplay();
	}

	private applyIntent(intent: FragmentIntent): void {
		if (intent.nudge) this.go(this.index + (intent.nudge > 0 ? 1 : -1));
		if (intent.select !== undefined) this.go(Number(intent.select));
		if (intent.togglePlay) this.togglePlay();
	}

	private syncAutoplay(): void {
		this.stop();
		if (this.autoplay && !this.paused) this.timer = window.setInterval(() => this.go(this.index + 1, false), this.interval);
	}

	private stop(): void {
		if (this.timer) window.clearInterval(this.timer);
		this.timer = 0;
	}

	private resume(): void {
		if (this.autoplay && !this.paused && !this.timer) this.syncAutoplay();
	}

	private wire(): void {
		const { signal } = this.controller;
		const plan = this.plan;
		if (plan) {
			for (const type of new Set(plan.handlers.map((handler) => handler.on))) {
				this.host.addEventListener(
					type,
					(event) => {
						const intent = fillIntent(plan, event, this.owns);
						if (intent) this.applyIntent(intent);
					},
					{ signal },
				);
			}
		}
		this.host.addEventListener(
			"keydown",
			(event) => {
				const from = event.target as Element | null;
				if (!from || from.closest(CAROUSEL_TAG) !== this.host) return;
				const prevKey = this.vertical ? "ArrowUp" : "ArrowLeft";
				const nextKey = this.vertical ? "ArrowDown" : "ArrowRight";
				const moves: Record<string, number> = { [prevKey]: this.index - 1, [nextKey]: this.index + 1, Home: 0, End: this.slides.length - 1 };
				const target = moves[event.key];
				if (target === undefined) return;
				event.preventDefault();
				this.go(target);
			},
			{ signal },
		);
		if (this.host.getAttribute("pause-on-hover") !== "false") {
			this.host.addEventListener("pointerenter", () => this.stop(), { signal });
			this.host.addEventListener("focusin", () => this.stop(), { signal });
			this.host.addEventListener("pointerleave", () => this.resume(), { signal });
			this.host.addEventListener("focusout", () => this.resume(), { signal });
		}
		this.track.addEventListener("scrollend", () => this.settle(), { signal });
		this.track.addEventListener(
			"scroll",
			() => {
				window.clearTimeout(this.settleTimer);
				this.settleTimer = window.setTimeout(() => this.settle(), SETTLE_FALLBACK_MS);
			},
			{ signal, passive: true },
		);
	}

	destroy(): void {
		this.controller.abort();
		this.stop();
		window.clearTimeout(this.settleTimer);
		this.live.remove();
		this.host.removeAttribute("data-enhanced");
	}
}

const carousels = new WeakMap<HTMLElement, StaticCarousel>();

/**
 * Make every server-rendered `<xtyle-carousel>` under `root` work without the element runtime: the
 * keyboard, scroll settling, and autoplay that pauses on hover, on focus, and under reduced motion. The
 * static `<Carousel>` draws its arrows, dots, and play toggle through the carousel fill at build time and
 * carries the fill's plan (see `staticFillPlan` in `@xtyle/core/elements/ssr`), so those controls answer
 * and repaint through the fill's own handlers and update ops. Carousels added later, by a client-side
 * navigation or a script, are wired as they arrive.
 *
 * A carousel the element runtime has already defined is left to the element.
 *
 * @returns a function that stops every carousel it started
 */
export function wireCarousels(root: ControllerRoot = document): () => void {
	return once("carousels", root, () => {
		const started: HTMLElement[] = [];
		const startAll = (): void => {
			if (upgraded(CAROUSEL_TAG)) return;
			for (const host of within<HTMLElement>(root, CAROUSEL_TAG)) {
				if (carousels.has(host) || host.hasAttribute("data-enhanced")) continue;
				const track = own<HTMLElement>(host, "[data-track]");
				if (!track) continue;
				carousels.set(host, new StaticCarousel(host, track));
				started.push(host);
			}
		};
		startAll();
		const unobserve = observe(root, { childList: true, subtree: true }, startAll);
		return () => {
			unobserve();
			for (const host of started) {
				carousels.get(host)?.destroy();
				carousels.delete(host);
			}
			started.length = 0;
		};
	});
}
