import type { FragmentOp } from "@xriptjs/runtime";

/** One delegated handler a fill declares: the element inside its markup, the DOM event, and the sandbox
 * export that answers it with an intent. */
export interface HandlerDecl {
	selector: string;
	on: string;
	handler: string;
}

export function collectHandlers(manifest: unknown): HandlerDecl[] {
	const fills = (manifest as { fills?: Record<string, Array<{ handlers?: HandlerDecl[] }>> }).fills ?? {};
	const out: HandlerDecl[] = [];
	for (const list of Object.values(fills)) {
		for (const fill of list) {
			if (fill.handlers) out.push(...fill.handlers);
		}
	}
	return out;
}

export function handlerSelector(manifest: unknown, handler: string): string | null {
	const selectors = collectHandlers(manifest)
		.filter((decl) => decl.handler === handler)
		.map((decl) => decl.selector);
	return selectors.length ? selectors.join(", ") : null;
}

export function datasetKey(dataset: Record<string, string | undefined>): string {
	return JSON.stringify(Object.keys(dataset).sort().map((key) => [key, dataset[key]]));
}

export function applyOp(el: Element, op: FragmentOp): void {
	switch (op.op) {
		case "replaceChildren":
			el.innerHTML = String(op.value ?? "");
			break;
		case "setProp":
		case "setAttr": {
			const prop = op.prop ?? op.attr;
			if (prop) {
				const value = String(op.value ?? "");
				if (value === "") el.removeAttribute(prop);
				else el.setAttribute(prop, value);
			}
			break;
		}
		case "toggle":
			(el as HTMLElement).hidden = !op.value;
			break;
		case "addClass":
			el.classList.add(String(op.value));
			break;
		case "removeClass":
			el.classList.remove(String(op.value));
			break;
		case "setText":
			el.textContent = String(op.value ?? "");
			break;
	}
}

/**
 * Apply a fill's op buffer to a live root — the browser half of the pair whose other half is
 * `applyOpsToHtml` in `elements/fragment-ssr`. A component renders through both over its life
 * (the build-time string rewrite, then this against the DOM), so the two must agree on every op:
 * a divergence shows up only for a reader who never reaches the second one. `owns` limits it to the
 * nodes one component draws, where a light-DOM component can hold another of its kind.
 */
export function applyOps(root: ParentNode, ops: readonly FragmentOp[], owns: (el: Element) => boolean = () => true): void {
	for (const op of ops) {
		for (const el of root.querySelectorAll(op.selector)) {
			if (owns(el)) applyOp(el, op);
		}
	}
}
