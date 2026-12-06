/** The host attributes that name or describe a component. Spread into a component's `observedAttributes`. */
export const NAME_ATTRIBUTES = ["aria-label", "aria-labelledby", "aria-description", "aria-describedby"] as const;

/** Whether an attribute is one of {@link NAME_ATTRIBUTES}. */
export function isNameAttribute(name: string | null | undefined): boolean {
	return NAME_ATTRIBUTES.some((attribute) => attribute === name);
}

/** Whether the host carries a non-empty `aria-label` or `aria-labelledby`. */
/** Whether the host sits under `aria-hidden="true"`, so assistive tech skips it and it needs no name. */
export function hiddenFromAssistiveTech(host: Element): boolean {
	return host.closest('[aria-hidden="true"]') !== null;
}

export function hasHostName(host: Element): boolean {
	return nonEmpty(host.getAttribute("aria-label")) !== null || nonEmpty(host.getAttribute("aria-labelledby")) !== null;
}

interface ForwardedName {
	label: string | null;
	labelledby: string | null;
	ownLabel: string | null;
	ownLabelledby: string | null;
}

const forwarded = new WeakMap<Element, ForwardedName>();

function nonEmpty(value: string | null): string | null {
	const trimmed = value?.trim() ?? "";
	return trimmed ? trimmed : null;
}

function byId(root: Node, id: string): Element | null {
	const scope = root as Partial<Document> & Partial<Element>;
	if (typeof scope.getElementById === "function") return scope.getElementById.call(root, id);
	if (typeof scope.querySelector === "function") {
		return scope.querySelector.call(root, `[id="${id.replace(/["\\]/g, "\\$&")}"]`);
	}
	return null;
}

function referencedText(refs: string, find: (id: string) => Element | null): string | null {
	const parts = ids(refs)
		.map(find)
		.map((el) => nonEmpty(el?.getAttribute("aria-label") ?? null) ?? el?.textContent ?? "")
		.map((text) => text.replace(/\s+/g, " ").trim())
		.filter(Boolean);
	return parts.length ? parts.join(" ") : null;
}

type Name = Pick<ForwardedName, "label" | "labelledby">;

/** Options for {@link forwardAccessibleName}. */
export interface ForwardNameOptions {
	/** Whether the host's own `aria-label` / `aria-labelledby` names the target. `false` leaves only the
	 * repair of the target's own IDREFs. Defaults to `true`. */
	hostName?: boolean;
}

function ids(value: string): string[] {
	return value.split(/\s+/).filter(Boolean);
}

function requestedName(host: Element, target: Element): Name | null {
	const label = nonEmpty(host.getAttribute("aria-label"));
	if (label) return { label, labelledby: null };
	const refs = nonEmpty(host.getAttribute("aria-labelledby"));
	if (!refs) return null;
	if (host.getRootNode() === target.getRootNode()) return { label: null, labelledby: refs };
	const outer = host.getRootNode();
	const text = referencedText(refs, (id) => byId(outer, id));
	return text ? { label: text, labelledby: null } : null;
}

function repairedName(host: Element, target: Element, own: string | null): Name | null {
	const refs = nonEmpty(own);
	if (!refs) return null;
	const inner = target.getRootNode();
	if (ids(refs).every((id) => byId(inner, id))) return null;
	const outer = host.getRootNode();
	const text = referencedText(refs, (id) => byId(inner, id) ?? byId(outer, id));
	return text ? { label: text, labelledby: null } : null;
}

function awaitsParse(host: Element, target: Element, lists: Array<string | null>): boolean {
	if (host.ownerDocument?.readyState !== "loading") return false;
	const inner = target.getRootNode();
	const outer = host.getRootNode();
	return lists.some((list) => ids(list ?? "").some((id) => !byId(inner, id) && !byId(outer, id)));
}

const retrying = new WeakSet<Element>();

function retryAfterParse(host: Element, target: Element, options: ForwardNameOptions): void {
	if (retrying.has(target)) return;
	retrying.add(target);
	host.ownerDocument.addEventListener(
		"DOMContentLoaded",
		() => {
			retrying.delete(target);
			if (target.isConnected) forwardAccessibleName(host, target, options);
		},
		{ once: true },
	);
}

function write(target: Element, attr: string, value: string | null): void {
	if (value === null) target.removeAttribute(attr);
	else if (target.getAttribute(attr) !== value) target.setAttribute(attr, value);
}

