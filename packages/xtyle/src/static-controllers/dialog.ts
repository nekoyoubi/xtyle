import { handlerSelector } from "../fill-ops.js";
import dialogFill from "../elements/fragments/dialog/mod.manifest.json" with { type: "json" };
import { closestTo, observe, once, scopeOf, upgraded, within, type ControllerRoot } from "./shared.js";

const FILL_CLOSE = handlerSelector(dialogFill, "requestClose");

/** Why a static dialog closed, matching the reasons `<xtyle-dialog>` reports. */
export type StaticDialogCloseReason = "escape" | "backdrop" | "dismiss" | "api";

const DIALOG_TAG = "xtyle-dialog";
const OPEN_TRIGGER = "[data-xtyle-dialog-open]";
const CLOSE_TRIGGER = "[data-xtyle-dialog-close]";

const reasons = new WeakMap<HTMLElement, StaticDialogCloseReason>();
const wired = new WeakSet<HTMLDialogElement>();

function nativeDialog(host: Element): HTMLDialogElement | null {
	for (const dialog of host.querySelectorAll("dialog")) {
		if (dialog.closest(DIALOG_TAG) === host) return dialog;
	}
	return null;
}

function hostOf(node: Element | null): HTMLElement | null {
	return (node?.closest(DIALOG_TAG) as HTMLElement | null) ?? null;
}

function wireNative(host: HTMLElement, dialog: HTMLDialogElement): void {
	if (wired.has(dialog)) return;
	wired.add(dialog);
	dialog.addEventListener("cancel", () => {
		reasons.set(host, "escape");
		host.dispatchEvent(new Event("cancel", { bubbles: true, composed: true }));
	});
	dialog.addEventListener("close", () => {
		const reason = reasons.get(host) ?? "api";
		reasons.delete(host);
		if (host.hasAttribute("open")) host.removeAttribute("open");
		host.dispatchEvent(new CustomEvent("close", { bubbles: true, composed: true, detail: { reason } }));
	});
}

interface DialogElement extends HTMLElement {
	showModal(): void;
	close(reason?: string): void;
}

function live(host: HTMLElement): host is DialogElement {
	return upgraded(DIALOG_TAG) && typeof (host as Partial<DialogElement>).showModal === "function";
}

/**
 * Open a server-rendered `<xtyle-dialog>` as a modal with no element runtime: the native `<dialog>` it
 * holds supplies the focus trap, the scrim, Escape, and the top layer, exactly as it does for the
 * element. The host's `open` attribute follows, so a stylesheet or a script reads the same state either
 * way. A host the runtime has already upgraded is opened through the element instead.
 */
export function openStaticDialog(host: HTMLElement): void {
	if (live(host)) {
		host.showModal();
		return;
	}
	const dialog = nativeDialog(host);
	if (!dialog) return;
	wireNative(host, dialog);
	if (!host.hasAttribute("open")) host.setAttribute("open", "");
	if (!dialog.open) dialog.showModal();
}

/** Close a server-rendered `<xtyle-dialog>`, firing `close` on the host with `detail.reason`. */
export function closeStaticDialog(host: HTMLElement, reason: StaticDialogCloseReason = "api"): void {
	if (live(host)) {
		host.close(reason);
		return;
	}
	const dialog = nativeDialog(host);
	if (!dialog?.open) {
		host.removeAttribute("open");
		return;
	}
	reasons.set(host, reason);
	dialog.close();
}

function safeQuery(scope: Document | ShadowRoot, selector: string): Element | null {
	try {
		return scope.querySelector(selector);
	} catch {
		return null;
	}
}

function targetOf(trigger: Element, root: ControllerRoot): HTMLElement | null {
	const ref = trigger.getAttribute("data-xtyle-dialog-open");
	if (!ref) return null;
	const scope = scopeOf(root);
	const found = scope.getElementById(ref) ?? safeQuery(scope, ref);
	return found?.matches(DIALOG_TAG) ? (found as HTMLElement) : null;
}

/**
 * Make every server-rendered `<xtyle-dialog>` under `root` work without the element runtime.
 *
 * - a click on any `[data-xtyle-dialog-open="id"]` opens the dialog with that id
 * - the dialog's close button, any `[data-xtyle-dialog-close]` inside it, a press on the backdrop, and
 *   Escape close it, and the host fires `close` with the same `detail.reason` the element reports
 * - a host rendered with `open`, or given `open` later, opens; removing `open` closes it
 *
 * Once the element runtime defines `<xtyle-dialog>`, the element handles its own close button, backdrop,
 * and `open` attribute, and only the `[data-xtyle-dialog-open]` / `[data-xtyle-dialog-close]` triggers stay
 * here, driving the element through `showModal()` and `close()`, so a page works the same either way.
 *
 * @returns a function that removes the listeners
 */
export function wireDialogs(root: ControllerRoot = document): () => void {
	return once("dialogs", root, () => {
		const onClick = (event: Event): void => {
			const target = event.target as Element | null;
			const opener = closestTo(event, OPEN_TRIGGER);
			if (opener) {
				const host = targetOf(opener, root);
				if (host) {
					event.preventDefault();
					openStaticDialog(host);
				}
				return;
			}
			const trigger = closestTo(event, CLOSE_TRIGGER);
			const triggerHost = hostOf(trigger);
			if (trigger && triggerHost) {
				closeStaticDialog(triggerHost);
				return;
			}
			if (upgraded(DIALOG_TAG)) return;
			if (target instanceof HTMLDialogElement) {
				const host = hostOf(target);
				if (host && nativeDialog(host) === target) closeStaticDialog(host, "backdrop");
				return;
			}
			const closer = FILL_CLOSE ? closestTo(event, FILL_CLOSE) : null;
			const host = hostOf(closer);
			if (closer && host) closeStaticDialog(host, "dismiss");
		};

		const sync = (host: HTMLElement): void => {
			if (upgraded(DIALOG_TAG)) return;
			if (host.hasAttribute("open")) openStaticDialog(host);
			else closeStaticDialog(host);
		};

		root.addEventListener("click", onClick);
		const unobserve = observe(root, { attributes: true, attributeFilter: ["open"], subtree: true }, (records) => {
			for (const record of records) {
				if (record.target instanceof HTMLElement && record.target.matches(DIALOG_TAG)) sync(record.target);
			}
		});

		if (!upgraded(DIALOG_TAG)) {
			for (const host of within<HTMLElement>(root, DIALOG_TAG)) {
				const dialog = nativeDialog(host);
				if (dialog) wireNative(host, dialog);
				if (host.hasAttribute("open")) openStaticDialog(host);
			}
		}

		return () => {
			root.removeEventListener("click", onClick);
			unobserve();
		};
	});
}
