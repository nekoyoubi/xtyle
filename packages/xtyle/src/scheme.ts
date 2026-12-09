import { closestTo, once, upgraded } from "./static-controllers/shared.js";
import type { Scheme } from "./types.js";

/** Fired whenever a scheme toggle flips the scheme (bubbling, composed). `detail.scheme` is the scheme now in effect. */
export const SCHEME_CHANGE_EVENT = "xtyle:scheme-change";

/** Where a standalone scheme toggle persists the visitor's choice unless told otherwise. */
export const SCHEME_STORAGE_KEY = "xtyle.scheme";

const TOGGLE_TAG = "xtyle-scheme-toggle";
const SCOPE_TAG = "xtyle-theme-scope";

/**
 * What the document is rendering. `data-effective-scheme` wins over `data-scheme`: `data-scheme` is
 * what the visitor asked for, while an applied theme carries its own scheme regardless of it.
 */
export function documentScheme(): Scheme {
	if (typeof document === "undefined") return "dark";
	const root = document.documentElement;
	const effective = root.getAttribute("data-effective-scheme");
	if (effective === "light" || effective === "dark") return effective;
	return root.getAttribute("data-scheme") === "light" ? "light" : "dark";
}

/** Options for {@link setDocumentScheme}. */
export interface SetSchemeOptions {
	/** The `localStorage` key the choice persists under. Defaults to {@link SCHEME_STORAGE_KEY}. */
	storageKey?: string;
	/** What fires {@link SCHEME_CHANGE_EVENT}. Defaults to the document. */
	source?: EventTarget;
}

/**
 * Drive `:root[data-scheme]` to `next`, publish it as `data-effective-scheme`, persist it, and fire
 * {@link SCHEME_CHANGE_EVENT}. This is the whole of what a standalone scheme toggle does, with no
 * element runtime behind it, so a static page can flip its scheme for the cost of this module.
 */
export function setDocumentScheme(next: Scheme, options: SetSchemeOptions = {}): void {
	if (typeof document === "undefined") return;
	const root = document.documentElement;
	if (next === "light") root.setAttribute("data-scheme", "light");
	else root.removeAttribute("data-scheme");
	root.setAttribute("data-effective-scheme", next);
	try {
		localStorage.setItem(options.storageKey ?? SCHEME_STORAGE_KEY, next);
	} catch {}
	(options.source ?? document).dispatchEvent(
		new CustomEvent(SCHEME_CHANGE_EVENT, { detail: { scheme: next }, bubbles: true, composed: true }),
	);
}

function pinnedScheme(toggle: Element): Scheme | null {
	const pinned = toggle.getAttribute("scheme");
	return pinned === "light" || pinned === "dark" ? pinned : null;
}

interface SchemeScope extends Element {
	toggleScheme(): void;
}

function owningScope(toggle: Element): SchemeScope | null {
	const scope = toggle.closest(SCOPE_TAG);
	return scope && typeof (scope as Partial<SchemeScope>).toggleScheme === "function" ? (scope as SchemeScope) : null;
}

/**
 * Make every server-rendered `<xtyle-scheme-toggle>` under `root` work without the element runtime.
 *
 * One delegated click listener does what the element would: flip the scheme, persist it, and fire
 * {@link SCHEME_CHANGE_EVENT} from the toggle. The glyph follows on its own, because the stylesheet
 * keys it off `data-effective-scheme`. The moment the real element is defined (a page that also
 * loads `@xtyle/core/elements`), this steps aside and the element handles its own clicks, so the
 * two never both flip. A toggle inside an `<xtyle-theme-scope>` drives the scope, as the element does.
 *
 * @returns a function that removes the listener
 */
export function wireSchemeToggles(root: Document | ShadowRoot | HTMLElement = document): () => void {
	return once("schemes", root, () => {
		const onClick = (event: Event): void => {
			if (upgraded(TOGGLE_TAG)) return;
			const toggle = closestTo(event, TOGGLE_TAG);
			if (!toggle || !root.contains(toggle)) return;
			const scope = owningScope(toggle);
			if (scope) {
				scope.toggleScheme();
				return;
			}
			const current = pinnedScheme(toggle) ?? documentScheme();
			setDocumentScheme(current === "light" ? "dark" : "light", {
				storageKey: toggle.getAttribute("storage-key") ?? SCHEME_STORAGE_KEY,
				source: toggle,
			});
		};
		root.addEventListener("click", onClick);
		return () => root.removeEventListener("click", onClick);
	});
}
