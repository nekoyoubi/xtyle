import type { ComponentManifest } from "./types.js";

const htmlExample = `<xtyle-select label="Theme" name="theme" value="auto">
	<option value="auto">Match system</option>
	<option value="light">Light</option>
	<option value="dark">Dark</option>
</xtyle-select>

<xtyle-select label="Plan" size="lg">
	<optgroup label="Personal">
		<option value="free">Free</option>
		<option value="pro">Pro</option>
	</optgroup>
	<optgroup label="Teams">
		<option value="team">Team</option>
		<option value="org">Organization</option>
	</optgroup>
</xtyle-select>

<xtyle-select label="Country" invalid error="Select a country to continue." required>
	<option value="" disabled selected>Choose…</option>
	<option value="us">United States</option>
	<option value="ca">Canada</option>
</xtyle-select>`;

const formHtmlExample = `<form>
	<xtyle-select label="Plan" name="plan" required>
		<option value="" selected>Choose…</option>
		<option value="team">Team</option>
		<option value="pro">Pro</option>
	</xtyle-select>
	<xtyle-button type="submit">Subscribe</xtyle-button>
</form>`;

const formSvelteExample = `<script lang="ts">
	import { Select, Button } from "@xtyle/svelte";
	let plan = $state("");
</script>

<form onsubmit={(event) => { event.preventDefault(); console.log(new FormData(event.currentTarget)); }}>
	<Select label="Plan" name="plan" required bind:value={plan}>
		<option value="">Choose…</option>
		<option value="team">Team</option>
		<option value="pro">Pro</option>
	</Select>
	<Button type="submit">Subscribe</Button>
</form>`;

const formAstroExample = `---
import Select from "@xtyle/astro/Select.astro";
import Button from "@xtyle/astro/Button.astro";
---

<form>
	<Select label="Plan" name="plan" required>
		<option value="" selected>Choose…</option>
		<option value="team">Team</option>
		<option value="pro">Pro</option>
	</Select>
	<Button type="submit">Subscribe</Button>
</form>`;

const svelteExample = `<script lang="ts">
	import { Select } from "@xtyle/svelte";
	let theme = $state("auto");
</script>

<Select label="Theme" name="theme" bind:value={theme}>
	<option value="auto">Match system</option>
	<option value="light">Light</option>
	<option value="dark">Dark</option>
</Select>

<Select label="Plan" size="lg">
	<optgroup label="Personal">
		<option value="free">Free</option>
		<option value="pro">Pro</option>
	</optgroup>
	<optgroup label="Teams">
		<option value="team">Team</option>
		<option value="org">Organization</option>
	</optgroup>
</Select>

<Select label="Country" invalid error="Select a country to continue." required>
	<option value="" disabled selected>Choose…</option>
	<option value="us">United States</option>
	<option value="ca">Canada</option>
</Select>`;

const astroExample = `---
import { Select } from "@xtyle/astro";
---

<Select label="Theme" name="theme" value="auto">
	<option value="auto">Match system</option>
	<option value="light">Light</option>
	<option value="dark">Dark</option>
</Select>

<Select label="Plan" size="lg">
	<optgroup label="Personal">
		<option value="free">Free</option>
		<option value="pro">Pro</option>
	</optgroup>
	<optgroup label="Teams">
		<option value="team">Team</option>
		<option value="org">Organization</option>
	</optgroup>
</Select>

<Select label="Country" invalid error="Select a country to continue." required>
	<option value="" disabled selected>Choose…</option>
	<option value="us">United States</option>
	<option value="ca">Canada</option>
</Select>`;

