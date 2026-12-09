const DEFAULT_OWNER = "default";
const FALLBACK_ID = "xtyle-skin";

const skins = new Map<string, string>();
let sheet: CSSStyleSheet | null = null;

/** Options for {@link registerSkin}. */
export interface SkinOptions {
	/** Who the CSS belongs to. A second registration under the same owner replaces the first, and
	 * {@link unregisterSkin} takes it back out. Defaults to `"default"`. */
	owner?: string;
}

function skinText(): string {
	return [...skins.values()].join("\n");
}

/**
 * The shared constructable sheet every registered skin lands in. Each shadow-rendering element adopts
 * it after the component sheet, and {@link registerSkin} adopts it into the document for light-DOM
 * renders, so one sheet reaches both. Returns the same instance across calls, and null outside a DOM.
 */
export function skinStyleSheet(): CSSStyleSheet | null {
	if (typeof CSSStyleSheet === "undefined") return null;
	if (!sheet) {
		sheet = new CSSStyleSheet();
		sheet.replaceSync(skinText());
	}
	return sheet;
}

const shadowRoots = new Set<ShadowRoot>();

export function placeSkinSheet(root: Document | ShadowRoot = document): void {
	if (typeof document === "undefined") return;
	if (root !== document) shadowRoots.add(root as ShadowRoot);
	const text = skinText();
	const shared = skinStyleSheet();
	if (shared && Array.isArray(root.adoptedStyleSheets)) {
		const rest = root.adoptedStyleSheets.filter((each) => each !== shared);
		root.adoptedStyleSheets = text ? [...rest, shared] : rest;
		return;
	}
	let mark = root.getElementById(FALLBACK_ID);
	if (!text) {
		mark?.remove();
		return;
	}
	if (!mark) {
		mark = document.createElement("style");
		mark.id = FALLBACK_ID;
	}
	mark.textContent = text;
	(root === document ? document.head : root).append(mark);
}

export function releaseSkinSheet(root: ShadowRoot): void {
	if (!shadowRoots.delete(root)) return;
	const shared = skinStyleSheet();
	if (shared && Array.isArray(root.adoptedStyleSheets)) {
		root.adoptedStyleSheets = root.adoptedStyleSheets.filter((each) => each !== shared);
	}
	root.getElementById(FALLBACK_ID)?.remove();
}

function refresh(): void {
	skinStyleSheet()?.replaceSync(skinText());
	placeSkinSheet();
	for (const root of shadowRoots) placeSkinSheet(root);
}

/**
 * Add CSS that reaches inside every xtyle element: the way a theme says how a component's insides
 * look when a token isn't enough. A component rendering behind a shadow root adopts the skin with its
 * own sheet, so `.xtyle-markdown__body strong { color: var(--accent) }` lands on a markdown body that
 * page CSS can't reach, and a light-DOM render picks the same rule up from the document.
 *
 * Skins apply in registration order, after the component sheet, so a skin outranks the component's own
 * rule at equal specificity. They're global: a skin meant for one subtree keys off a custom property the
 * subtree sets rather than a selector, since a selector inside a shadow root can't see the page around it.
 */
export function registerSkin(css: string, options: SkinOptions = {}): void {
	const owner = options.owner ?? DEFAULT_OWNER;
	skins.delete(owner);
	skins.set(owner, css);
	refresh();
}

/** Take an owner's skin back out. With nothing registered under the owner it does nothing. */
export function unregisterSkin(owner: string = DEFAULT_OWNER): void {
	if (!skins.delete(owner)) return;
	refresh();
}

/** The registered skins, owner to CSS, in the order they apply. */
export function listSkins(): Array<{ owner: string; css: string }> {
	return [...skins].map(([owner, css]) => ({ owner, css }));
}
