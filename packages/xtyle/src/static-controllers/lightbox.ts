import { fillLightboxViewer, type LightboxTarget } from "../markup/lightbox-viewer.js";
import { openStaticDialog, wireDialogs } from "./dialog.js";
import { closestTo, observe, once, scopeOf, upgraded, within, type ControllerRoot } from "./shared.js";

export type { LightboxTarget } from "../markup/lightbox-viewer.js";

const TRIGGER = "[data-xtyle-lightbox]";
const VIEWER = "xtyle-dialog[data-xtyle-lightbox-viewer]";

/**
 * Read what a `[data-xtyle-lightbox]` trigger opens: explicit `data-lightbox-*` overrides first (a
 * full-size source distinct from the thumbnail), then the trigger's own `<img>` or the first one inside
 * it. `null` when there is no source, so a bare marker with no image does nothing.
 */
export function lightboxTarget(trigger: Element): LightboxTarget | null {
	const img = trigger.matches("img") ? (trigger as HTMLImageElement) : trigger.querySelector<HTMLImageElement>("img");
	const src = trigger.getAttribute("data-lightbox-src") ?? img?.currentSrc ?? img?.getAttribute("src") ?? "";
	if (!src) return null;
	return {
		src,
		alt: trigger.getAttribute("data-lightbox-alt") ?? img?.getAttribute("alt") ?? "",
		caption: trigger.getAttribute("data-lightbox-caption") ?? undefined,
	};
}

function viewerFor(root: ControllerRoot): HTMLElement | null {
	return scopeOf(root).querySelector<HTMLElement>(VIEWER) ?? document.querySelector<HTMLElement>(VIEWER);
}

/**
 * Show `target` in the server-rendered lightbox viewer (the static `<Lightbox />`, or the one a static
 * `<Image lightbox />` carries). Returns `false` when the page has no viewer to open.
 */
export function openStaticLightbox(target: LightboxTarget, root: ControllerRoot = document): boolean {
	const viewer = viewerFor(root);
	if (!viewer) return false;
	fillLightboxViewer(viewer, target);
	openStaticDialog(viewer);
	return true;
}

function handledElsewhere(trigger: Element): boolean {
	if (upgraded("xtyle-image") && trigger.matches("xtyle-image")) return true;
	return upgraded("xtyle-lightbox") && trigger.ownerDocument.querySelector("xtyle-lightbox") !== null;
}

function promote(marked: Element): void {
	const trigger = (marked.matches("xtyle-image") && marked.querySelector(".xtyle-image__frame")) || marked;
	if (trigger.matches("a, button")) return;
	if (!trigger.hasAttribute("tabindex")) trigger.setAttribute("tabindex", "0");
	if (!trigger.hasAttribute("role")) trigger.setAttribute("role", "button");
	if (!trigger.hasAttribute("aria-label")) {
		const alt = lightboxTarget(marked)?.alt;
		trigger.setAttribute("aria-label", alt ? `View image: ${alt}` : "View image");
	}
}

/**
 * Make every `[data-xtyle-lightbox]` under `root` open the page's static lightbox viewer, with no element
 * runtime and no sandbox. The viewer is a server-rendered `<xtyle-dialog class="xtyle-lightbox">`, so its
 * scrim, close button, focus trap, and Escape come from the same dialog every other xtyle modal uses.
 *
 * Triggers that are not natively interactive are made keyboard-operable (`role="button"`, `tabindex`,
 * an `aria-label`), and Enter or Space opens them. A trigger something else already answers (a live
 * `<xtyle-lightbox>` controller, or an upgraded `<xtyle-image lightbox>`) is left to it.
 *
 * @returns a function that removes the listeners
 */
export function wireLightboxes(root: ControllerRoot = document): () => void {
	return once("lightboxes", root, () => {
		wireDialogs(root);
		const open = (event: Event): void => {
			const trigger = closestTo(event, TRIGGER);
			if (!trigger || handledElsewhere(trigger)) return;
			const target = lightboxTarget(trigger);
			if (target && openStaticLightbox(target, root)) event.preventDefault();
		};
		const onKeydown = (event: KeyboardEvent): void => {
			if (event.key !== "Enter" && event.key !== " ") return;
			const trigger = closestTo(event, TRIGGER);
			if (trigger && !trigger.matches("a, button")) open(event);
		};
		const promoteAll = (): void => {
			for (const trigger of within(root, TRIGGER)) if (!handledElsewhere(trigger)) promote(trigger);
		};

		root.addEventListener("click", open);
		root.addEventListener("keydown", onKeydown as EventListener);
		promoteAll();
		const unobserve = observe(root, { childList: true, subtree: true }, promoteAll);

		return () => {
			root.removeEventListener("click", open);
			root.removeEventListener("keydown", onKeydown as EventListener);
			unobserve();
		};
	});
}
