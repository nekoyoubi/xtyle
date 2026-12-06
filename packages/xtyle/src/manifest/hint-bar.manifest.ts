import type { ComponentManifest } from "./types.js";
import { FULL_TONES, HINT_BAR_JUSTIFIES, KBD_DEVICES } from "../vocab.js";

const htmlExample = `<xtyle-hint-bar
	device="xbox"
	justify="end"
	hints='[{"label":"Make","glyph":"face-south","keys":"Enter"},
	        {"label":"Make all","glyph":"face-west","keys":"Shift","available":false},
	        {"label":"Back","glyph":"face-east","keys":"Esc"}]'
></xtyle-hint-bar>

<script>
	const bar = document.querySelector("xtyle-hint-bar");
	window.addEventListener("keydown", () => (bar.device = "keyboard"));
</script>`;

const svelteExample = `<script lang="ts">
	import { HintBar } from "@xtyle/svelte";

	let { device = "xbox", canMakeAll = false } = $props();
	const hints = $derived([
		{ label: "Make", glyph: "face-south", keys: "Enter" },
		{ label: "Make all", glyph: "face-west", keys: "Shift", available: canMakeAll },
		{ label: "Back", glyph: "face-east", keys: "Esc" },
	]);
</script>

<HintBar {hints} {device} justify="end" />`;

const astroExample = `---
import HintBar from "@xtyle/astro/HintBar.astro";
---

<HintBar
	device="xbox"
	justify="end"
	hints={[
		{ label: "Make", glyph: "face-south", keys: "Enter" },
		{ label: "Make all", glyph: "face-west", keys: "Shift", available: false },
		{ label: "Back", glyph: "face-east", keys: "Esc" },
	]}
/>`;

const keysHtmlExample = `<xtyle-hint-bar
	justify="between"
	hints='[{"label":"Choose","keys":["↑","↓"]},
	        {"label":"Confirm","keys":"Enter"},
	        {"label":"Close","keys":"Esc"}]'
></xtyle-hint-bar>`;

const keysSvelteExample = `<script lang="ts">
	import { HintBar } from "@xtyle/svelte";
</script>

<HintBar
	justify="between"
	hints={[
		{ label: "Choose", keys: ["↑", "↓"] },
		{ label: "Confirm", keys: "Enter" },
		{ label: "Close", keys: "Esc" },
	]}
/>`;

const keysAstroExample = `---
import HintBar from "@xtyle/astro/HintBar.astro";
---

<HintBar
	justify="between"
	hints={[
		{ label: "Choose", keys: ["↑", "↓"] },
		{ label: "Confirm", keys: "Enter" },
		{ label: "Close", keys: "Esc" },
	]}
/>`;

const interactiveHtmlExample = `<xtyle-hint-bar
	interactive
	hints='[{"id":"make","label":"Make","keys":"Enter"},
	        {"id":"back","label":"Back","keys":"Esc"}]'
></xtyle-hint-bar>

<script>
	document.querySelector("xtyle-hint-bar")
		.addEventListener("hint", (e) => run(e.detail.id));
</script>`;

const interactiveSvelteExample = `<script lang="ts">
	import { HintBar } from "@xtyle/svelte";

	const hints = [
		{ id: "make", label: "Make", keys: "Enter" },
		{ id: "back", label: "Back", keys: "Esc" },
	];
</script>

<HintBar {hints} interactive onhint={(e) => run(e.detail.id)} />`;

const interactiveAstroExample = `---
import HintBar from "@xtyle/astro/HintBar.astro";
---

<HintBar
	id="crafting-hints"
	interactive
	hints={[
		{ id: "make", label: "Make", keys: "Enter" },
		{ id: "back", label: "Back", keys: "Esc" },
	]}
/>

<script>
	document.getElementById("crafting-hints")
		?.addEventListener("hint", (e) => run((e as CustomEvent).detail.id));
</script>`;

