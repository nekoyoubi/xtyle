import type { ComponentManifest } from "./types.js";

const htmlExample = `<xtyle-button variant="solid" tone="danger" onclick="document.getElementById('confirm').showModal()">
	Delete account
</xtyle-button>

<xtyle-dialog id="confirm" heading="Delete account?">
	<p>This permanently removes your account and all of its data. This cannot be undone.</p>
	<div slot="footer">
		<xtyle-button variant="ghost" tone="neutral" onclick="document.getElementById('confirm').close()">
			Cancel
		</xtyle-button>
		<xtyle-button variant="solid" tone="danger">Delete</xtyle-button>
	</div>
</xtyle-dialog>

<script>
	document.getElementById("confirm").addEventListener("close", (event) => {
		if (event.detail.reason !== "api") console.log("dismissed without deciding");
	});
</script>`;

const svelteExample = `<script lang="ts">
	import { Button, Dialog } from "@xtyle/svelte";

	let open = $state(false);
</script>

<Button variant="solid" tone="danger" onclick={() => (open = true)}>Delete account</Button>

<Dialog bind:open heading="Delete account?" size="sm">
	<p>This permanently removes your account and all of its data. This cannot be undone.</p>
	{#snippet footer()}
		<Button variant="ghost" tone="neutral" onclick={() => (open = false)}>Cancel</Button>
		<Button variant="solid" tone="danger" onclick={() => (open = false)}>Delete</Button>
	{/snippet}
</Dialog>`;

const astroExample = `---
import { Button, Dialog } from "@xtyle/astro";
---

<Button variant="solid" tone="danger" id="open-confirm">Delete account</Button>

<Dialog heading="Delete account?">
	<p>This permanently removes your account and all of its data. This cannot be undone.</p>
	<div slot="footer">
		<Button variant="ghost" tone="neutral" id="cancel-confirm">Cancel</Button>
		<Button variant="solid" tone="danger">Delete</Button>
	</div>
</Dialog>

<script>
	const dialog = document.querySelector("xtyle-dialog");
	document.getElementById("open-confirm")?.addEventListener("click", () => dialog?.showModal());
	document.getElementById("cancel-confirm")?.addEventListener("click", () => dialog?.close());
</script>`;

const frameHtmlExample = "<xtyle-dialog id=\"expedition\" frame=\"outlined\" heading=\"Expedition\" size=\"sm\">\n\tReady to set out?\n\t<xtyle-button slot=\"footer\" data-close>Set out</xtyle-button>\n</xtyle-dialog>";

const frameSvelteExample = "<script lang=\"ts\">\n\timport { Dialog, Button } from \"@xtyle/svelte\";\n\tlet open = $state(false);\n</script>\n\n<Dialog bind:open frame=\"outlined\" heading=\"Expedition\" size=\"sm\">\n\tReady to set out?\n\t{#snippet footer()}<Button onclick={() => (open = false)}>Set out</Button>{/snippet}\n</Dialog>";

const frameAstroExample = "---\nimport Dialog from \"@xtyle/astro/Dialog.astro\";\nimport Button from \"@xtyle/astro/Button.astro\";\n---\n\n<Dialog id=\"expedition\" frame=\"outlined\" heading=\"Expedition\" size=\"sm\">\n\tReady to set out?\n\t<Button slot=\"footer\" data-close>Set out</Button>\n</Dialog>";

const staticAstroExample = `---
import Dialog from "@xtyle/astro/Dialog.astro";
import Button from "@xtyle/astro/Button.astro";
---

<Button static data-xtyle-dialog-open="newsletter">Subscribe</Button>

<Dialog static id="newsletter" heading="Stay in the loop">
	<p>One email a month, nothing else.</p>
	<Button static slot="footer" variant="ghost" tone="neutral" data-xtyle-dialog-close>Not now</Button>
</Dialog>`;