export const selectManifest: ComponentManifest = {
	id: "select",
	name: "Select",
	category: "form",
	since: "0.1.0",
	keywords: ["dropdown", "combobox", "picker", "options"],
	seeAlso: ["menu", "field", "segmented"],
	summary: "A styled native dropdown: `.xtyle-control` chrome, a custom chevron, and a label, with valid and invalid states across three sizes.",
	description:
		"Select is a thin, accessible skin over the native `<select>`. It inherits the shared `.xtyle-control` chrome (the same fill, border, radius, and focus ring as Field) so it sits flush beside other form controls, then hides the platform arrow and paints its own chevron, colored by focus, invalid, and disabled state. Options are plain `<option>` / `<optgroup>` children passed straight through to the native element, so keyboard navigation, type-ahead, and the OS picker all come for free. A `label` wires an accessible name, `invalid` plus `error` surface validation, and `sm` / `md` / `lg` tune the density. It is form-associated: give it a `name` and the chosen value posts once, whether the element rendered into light DOM or behind a shadow root; `required` and `invalid` reach the form as real constraint validity rather than styling alone.",
	bindings: ["html", "svelte", "astro"],
	render: "auto",
	exposedParts: ["chevron", "control", "error", "label", "root", "select"],
	anatomy: [
		{
			name: "root",
			description: "The vertical stack holding the label, control, and error message.",
			selector: ".xtyle-select",
			tokens: ["--space-1", "--font-sans"],
		},
		{
			name: "label",
			description: "The control's visible label, hidden when no `label` is set.",
			selector: ".xtyle-select__label",
			tokens: ["--text-sm", "--weight-medium", "--fg-1", "--leading-normal"],
		},
		{
			name: "control",
			description: "The positioning wrapper that overlays the chevron on the native select.",
			selector: ".xtyle-select__control",
		},
		{
			name: "select",
			description: "The native `<select>` carrying the shared `.xtyle-control` chrome with the platform arrow suppressed.",
			selector: ".xtyle-select__field",
			tokens: ["--space-7"],
		},
		{
			name: "chevron",
			description: "The custom dropdown indicator, decorative and pointer-transparent, recolored by state.",
			selector: ".xtyle-select__chevron",
			tokens: ["--space-3", "--fg-2", "--accent", "--duration-fast", "--ease-standard"],
		},
		{
			name: "error",
			description: "The validation message shown when `invalid` and an `error` string are set.",
			selector: ".xtyle-select__error",
			tokens: ["--text-sm", "--leading-normal", "--danger"],
		},
	],
	props: [
		{
			name: "label",
			type: "string",
			description: "Visible label and accessible name. When empty, falls back to `aria-label`.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "ariaLabel",
			type: "string",
			description: "The accessible name for a select with no visible `label`, forwarded as `aria-label`. In plain HTML, set `aria-label` itself.",
			bindings: ["svelte", "astro"],
		},
		{
			name: "value",
			type: "string",
			description: "The selected option's value. Two-way bindable in Svelte.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "size",
			type: "Size",
			default: "md",
			description: "Control density.",
			bindings: ["html", "svelte", "astro"],
			options: ["sm", "md", "lg"],
		},
		{
			name: "name",
			type: "string",
			description: "Form field name, forwarded to the native select for submission.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "invalid",
			type: "boolean",
			default: "false",
			description: "Marks the field invalid: danger border, danger chevron, and `aria-invalid`.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "error",
			type: "string",
			description: "Validation message shown beneath the control; wired via `aria-describedby` when invalid.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "focusable",
			type: "boolean",
			default: "true",
			description:
				"Set `false` to keep the control out of sequential focus navigation, for an app driving selection from its own keyboard cursor. The host's own `tabindex` cannot express this, because focus lands on the inner control rather than the host, and setting it there from outside does not survive the next render.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "cursor",
			type: "boolean",
			default: "false",
			description:
				"Marks the select as the one an app-owned keyboard cursor rests on, and draws exactly the `:focus-visible` ring (tinted chevron, invalid tint and forced-colors outline included) without moving DOM focus. For a settings list driven from the app's own input layer, usually alongside `focusable={false}`. Controlled: move it in your own input handler. Changes no ARIA.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "disabled",
			type: "boolean",
			default: "false",
			description: "Disables the native select and mutes the chevron.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "required",
			type: "boolean",
			default: "false",
			description: "Marks the field required, reflecting `required` and `aria-required` onto the native select.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "requiredMessage",
			type: "string",
			default: "Please select a value.",
			description: "The message the browser shows when `required` is unmet. The platform localizes its own constraint messages and this one is xtyle's, so an app that is not in English should set it.",
			bindings: ["html", "svelte", "astro"],
		},
	],
	events: [
		{ name: "change", detail: "{ value }", description: "The chosen option changed.", bindings: ["html", "svelte", "astro"] },
	],
	variants: [
		{
			name: "default",
			description: "The standard control: `.xtyle-control` chrome with the accent focus ring.",
			className: "xtyle-select",
		},
		{
			name: "invalid",
			description: "Validation-failed treatment: danger border and chevron, danger-tinted focus ring.",
			className: "xtyle-select--invalid",
			tokens: ["--danger", "--danger-bg", "--border-normal"],
		},
	],
	sizes: [
		{ name: "sm", description: "Compact.", className: "xtyle-select--sm" },
		{ name: "md", description: "Default.", className: "xtyle-select", isDefault: true },
		{ name: "lg", description: "Large.", className: "xtyle-select--lg" },
	],
	states: [
		{
			name: "focus-visible",
			description: "Keyboard focus: the `.xtyle-control` accent ring, with the chevron tinted to match.",
			selector: ".xtyle-select__field:focus-visible + .xtyle-select__chevron",
			tokens: ["--accent"],
		},
		{
			name: "invalid-focus",
			description: "Focus while invalid: the danger border holds and the ring shifts to the danger tint.",
			selector: ".xtyle-select--invalid .xtyle-select__field:focus-visible",
			tokens: ["--danger", "--danger-bg", "--border-normal"],
		},
		{
			name: "cursor",
			description: "App-owned keyboard cursor: `cursor` puts `data-cursor` on the native select, which shares the `.xtyle-control` focus-visible rule and the chevron tint, so it draws the same ring and the same forced-colors outline while DOM focus stays where it is.",
			selector: ".xtyle-select__field[data-cursor] + .xtyle-select__chevron",
			tokens: ["--accent"],
		},
		{
			name: "disabled",
			description: "Non-interactive: the native control mutes and the chevron drops to the disabled ink.",
			selector: ".xtyle-select__field:disabled + .xtyle-select__chevron",
			tokens: ["--fg-disabled"],
		},
	],
	slots: [
		{
			name: "default",
			description: "The `<option>` and `<optgroup>` elements, passed straight through to the native select.",
			bindings: ["html", "svelte", "astro"],
		},
	],
	consumedTokens: [
		"--cursor-action",
		"--cursor-disabled",
		"--font-sans",
		"--text-sm",
		"--text-lg",
		"--weight-medium",
		"--leading-normal",
		"--border-normal",
		"--space-1",
		"--space-3",
		"--space-7",
		"--duration-fast",
		"--ease-standard",
		"--fg-1",
		"--fg-2",
		"--fg-disabled",
		"--accent",
		"--danger",
		"--danger-text",
		"--danger-bg",
	],
	composition: [
		"Inherits `.xtyle-control` chrome from the base layer, so it lines up pixel-for-pixel with Field and Textarea.",
		"Pair with Field for text inputs and Button for the submit action to build a complete form row.",
		"Options are native `<option>` / `<optgroup>` elements. No custom item component required.",
	],
	a11y: [
		"Renders a native `<select>`, so keyboard navigation, type-ahead, and the OS picker work without any custom scripting.",
		"`label` provides the accessible name via a `for`-linked `<label>`; when absent, an `aria-label` is required and the html binding warns at runtime when neither is present.",
		"The host's `aria-label` / `aria-labelledby` names the inner `<select>`, ahead of `label`; `aria-labelledby` ids are read from the host's own tree.",
		"`invalid` sets `aria-invalid=\"true\"`; when an `error` string is present it is linked with `aria-describedby`.",
		"`required` reflects both the native `required` attribute and `aria-required` for assistive tech.",
		"The chevron is decorative (`aria-hidden`); selection state lives in the native control, not the visual.",
		"Focus is shown with the shared `.xtyle-control` ring plus a transparent outline that the forced-colors base rule promotes to a real system outline.",
		"`cursor` is visual only and sets no ARIA: an app-owned cursor is not focus, so it is not announced as focus, and the chosen option stays in the native control alone. An app that needs the cursor position announced owns that channel itself, typically by moving real focus or with a live region.",
	],
	examples: [
		{
			id: "labels-groups-and-validation",
			title: "Labels, groups, and validation",
			description: "A plain labelled select, a grouped large select, and an invalid required select with an error message.",
			source: { html: htmlExample, svelte: svelteExample, astro: astroExample },
		},
		{
			id: "in-a-form",
			title: "In a form",
			description:
				"A required select inside a `<form>` with a submit button: the chosen value posts under its `name`, and leaving it empty blocks the submit.",
			source: { html: formHtmlExample, svelte: formSvelteExample, astro: formAstroExample },
		},
	],
};
