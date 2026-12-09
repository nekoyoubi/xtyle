import { wireCarousels } from "./carousel.js";
import { wireDialogs } from "./dialog.js";
import { wireLightboxes } from "./lightbox.js";
import { wireSchemeToggles } from "../scheme.js";
import type { ControllerRoot } from "./shared.js";

export { wireCarousels } from "./carousel.js";
export { wireDialogs, openStaticDialog, closeStaticDialog, type StaticDialogCloseReason } from "./dialog.js";
export { wireLightboxes, openStaticLightbox, lightboxTarget, type LightboxTarget } from "./lightbox.js";
export { wireSchemeToggles, documentScheme, setDocumentScheme } from "../scheme.js";
export type { ControllerRoot } from "./shared.js";

/** A static controller: wires every component it drives under a root, and answers the function that unwires them. */
export type StaticController = (root: ControllerRoot) => () => void;

const controllers = new Map<string, StaticController>([
	["carousel", wireCarousels],
	["dialog", wireDialogs],
	["lightbox", wireLightboxes],
	["scheme-toggle", wireSchemeToggles],
]);

/**
 * Add a static controller {@link wireStatic} runs, for a component a mod or an app adds. Last-wins on the
 * name, so naming a built-in (`carousel`, `dialog`, `lightbox`, `scheme-toggle`) replaces it.
 */
export function registerStaticController(name: string, wire: StaticController): void {
	controllers.set(name, wire);
}

/**
 * Wire every static controller at once: carousels, dialogs, lightboxes, scheme toggles, and any added with
 * {@link registerStaticController}. Each built-in is also exported on its own, and the static Astro wrappers
 * import only the one they need, so a page that calls this pays for all of them and a page that doesn't pays
 * for what it renders.
 *
 * @returns a function that removes them all
 */
export function wireStatic(root: ControllerRoot = document): () => void {
	const unwire = [...controllers.values()].map((wire) => wire(root));
	return () => unwire.forEach((release) => release());
}
