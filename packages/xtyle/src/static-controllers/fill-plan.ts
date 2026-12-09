import { applyOps, datasetKey } from "../fill-ops.js";
import type { FragmentIntent } from "../elements/fragment-host.js";
import type { StaticFillPlan } from "../elements/fragment-ssr.js";

export const FILL_PLAN = 'script[type="application/json"][data-xtyle-fill-plan]';

export type Owns = (node: Element) => boolean;

export function readFillPlan(host: Element, owns: Owns): StaticFillPlan | null {
	for (const script of host.querySelectorAll(FILL_PLAN)) {
		if (!owns(script)) continue;
		try {
			return JSON.parse(script.textContent ?? "") as StaticFillPlan;
		} catch {
			return null;
		}
	}
	return null;
}

export function applyFillState(host: Element, plan: StaticFillPlan, key: string, owns: Owns): void {
	const indices = plan.states[key];
	if (!indices) return;
	applyOps(
		host,
		indices.map((at) => plan.ops[at]!),
		owns,
	);
}

export function fillIntent(plan: StaticFillPlan, event: Event, owns: Owns): FragmentIntent | null {
	const from = event.target as Element | null;
	for (const handler of plan.handlers) {
		if (handler.on !== event.type) continue;
		const node = from?.closest?.(handler.selector) as HTMLElement | null | undefined;
		if (!node || !owns(node)) continue;
		const intent = handler.intents[datasetKey({ ...node.dataset })];
		if (intent) return intent;
	}
	return null;
}