export const hintBarManifest: ComponentManifest = {
	id: "hint-bar",
	name: "Hint Bar",
	category: "shell",
	since: "0.14.0",
	keywords: ["game", "button prompt", "controls", "legend", "input hints", "gamepad", "controller", "footer", "action bar", "key hints"],
	seeAlso: ["kbd", "statusbar", "toolbar"],
	summary: "The strip of input prompts along the bottom of a game screen: each key or button beside what it does.",
	description:
		"HintBar is the row of prompts a game sets along the bottom of a screen, `[A] Make  [X] Make all  [B] Back`. Each entry in `hints` draws its input as `Kbd` caps beside a label: `keys` for key labels (several under one label, like `↑` `↓` `Choose`) and `glyph` for a gamepad control by position, drawn in the art of the bar's `device` or the hint's own.\n\nGive an entry both and the bar follows the player's hands: on a pad `device` it draws the glyph, on `keyboard` the keys, so flipping one attribute when the input changes swaps every prompt at once.\n\nAn entry with `available: false` stays where it is, dimmed and announced unavailable, so the bar never reflows as a selection moves through items that allow different actions. The dimming reads from the theme's own disabled tokens, caps and face-button colors included.\n\nBy default the bar is a legend: the game's own input does the work, and the entries are list items, not tab stops. Set `interactive` and each entry becomes a button that raises `hint` with `{ id, index, label }` on a click or Enter/Space, for a pointer or touch player. An unavailable entry raises nothing.",
	bindings: ["html", "svelte", "astro"],
	render: "auto",
	exposedParts: ["bar", "hint", "keys", "label", "state"],
	partStates: { hint: ["disabled"] },
	anatomy: [
		{
			name: "bar",
			description: "The strip: a wrapping flex row of entries, set along it by `justify`. A list when it is a legend, a group of buttons when `interactive`.",
			selector: ".xtyle-hint-bar",
			tokens: ["--font-sans", "--text-sm", "--fg-1", "--space-2", "--space-4"],
		},
		{
			name: "hint",
			description: "One entry: its caps beside its label. A list item, or a button when the bar is `interactive`. Publishes `disabled` while unavailable.",
			selector: ".xtyle-hint-bar__hint",
			tokens: ["--space-1", "--space-2", "--radius-sm", "--state-hover", "--ring"],
		},
		{
			name: "keys",
			description: "The entry's `Kbd` caps, one per key or a single gamepad glyph.",
			selector: ".xtyle-hint-bar__keys",
			tokens: ["--space-1"],
		},
		{
			name: "label",
			description: "What the input does.",
			selector: ".xtyle-hint-bar__label",
			tokens: ["--weight-medium"],
		},
		{
			name: "state",
			description: "Visually hidden words for assistive technology: an unavailable entry's `unavailableLabel`.",
			selector: ".xtyle-hint-bar__state",
		},
	],
	props: [
		{
			name: "hints",
			type: "HintBarHint[]",
			description:
				"The prompts, in order: `{ label, keys?, glyph?, device?, available?, id? }`. `keys` is a key label or an array of them, drawn as caps side by side; `glyph` is a gamepad control (`face-south`, `bumper-left`, `dpad-up`, …) drawn in the hint's `device` art, or the bar's. A pad device draws the glyph and `keyboard` draws the keys, so an entry carrying both follows the input; a glyph with no keys on a keyboard draws in the generic pad art. `available: false` dims the entry in place. `id` comes back in `hint`, and `action` stands in for it when it is absent. Pass an array from the bindings, or JSON on the attribute for a static page.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "device",
			type: '"keyboard" | "xbox" | "playstation" | "generic"',
			default: "keyboard",
			description: "The device every hint's glyph is drawn for, unless a hint names its own. Pass the one the player last touched and every prompt follows it.",
			bindings: ["html", "svelte", "astro"],
			options: [...KBD_DEVICES],
		},
		{
			name: "size",
			type: "Size",
			default: "md",
			description: "The type and cap size: `sm`, `md`, or `lg`. The caps step with the labels.",
			bindings: ["html", "svelte", "astro"],
			options: ["sm", "md", "lg"],
		},
		{
			name: "tone",
			type: "FullTone",
			description: "Tints the key caps to a semantic role or a named hue. Gamepad face buttons keep their pad's own colors. Omit for neutral caps.",
			bindings: ["html", "svelte", "astro"],
			options: [...FULL_TONES],
		},
		{
			name: "justify",
			type: '"start" | "center" | "end" | "between"',
			default: "start",
			description: "Where the entries sit along the strip: packed to the start, centered, packed to the end, or spread edge to edge.",
			bindings: ["html", "svelte", "astro"],
			options: [...HINT_BAR_JUSTIFIES],
		},
		{
			name: "interactive",
			type: "boolean",
			default: "false",
			description: "Makes each entry a button that raises `hint` on a click or Enter/Space. Off, the bar is a legend the game's own input drives, and its entries are not tab stops.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "label",
			type: "string",
			default: "Controls",
			description: "The accessible name of the bar.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "unavailableLabel",
			type: "string",
			default: "unavailable",
			description: "The word announced after an unavailable entry's label, for a bar in another language.",
			bindings: ["html", "svelte", "astro"],
		},
	],
	events: [
		{
			name: "hint",
			detail: "{ id, index, label }",
			description: "An available entry of an `interactive` bar was activated. `id` is the hint's `id` (or `action`), or `null`; `index` is its place in `hints`.",
			bindings: ["html", "svelte", "astro"],
		},
	],
	variants: [],
	sizes: [
		{ name: "sm", description: "Compact prompts for a dense footer.", className: "xtyle-hint-bar--sm" },
		{ name: "md", description: "The default prompts, sized with small text.", className: "xtyle-hint-bar", isDefault: true },
		{ name: "lg", description: "Prompts for a couch-distance screen.", className: "xtyle-hint-bar--lg" },
	],
	states: [
		{
			name: "unavailable",
			description: "An entry whose action can't be taken right now: dimmed through the theme's disabled tokens, caps included, and announced unavailable, but kept in place so the bar doesn't reflow.",
			selector: ".xtyle-hint-bar__hint--unavailable",
		},
	],
	slots: [],
	consumedTokens: [
		"--cursor-action",
		"--cursor-disabled",
		"--font-sans",
		"--text-xs",
		"--text-sm",
		"--text-body",
		"--leading-tight",
		"--weight-medium",
		"--fg-disabled",
		"--line",
		"--state-hover",
		"--state-disabled",
		"--ring",
		"--radius-sm",
		"--border-normal",
		"--border-thick",
		"--space-1",
		"--space-2",
		"--space-3",
		"--space-4",
		"--space-5",
		"--duration-fast",
		"--ease-standard",
	],
	composition: [
		"Set it in the footer of a game screen, under the list or grid the prompts act on. In a `MobileShell` or `AppShell` it sits above the bottom edge the way a `Statusbar` does.",
		"Keep `hints` the same length as the selection moves and flip `available` instead of dropping entries, so the prompts never jump.",
		"Give each hint both a `glyph` and `keys`, and set `device` from the input the player last touched; the bar swaps every prompt at once.",
	],
	a11y: [
		"As a legend the bar is a `role=\"list\"` of list items, so a screen reader announces how many prompts there are; with `interactive` it is a `role=\"group\"` of real `<button>`s, each a tab stop activated by Enter or Space.",
		"An unavailable entry is announced with `unavailableLabel` after its label, and when `interactive` it also carries `aria-disabled=\"true\"`, staying focusable so a keyboard user learns the action exists.",
		"Gamepad glyphs are announced by the name the device gives them (A, Cross, LB), from `Kbd`.",
		"The dimming of an unavailable entry draws in `GrayText` under `forced-colors: active`.",
		"The host's `aria-label` / `aria-labelledby` names the bar, ahead of `label`.",
	],
	examples: [
		{
			id: "game-screen",
			title: "A game screen's prompts",
			description: "Each hint carries a pad glyph and a key; the bar's `device` picks which one draws. `Make all` is unavailable for the current selection, so it dims in place.",
			source: { html: htmlExample, svelte: svelteExample, astro: astroExample },
		},
		{
			id: "keys",
			title: "Several keys under one label",
			description: "An array of `keys` draws a cap per key, for a direction pair or a chord.",
			source: { html: keysHtmlExample, svelte: keysSvelteExample, astro: keysAstroExample },
		},
		{
			id: "interactive",
			title: "Clickable prompts",
			description: "With `interactive`, each entry is a button that raises `hint` with its `id`, for a pointer or touch player.",
			source: { html: interactiveHtmlExample, svelte: interactiveSvelteExample, astro: interactiveAstroExample },
		},
	],
};
