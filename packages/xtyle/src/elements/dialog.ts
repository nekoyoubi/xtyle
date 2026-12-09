import { XtyleElement, define, type StyleMode } from "./base.js";
import { dialogHostCss, type DialogSize } from "../markup/index.js";
import { FragmentHost, type FragmentIntent } from "./fragment-host.js";
import { NAME_ATTRIBUTES, hasHostName, hiddenFromAssistiveTech } from "./accessible-name.js";
import { manifest, fragmentSources } from "./fragments/dialog/source.generated.js";
import { resolveVocab, DIALOG_SIZES } from "../vocab.js";
import { FrameWear, readFramePadding, type FramePadding, type WornFrameBindings } from "./frame-wear.js";
import type { FrameMeasureTargets } from "./frame-measure.js";

/** Why a dialog closed, so a consumer can tell an abandoned task from a finished one: `escape` for the
 * key, `backdrop` for a press outside, `dismiss` for the header's own close control, `swipe` for a sheet
 * dragged or flicked back to its edge, `api` for a script. */
export type DialogCloseReason = "escape" | "backdrop" | "dismiss" | "swipe" | "api";

export class XtyleDialog extends XtyleElement {
	protected override get styleMode(): StyleMode {
		return "auto";
	}

	private elementId = `xtyle-dialog-${Math.random().toString(36).slice(2, 8)}`;
	private rootWired = false;
	private wiredDialog: HTMLDialogElement | null = null;
	private fragment = new FragmentHost(this.root, manifest, fragmentSources, "dialog", {
		nameTarget: '[part="dialog"]',
		applyIntent: (intent, event) => this.applyIntent(intent, event),
		afterApply: () => {
			this.wireNative();
			this.syncOpen();
			this.wear.watch(this.frameTargets());
		},
	});
	private wear = new FrameWear(this, {
		target: "dialog",
		defaults: { fill: "surface-overlay", line: "surface-overlay-border" },
		onChange: () => {
			if (this.isConnected && this.root.firstChild) this.render();
		},
	});
	private wornFrame: WornFrameBindings | null = null;

	override connectedCallback(): void {
		this.wear.connect();
		super.connectedCallback();
	}

	override disconnectedCallback(): void {
		super.disconnectedCallback();
		this.wear.disconnect();
	}

	/** A theme frame to wear, by name. A `slice` frame is drawn as `border-image` by the theme's skin; a procedural
	 * kind is drawn for the dialog's box, a frame that sets its heading in its line or a tab setting it there. Left out, the dialog wears
	 * whatever frame the theme targets at `dialog`. */
	get frame(): string {
		return this.getAttribute("frame") ?? "";
	}
	set frame(value: string | null | undefined) {
		this.reflectString("frame", value);
	}

	/** Whether a procedural frame pads the dialog to clear it. `auto` (the default) holds the content clear of the
	 * frame; `none` draws the frame and leaves the header, body and footer their own padding. Either way
	 * `--xtyle-dialog-frame-padding` replaces the frame's padding. */
	get framePadding(): FramePadding {
		return readFramePadding(this, "dialog");
	}
	set framePadding(value: FramePadding) {
		this.setAttribute("frame-padding", value);
	}

	private frameTargets(): FrameMeasureTargets {
		return {
			surface: this.root.querySelector<HTMLElement>('[part="dialog"]'),
			title: this.root.querySelector<HTMLElement>("[data-dialog-title-text]"),
		};
	}

	static get observedAttributes(): string[] {
		return ["open", "size", "heading", "label", "labelledby", "close-label", "no-close-button", "frame", "frame-padding", ...NAME_ATTRIBUTES];
	}

	get open(): boolean {
		return this.hasAttribute("open");
	}
	set open(value: boolean) {
		this.reflectBoolean("open", value);
	}

	get size(): DialogSize {
		return resolveVocab(this.getAttribute("size"), DIALOG_SIZES, "md", "dialog size");
	}
	set size(value: DialogSize) {
		this.setAttribute("size", value);
	}

	private closeReason: DialogCloseReason = "api";

	private get dialogEl(): HTMLDialogElement | null {
		return this.root.querySelector("dialog");
	}

