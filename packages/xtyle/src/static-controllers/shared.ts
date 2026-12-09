/** A root a static controller listens under: the document, a shadow root, or one element's subtree. */
export type ControllerRoot = Document | ShadowRoot | HTMLElement;

/** Whether the element runtime has defined `tag`, in which case the element drives itself and a static controller stands aside. */
export function upgraded(tag: string): boolean {
	return typeof customElements !== "undefined" && customElements.get(tag) !== undefined;
}

/** The document or shadow root `root` lives in, where an id or a page-wide viewer is looked up. */
export function scopeOf(root: ControllerRoot): Document | ShadowRoot {
	return isElement(root) ? (root.getRootNode() as Document | ShadowRoot) : root;
}

function observedNode(root: ControllerRoot): Node {
	return root.nodeType === 9 ? (root as Document).documentElement : root;
}

export function closestTo(event: Event, selector: string): Element | null {
	return (event.target as Element | null)?.closest?.(selector) ?? null;
}

export function observe(root: ControllerRoot, init: MutationObserverInit, callback: MutationCallback): () => void {
	if (typeof MutationObserver === "undefined") return () => {};
	const observer = new MutationObserver(callback);
	observer.observe(observedNode(root), init);
	return () => observer.disconnect();
}

function isElement(root: ControllerRoot): root is HTMLElement {
	return root.nodeType === 1;
}

/** The elements under `root` matching `selector`, `root` itself included when it matches. */
export function within<T extends Element>(root: ControllerRoot, selector: string): T[] {
	const found = Array.from(root.querySelectorAll<T>(selector));
	if (isElement(root) && root.matches(selector)) found.unshift(root as unknown as T);
	return found;
}

/**
 * Wire `root` once per `key`, however many components on a page each ask for the same controller. Every
 * static wrapper emits its controller's script, and a page of six dialogs must not end up with six
 * listeners each opening the same dialog.
 */
export function once(key: string, root: ControllerRoot, wire: () => () => void): () => void {
	const store = root as unknown as Record<string, (() => void) | undefined>;
	const mark = `__xtyleStatic_${key}`;
	const existing = store[mark];
	if (existing) return existing;
	const unwire = wire();
	const release = (): void => {
		unwire();
		delete store[mark];
	};
	store[mark] = release;
	return release;
}