/**
 * Carry the host's `aria-label` / `aria-labelledby` onto the inner element that holds the role. A
 * roleless custom element cannot be named, so a name written on the host reaches assistive tech only
 * once it sits on `target`. Whatever name the target carried of its own is set aside while the host's
 * applies and restored when the host's attributes are removed. Without a host name, a target whose own
 * `aria-labelledby` names an id outside its root is named by that element's text instead. An id the
 * parser has not reached yet is retried once the document finishes loading. Safe to call on every render.
 */
export function forwardAccessibleName(
	host: Element,
	target: Element | null | undefined,
	options: ForwardNameOptions = {},
): void {
	if (!target) return;
	forwardName(host, target, options);
	forwardAccessibleDescription(host, target);
}

function forwardName(host: Element, target: Element, options: ForwardNameOptions): void {
	const prior = forwarded.get(target);
	if (prior) {
		const label = target.getAttribute("aria-label");
		const labelledby = target.getAttribute("aria-labelledby");
		if (label !== prior.label) prior.ownLabel = label;
		if (labelledby !== prior.labelledby) prior.ownLabelledby = labelledby;
	}
	const ownLabelledby = prior ? prior.ownLabelledby : target.getAttribute("aria-labelledby");
	const hostRefs = options.hostName === false ? null : host.getAttribute("aria-labelledby");
	if (awaitsParse(host, target, [hostRefs, ownLabelledby, host.getAttribute("aria-describedby")])) retryAfterParse(host, target, options);
	const name =
		(options.hostName === false ? null : requestedName(host, target)) ?? repairedName(host, target, ownLabelledby);
	if (!name) {
		if (!prior) return;
		forwarded.delete(target);
		write(target, "aria-label", prior.ownLabel);
		write(target, "aria-labelledby", prior.ownLabelledby);
		return;
	}
	const state = prior ?? {
		label: null,
		labelledby: null,
		ownLabel: target.getAttribute("aria-label"),
		ownLabelledby: target.getAttribute("aria-labelledby"),
	};
	state.label = name.label;
	state.labelledby = name.labelledby;
	forwarded.set(target, state);
	write(target, "aria-label", name.label);
	write(target, "aria-labelledby", name.labelledby);
}

interface ForwardedDescription {
	describedby: string | null;
	description: string | null;
	ownDescribedby: string | null;
	ownDescription: string | null;
}

const described = new WeakMap<Element, ForwardedDescription>();

function requestedDescription(host: Element, target: Element): Pick<ForwardedDescription, "describedby" | "description"> | null {
	const refs = nonEmpty(host.getAttribute("aria-describedby"));
	const text = nonEmpty(host.getAttribute("aria-description"));
	if (refs && host.getRootNode() === target.getRootNode()) return { describedby: refs, description: text };
	const resolved = refs ? referencedText(refs, (id) => byId(host.getRootNode(), id)) : null;
	const description = [resolved, text].filter(Boolean).join(" ") || null;
	return description ? { describedby: null, description } : null;
}

/**
 * Carry the host's `aria-describedby` / `aria-description` onto the inner element that holds the role,
 * as {@link forwardAccessibleName} does for the name. A `describedby` in the target's own tree is added
 * to whatever the target already points at, so a field's own hint stays in its description; one the
 * target can't reach across a shadow boundary is read as text into `aria-description`. Called by
 * `forwardAccessibleName`, so every component that forwards a name forwards a description too.
 */
export function forwardAccessibleDescription(host: Element, target: Element | null | undefined): void {
	if (!target) return;
	const prior = described.get(target);
	if (prior) {
		const describedby = target.getAttribute("aria-describedby");
		const description = target.getAttribute("aria-description");
		if (describedby !== prior.describedby) prior.ownDescribedby = describedby;
		if (description !== prior.description) prior.ownDescription = description;
	}
	const wanted = requestedDescription(host, target);
	if (!wanted) {
		if (!prior) return;
		described.delete(target);
		write(target, "aria-describedby", prior.ownDescribedby);
		write(target, "aria-description", prior.ownDescription);
		return;
	}
	const state = prior ?? {
		describedby: null,
		description: null,
		ownDescribedby: target.getAttribute("aria-describedby"),
		ownDescription: target.getAttribute("aria-description"),
	};
	const refs = [...ids(state.ownDescribedby ?? ""), ...ids(wanted.describedby ?? "")];
	state.describedby = refs.length ? [...new Set(refs)].join(" ") : null;
	state.description = wanted.description ?? state.ownDescription;
	described.set(target, state);
	write(target, "aria-describedby", state.describedby);
	write(target, "aria-description", state.description);
}