	/** Opens the dialog as a modal — native focus trap, restore, and Esc come for free. */
	showModal(): void {
		this.open = true;
	}

	/** Closes the dialog and restores focus to the previously focused element. */
	close(reason: DialogCloseReason = "api"): void {
		this.closeReason = reason;
		this.open = false;
	}

	attributeChangedCallback(name: string): void {
		if (!this.root.firstChild) return;
		if (name === "open") {
			this.syncOpen();
			return;
		}
		this.render();
	}

	private get bindings(): Record<string, unknown> {
		return {
			size: this.size,
			heading: this.getAttribute("heading"),
			label: this.getAttribute("label"),
			labelledby: this.getAttribute("labelledby"),
			closeLabel: this.getAttribute("close-label"),
			noCloseButton: this.hasAttribute("no-close-button"),
			hasHeader: this.hasHeader,
			hasFooter: this.hasFooter,
			elementId: this.elementId,
			frame: this.wornFrame,
			framePadding: this.framePadding,
		};
	}

	private get hasHeader(): boolean {
		return this.getAttribute("heading") != null || !this.hasAttribute("no-close-button") || this.fragment.hasSlotted("header");
	}

	private get hasFooter(): boolean {
		return this.fragment.hasSlotted("footer");
	}

	/** Structural state ops can't patch incrementally: whether the close button and title exist, and
	 * which accessible-name attribute the `<dialog>` carries. A change here rebuilds; size / heading text are cheap patches. */
	private shapeSignature(): string {
		const heading = this.getAttribute("heading") != null;
		const label = this.getAttribute("label") != null;
		const labelledby = this.getAttribute("labelledby") != null;
		return `${!this.hasAttribute("no-close-button")}|${heading}|${label}|${labelledby}|${this.hasHeader}|${this.hasFooter}|${this.wornFrame ? (this.wornFrame.titled ? "titled" : "framed") : ""}`;
	}

	private syncOpen(): void {
		const dialog = this.dialogEl;
		if (!dialog) return;
		if (this.open) {
			if (!dialog.open) dialog.showModal();
		} else if (dialog.open) {
			dialog.close();
		}
	}

	private warnIfUnnamed(): void {
		if (hiddenFromAssistiveTech(this)) return;
		if (!this.getAttribute("heading") && !this.getAttribute("labelledby") && !this.getAttribute("label") && !hasHostName(this)) {
			console.warn(
				"xtyle-dialog: no accessible name. Provide a `heading`, `label`, or `labelledby` so the dialog is announced.",
			);
		}
	}

	private applyIntent(intent: FragmentIntent, event: Event): void {
		if (intent.preventDefault) event.preventDefault();
		if (intent.requestClose) this.close("dismiss");
	}

	/** Wire the native `<dialog>` events the fragment scaffold can't express as handlers. Backdrop
	 * `click` bubbles, so it delegates on the shadow root once; `close`/`cancel` do not bubble, so they
	 * attach to the live `<dialog>` and re-attach whenever a remount rebuilds it. */
	private wireNative(): void {
		if (!this.rootWired) {
			this.rootWired = true;
			this.root.addEventListener("click", (event) => {
				if (event.target === this.dialogEl) this.close("backdrop");
			});
		}
		const dialog = this.dialogEl;
		if (!dialog || dialog === this.wiredDialog) return;
		this.wiredDialog = dialog;
		dialog.addEventListener("close", () => {
			if (this.open) this.open = false;
			this.emitOwn("close", null, { reason: this.closeReason });
			this.closeReason = "api";
		});
		dialog.addEventListener("cancel", () => {
			this.closeReason = "escape";
			this.dispatchEvent(new Event("cancel", { bubbles: true, composed: true }));
		});
	}

	protected template(): string {
		return "";
	}

	protected override render(): void {
		this.adoptComponentSheet();
		this.fragment.ensureScaffold(dialogHostCss);
		this.wornFrame = this.wear.bindings(this.frameTargets(), this.getAttribute("heading") !== null && !this.fragment.hasSlotted("header"));
		this.fragment.reshapeIfChanged(this.shapeSignature());
		this.fragment.update(this.bindings);
		this.wireNative();
		this.warnIfUnnamed();
		this.syncOpen();
	}
}

define("xtyle-dialog", XtyleDialog);