export const dialogManifest: ComponentManifest = {
	id: "dialog",
	name: "Dialog",
	category: "overlay",
	since: "0.1.0",
	keywords: ["modal", "popup", "overlay", "lightbox", "confirm", "sheet"],
	seeAlso: ["tooltip", "menu", "toast"],
	summary: "A centered modal built on the native `<dialog>` element: scrim, focus trap, and Esc-to-close come for free.",
	description:
		"Dialog is a centered modal that wraps the platform `<dialog>` element, so the native modal machinery (the top-layer scrim, the focus trap, focus restore on close, `Escape` to dismiss, and the `role`/`aria-modal` semantics) all comes from the browser rather than re-implemented JavaScript. Open and close it imperatively with `showModal()` / `close()` (or the reactive `open` prop in the framework wrappers). It lays out a header, a scrolling body, and a footer via named slots, and ships a close button by default. The header is wired to the dialog with `aria-labelledby` whenever a `heading` (or explicit `labelledby`) is supplied; a dialog that brings its own `header` slot instead names itself with `label`, since `aria-labelledby` cannot reach a slotted title across the shadow boundary. Five sizes (sm, md, lg, xl, full) cap its width while it stays responsive on small screens; `xl` (64rem) and `full` cover editor-class content, and the inner panel is exposed as `::part(dialog)` so a consumer can size or style it to an exact width directly.",
	bindings: ["html", "svelte", "astro"],
	static: "controller",
	render: "auto",
	exposedParts: ["body", "close", "dialog", "footer", "frame", "header"],
	anatomy: [
		{
			name: "dialog",
			description: "The native `<dialog>` surface holding the modal; the elevated panel above the scrim.",
			selector: ".xtyle-dialog",
			tokens: [
				"--font-sans",
				"--text-body",
				"--leading-normal",
				"--fg-0",
				"--surface-overlay",
				"--surface-overlay-border",
				"--border-thin",
				"--radius-lg",
				"--elevation-5",
				"--space-5",
				"--space-6",
			],
		},
		{
			name: "scrim",
			description: "The native `::backdrop` pseudo-element dimming the page behind the modal.",
			selector: ".xtyle-dialog::backdrop",
			tokens: ["--scrim"],
		},
		{
			name: "header",
			description: "The top region carrying the title slot and the close button, separated by a hairline.",
			selector: ".xtyle-dialog__header",
			tokens: ["--space-3", "--space-4", "--space-5", "--border-thin", "--line"],
		},
		{
			name: "body",
			description: "The scrolling content region between header and footer.",
			selector: ".xtyle-dialog__body",
			tokens: ["--space-5", "--fg-1"],
		},
		{
			name: "footer",
			description: "The bottom region for actions, right-aligned with a hairline above.",
			selector: ".xtyle-dialog__footer",
			tokens: ["--space-2", "--space-4", "--space-5", "--border-thin", "--line"],
		},
		{
			name: "close",
			description: "The default dismiss button in the header corner, drawn in currentColor.",
			selector: ".xtyle-dialog__close",
			tokens: [
				"--fg-2",
				"--fg-0",
				"--radius-sm",
				"--duration-fast",
				"--ease-standard",
				"--state-hover",
				"--state-press",
				"--border-normal",
				"--border-thick",
				"--ring",
			],
		},
	],
	props: [
		{
			name: "frame",
			type: "string",
			description:
				"A theme frame to wear, by name (`frame=\"outlined\"`). A `slice` frame is drawn as `border-image` over the dialog by the theme's skin; a procedural kind (`shape`, or one a mod registered) is drawn for the dialog's box, padding the content clear of it, and a frame that sets its heading in its line or a tab sets the `heading` there. Left out, the dialog wears whatever frame the theme targets at `dialog`.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "framePadding",
			type: "\"auto\" | \"none\"",
			default: "auto",
			description:
				"How a procedural frame pads the dialog. `auto` holds the content clear of the frame by the padding its drawing asks for (the frame's `padding` parameter, plus room for a heading set in its line or a tab). `none` draws the frame and leaves the header, body, and footer their own padding. To correct the result, set `--xtyle-dialog-frame-padding` to any `padding` value on the dialog or an ancestor; it replaces the frame's padding outright.",
			bindings: ["html", "svelte", "astro"],
			options: ["auto", "none"],
		},
		{
			name: "open",
			type: "boolean",
			default: "false",
			description: "Whether the modal is shown. Set it true to open; the wrappers bind it two-way.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "size",
			type: "DialogSize",
			default: "md",
			description: "Caps the dialog's width. `xl` (64rem) and `full` cover editor-class content; for an exact width, style `::part(dialog)`.",
			bindings: ["html", "svelte", "astro"],
			options: ["sm", "md", "lg", "xl", "full"],
		},
		{
			name: "heading",
			type: "string",
			description: "Title text rendered in the header and wired to the dialog via `aria-labelledby`.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "label",
			type: "string",
			description: "Accessible name applied as `aria-label`: the way to name a dialog that supplies its own `header` slot instead of a `heading`.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "labelledby",
			type: "string",
			description: "Id of an external element naming the dialog. Overrides the generated heading id.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "closeLabel",
			type: "string",
			default: "Close",
			description: "Accessible label for the built-in close button.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "noCloseButton",
			type: "boolean",
			default: "false",
			description:
				"Suppresses the built-in close button when the dialog supplies its own dismiss control. With no `heading` and nothing in the `header` slot either, the header band is left out entirely, so a `label`-named confirm opens straight onto its body.",
			bindings: ["html", "svelte", "astro"],
		},
	],
	events: [
		{ name: "cancel", description: "Escape was pressed. Cancelable: prevent it to keep the dialog open.", bindings: ["html", "svelte", "astro"] },
		{ name: "close", detail: "{ reason }", description: "The dialog closed.", bindings: ["html", "svelte", "astro"] },
	],
	methods: [
		{
			name: "showModal",
			description:
				"Open the dialog as a modal: the top layer, a backdrop, focus moved inside, and the rest of the page inert. The `open` attribute reflects it, so a consumer can drive it either way.",
			bindings: ["html", "svelte"],
		},
		{
			name: "close",
			params: "reason?: DialogCloseReason",
			description:
				"Close the dialog and hand focus back to whatever opened it. Fires `close` whether it was dismissed, escaped, or closed from script, and reports which as `detail.reason` — `escape`, `backdrop`, `dismiss`, or `api`.",
			bindings: ["html", "svelte"],
		},
	],
	variants: [],
	sizes: [
		{ name: "sm", description: "Compact: for short confirmations.", className: "xtyle-dialog--sm" },
		{ name: "md", description: "Default.", className: "xtyle-dialog", isDefault: true },
		{ name: "lg", description: "Roomy: for richer content.", className: "xtyle-dialog--lg" },
		{ name: "xl", description: "Wide (64rem): editor-class content, multi-column forms.", className: "xtyle-dialog--xl" },
		{ name: "full", description: "Viewport width minus the responsive margin.", className: "xtyle-dialog--full" },
	],
	states: [
		{
			name: "open",
			description: "Shown as a modal via `showModal()`, placed in the top layer with the scrim painted by `::backdrop`.",
			selector: ".xtyle-dialog::backdrop",
			tokens: ["--scrim"],
		},
		{
			name: "close-hover",
			description: "Pointer over the close button; overlay paints the hover tint and the icon brightens.",
			selector: ".xtyle-dialog__close:hover",
			tokens: ["--fg-0", "--state-hover"],
		},
		{
			name: "close-active",
			description: "Close button pressed; overlay paints the press tint.",
			selector: ".xtyle-dialog__close:active::after",
			tokens: ["--state-press"],
		},
		{
			name: "close-focus-visible",
			description: "Keyboard focus on the close button; a token ring plus the transparent outline promoted in forced-colors mode.",
			selector: ".xtyle-dialog__close:focus-visible",
			tokens: ["--border-normal", "--border-thick", "--ring"],
		},
	],
	slots: [
		{
			name: "default",
			description: "The dialog body content.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "header",
			description: "Custom header content, replacing the generated title. Falls back to the `heading` text; pair it with `label` to give the dialog an accessible name.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "footer",
			description: "Footer actions, right-aligned.",
			bindings: ["html", "svelte", "astro"],
		},
	],
	consumedTokens: [
		"--cursor-action",
		"--text-sm",
		"--font-sans",
		"--text-body",
		"--text-lg",
		"--leading-normal",
		"--leading-tight",
		"--weight-semibold",
		"--fg-0",
		"--fg-1",
		"--fg-2",
		"--fg-3",
		"--surface-overlay",
		"--surface-overlay-border",
		"--scrim",
		"--line",
		"--border-thin",
		"--border-normal",
		"--border-thick",
		"--radius-lg",
		"--radius-sm",
		"--ring",
		"--elevation-5",
		"--space-2",
		"--space-3",
		"--space-4",
		"--space-5",
		"--space-6",
		"--duration-fast",
		"--ease-standard",
		"--state-hover",
		"--state-press",
	],
	composition: [
		"It opens where it was declared. A modal `<dialog>` sits in the top layer, which already escapes a transformed, filtered, or clipped ancestor and centers on the viewport, so the host never moves: tokens a theme applied to a subtree, a stylesheet scoped by a container selector, and a shadow root's adopted sheets all keep reaching it while it is open.",
		"An inherited property an app sets document-wide (`cursor`, `font-family`) reaches this component's internals only through its light-DOM host, so set it on the host rather than on the rendered `dialog`. A document-level rule cannot cross the shadow boundary, which is why an app that hides the OS cursor gets a cursorless overlay until the declaration moves onto the element itself.",
		"Pair the footer with Button for the action row; wire a ghost neutral Cancel to `close()` and the primary action to its handler.",
		"Use `heading` for the common titled case; drop in a `header` slot when the title needs an icon, badge, or subtitle.",
		"Set `no-close-button` when the dialog is a blocking confirm whose only exits are explicit footer actions.",
		"For a wide, editor-class host (a code editor, a multi-column form), reach for `size=\"xl\"` (64rem) or `size=\"full\"`; for an exact width or any other panel styling, target `::part(dialog)` from the consumer's own stylesheet (`xtyle-dialog::part(dialog) { width: min(1100px, 96vw); }`).",
	],
	a11y: [
		"A `static` Astro dialog keeps every one of these: its native `<dialog>` is drawn at build time and `wireDialogs` from `@xtyle/core/static-controllers` opens it with `showModal()`, so the focus trap, scrim, top layer, and `Escape` are the browser's, and `close` fires with the same `detail.reason`.",
		"The host's `aria-label` / `aria-labelledby` names the inner `<dialog>`, ahead of the component's own naming; `aria-labelledby` ids are read from the host's own tree.",
		"Built on the native `<dialog>` element, so `role=\"dialog\"`, `aria-modal=\"true\"`, the focus trap, focus restore on close, and `Escape`-to-dismiss all come from the browser.",
		"`showModal()` places the dialog in the top layer and renders the `::backdrop` scrim; a click on the backdrop closes it.",
		"A `heading` (or explicit `labelledby`) wires the dialog to its title via `aria-labelledby`. An IDREF cannot cross into the slotted light DOM, so a `labelledby` naming an element outside the shadow root is resolved to that element's text and set as the dialog's `aria-label`; `label` names a `header`-slot dialog directly. The binding warns at runtime when none is present.",
		"The built-in close button carries an `aria-label` (default \"Close\", overridable via `closeLabel`) and its glyph is `aria-hidden`.",
		"Focus on the close button is shown with a token ring and a transparent outline that the forced-colors base rule promotes to a real system outline.",
		"Closing (by `Escape`, the close button, a backdrop click, or `close()`) fires a `close` event and clears the `open` state.",
	],
	examples: [
		{
			id: "confirm-dialog",
			title: "Confirmation dialog",
			description: "A titled modal with a body message and a Cancel / Delete action row in the footer.",
			source: { html: htmlExample, svelte: svelteExample, astro: astroExample },
		},
		{
			id: "frame",
			title: "Wearing a theme frame",
			description: "With a theme whose `frames` hold a `shape` frame named `outlined`, the dialog draws it for its own box in place of its own fill and border.",
			source: { html: frameHtmlExample, svelte: frameSvelteExample, astro: frameAstroExample },
		},
		{
			id: "static",
			title: "On a static page",
			description: "No element runtime: any `[data-xtyle-dialog-open]` naming the dialog's id opens it, and the close button, the backdrop, Escape, or a `[data-xtyle-dialog-close]` inside it closes it.",
			source: { astro: staticAstroExample },
		},
	],
};
