import type { ComponentManifest } from "./types.js";

const htmlExample = `<xtyle-keyboard
	label="Your name"
	placeholder="Enter a name"
	min-length="3"
	max-length="12"
	name="player"
></xtyle-keyboard>

<script>
	const keyboard = document.querySelector("xtyle-keyboard");
	keyboard.addEventListener("done", (e) => saveName(e.detail.value));
	keyboard.addEventListener("cancel", () => closeNameEntry());
</script>`;

const svelteExample = `<script lang="ts">
	import { Keyboard } from "@xtyle/svelte";

	let name = $state("");
</script>

<Keyboard
	bind:value={name}
	label="Your name"
	placeholder="Enter a name"
	minLength={3}
	maxLength={12}
	ondone={(e) => saveName(e.detail.value)}
	oncancel={() => closeNameEntry()}
/>`;

const astroExample = `---
import Keyboard from "@xtyle/astro/Keyboard.astro";
---

<Keyboard
	id="name-entry"
	label="Your name"
	placeholder="Enter a name"
	minLength={3}
	maxLength={12}
/>

<script>
	const keyboard = document.getElementById("name-entry");
	keyboard?.addEventListener("done", (e) => saveName((e as CustomEvent).detail.value));
</script>`;

const padHtmlExample = `<xtyle-keyboard label="Save name" max-length="10" cursor focusable="false"></xtyle-keyboard>

<script>
	const keyboard = document.querySelector("xtyle-keyboard");
	const keys = { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", accept: "Enter", back: "Backspace" };
	game.input.on("action", (action) => {
		if (keys[action]) keyboard.press(keys[action]);
	});
</script>`;

const padSvelteExample = `<script lang="ts">
	import { Keyboard } from "@xtyle/svelte";

	let keyboard: ReturnType<typeof Keyboard> | undefined = $state();
	const keys: Record<string, string> = { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", accept: "Enter", back: "Backspace" };

	game.input.on("action", (action: string) => {
		if (keys[action]) keyboard?.press(keys[action]);
	});
</script>

<Keyboard bind:this={keyboard} label="Save name" maxLength={10} cursor focusable={false} />`;

const padAstroExample = `---
import Keyboard from "@xtyle/astro/Keyboard.astro";
---

<Keyboard id="save-name" label="Save name" maxLength={10} cursor focusable={false} />

<script>
	const keyboard = document.getElementById("save-name") as HTMLElement & { press(key: string): boolean };
	const keys: Record<string, string> = { left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", accept: "Enter", back: "Backspace" };
	game.input.on("action", (action: string) => {
		if (keys[action]) keyboard.press(keys[action]);
	});
</script>`;

const initialsHtmlExample = `<xtyle-keyboard
	label="Initials"
	placeholder="AAA"
	min-length="3"
	max-length="3"
	rows="ABCDEFG HIJKLMN OPQRSTU VWXYZ"
	actions='["back", "-", {"id": "random", "label": "?"}, {"id": "done", "label": "OK"}]'
	wrap
></xtyle-keyboard>

<script>
	const keyboard = document.querySelector("xtyle-keyboard");
	keyboard.addEventListener("action", (e) => {
		if (e.detail.id === "random") keyboard.value = randomInitials();
	});
</script>`;

const initialsSvelteExample = `<script lang="ts">
	import { Keyboard } from "@xtyle/svelte";

	let initials = $state("");
</script>

<Keyboard
	bind:value={initials}
	label="Initials"
	placeholder="AAA"
	minLength={3}
	maxLength={3}
	rows={["ABCDEFG", "HIJKLMN", "OPQRSTU", "VWXYZ"]}
	actions={["back", "-", { id: "random", label: "?" }, { id: "done", label: "OK" }]}
	wrap
	onaction={(e) => {
		if (e.detail.id === "random") initials = randomInitials();
	}}
/>`;

const initialsAstroExample = `---
import Keyboard from "@xtyle/astro/Keyboard.astro";
---

<Keyboard
	label="Initials"
	placeholder="AAA"
	minLength={3}
	maxLength={3}
	rows={["ABCDEFG", "HIJKLMN", "OPQRSTU", "VWXYZ"]}
	actions={["back", "-", { id: "random", label: "?" }, { id: "done", label: "OK" }]}
	wrap
/>`;

const localeHtmlExample = `<xtyle-keyboard
	label="Nom du héros"
	placeholder="Votre nom"
	max-length="16"
	rows='["azertyuiop", "qsdfghjklm", "wxcvbnéèàç"]'
	actions='[{"id": "shift", "label": "Maj"}, {"id": "space", "label": "Espace"}, {"id": "clear", "label": "Effacer"}, {"id": "back", "label": "Retour"}, {"id": "done", "label": "Valider"}]'
></xtyle-keyboard>`;

const localeSvelteExample = `<script lang="ts">
	import { Keyboard } from "@xtyle/svelte";
</script>

<Keyboard
	label="Nom du héros"
	placeholder="Votre nom"
	maxLength={16}
	rows={["azertyuiop", "qsdfghjklm", "wxcvbnéèàç"]}
	actions={[
		{ id: "shift", label: "Maj" },
		{ id: "space", label: "Espace" },
		{ id: "clear", label: "Effacer" },
		{ id: "back", label: "Retour" },
		{ id: "done", label: "Valider" },
	]}
/>`;

const localeAstroExample = `---
import Keyboard from "@xtyle/astro/Keyboard.astro";
---

<Keyboard
	label="Nom du héros"
	placeholder="Votre nom"
	maxLength={16}
	rows={["azertyuiop", "qsdfghjklm", "wxcvbnéèàç"]}
	actions={[
		{ id: "shift", label: "Maj" },
		{ id: "space", label: "Espace" },
		{ id: "clear", label: "Effacer" },
		{ id: "back", label: "Retour" },
		{ id: "done", label: "Valider" },
	]}
/>`;

export const keyboardManifest: ComponentManifest = {
	id: "keyboard",
	name: "Keyboard",
	category: "form",
	since: "0.14.0",
	keywords: ["on-screen keyboard", "virtual keyboard", "osk", "name entry", "text entry", "gamepad", "controller", "tv remote", "kiosk", "high score", "initials", "game"],
	seeAlso: ["field", "kbd", "hint-bar"],
	summary: "An on-screen keyboard, so a player with only a gamepad, a TV remote, or an arrow pad can enter text.",
	description:
		"Keyboard is the grid of keys a console game shows when it needs a name: a high score's initials, a save's name, a character's name. The arrow keys (or a stick or d-pad mapped to them) walk the grid on one roving tab stop, and accept, which is Enter or a click, types the focused key. A readout above the grid shows the text so far, or the `placeholder` while it is empty.\n\nThe character keys come from `rows`, one string per row, so a game lays out its own alphabet, a locale's, or a short set for initials; the default is A to Z in three rows and then the digits. Rows of different lengths center under one another, and moving up or down lands on the key nearest the one you left. `wrap` makes stepping past an edge come round to the other side instead of stopping.\n\nThe action row underneath defaults to Shift, Space, Back, and Done. Shift turns every letter over and relabels the keys, and stays on until it is pressed again. Back erases one character, and once nothing is left it raises `cancel`, which is the convention a pad's back button follows. Done raises `done` with the text, and stays unavailable until the text reaches `min-length`; once the text reaches `max-length`, the typing keys stay where they are and type nothing. `actions` reorders, relabels, or drops these, adds Clear, adds a key that types a character such as a dash, or adds a key of your own that raises `action`.\n\nA physical keyboard still types straight in when there is one: any character the keyboard offers, in either case, with Backspace and Escape as the back action.",
	bindings: ["html", "svelte", "astro"],
	render: "auto",
	exposedParts: ["keyboard", "readout", "grid", "row", "key", "shift", "space", "back", "clear", "done", "action"],
	partStates: {
		key: ["disabled"],
		shift: ["pressed", "disabled"],
		space: ["disabled"],
		back: ["disabled"],
		clear: ["disabled"],
		done: ["disabled"],
		action: ["disabled"],
	},
	anatomy: [
		{
			name: "keyboard",
			description: "The panel holding the readout over the key grid.",
			selector: ".xtyle-keyboard",
			tokens: ["--bg-1", "--line-2", "--radius-md", "--space-3", "--font-sans", "--text-body"],
		},
		{
			name: "readout",
			description: "The text entered so far, or the `placeholder` (muted) while it is empty. A polite live region, so each change is announced.",
			selector: ".xtyle-keyboard__readout",
			tokens: ["--bg-0", "--line", "--fg-0", "--fg-2", "--font-mono", "--radius-sm", "--space-2", "--space-3"],
		},
		{
			name: "grid",
			description: "The keys, row by row, named by `label`. One key at a time is in the tab order.",
			selector: ".xtyle-keyboard__grid",
			tokens: ["--space-1"],
		},
		{
			name: "row",
			description: "One row of keys, centered under the widest. The action row (`.xtyle-keyboard__row--actions`) stretches its keys across the full width, Space twice as wide as the rest.",
			selector: ".xtyle-keyboard__row",
			tokens: ["--space-1"],
		},
		{
			name: "key",
			description: "A character key from `rows`. Publishes `disabled` once the text is full.",
			selector: ".xtyle-keyboard__key",
			tokens: ["--bg-2", "--line-2", "--fg-1", "--radius-sm", "--border-thin", "--border-thick", "--state-hover", "--state-press", "--ring"],
		},
		{
			name: "shift",
			description: "The Shift key, an `aria-pressed` toggle that publishes `pressed` while letters are turned over.",
			selector: ".xtyle-keyboard__key--shift",
			tokens: ["--accent", "--accent-bg", "--accent-text"],
		},
		{
			name: "space",
			description: "The Space key. Publishes `disabled` once the text is full.",
			selector: ".xtyle-keyboard__key--space",
		},
		{
			name: "back",
			description: "The Back key: erases one character, then raises `cancel` once nothing is left.",
			selector: ".xtyle-keyboard__key--back",
		},
		{
			name: "clear",
			description: "The Clear key, when `actions` includes it: empties the text. Publishes `disabled` while the text is empty.",
			selector: ".xtyle-keyboard__key--clear",
		},
		{
			name: "done",
			description: "The Done key, drawn in the accent: raises `done`. Publishes `disabled` while the text is shorter than `min-length`.",
			selector: ".xtyle-keyboard__key--done",
			tokens: ["--accent", "--accent-fg"],
		},
		{
			name: "action",
			description: "A key of your own from `actions`: one that types its `text`, or one that raises `action`.",
			selector: ".xtyle-keyboard__key--custom",
		},
	],
	props: [
		{
			name: "value",
			type: "string",
			default: '""',
			description: "The text entered so far. Reflected to the attribute as it changes, and posted under `name` when the keyboard sits in a `<form>`.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "rows",
			type: "string[]",
			default: '["ABCDEFGHIJ", "KLMNOPQRST", "UVWXYZ", "1234567890"]',
			description: "The character keys, one string per row, each character a key. Lay out your own alphabet, a locale's, or a short set for initials. On the attribute, write rows separated by spaces, or a JSON array when a row holds a space.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "actions",
			type: "Array<string | { id, label?, text? }>",
			default: '["shift", "space", "back", "done"]',
			description:
				"The action row, in order. A built-in id (`shift`, `space`, `back`, `clear`, `done`) gives that key's behavior; an object with a built-in id relabels it (`{ id: \"done\", label: \"OK\" }`). Any other string is a key that types itself, like `\"-\"`, and an object with your own `id` either types its `text` or, without one, raises `action` with that id. An empty list draws no action row. On the attribute, a comma-separated list or a JSON array.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "shift",
			type: "boolean",
			default: "false",
			description: "Turns every letter over (upper to lower, lower to upper) and relabels the keys. The Shift key toggles it.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "maxLength",
			type: "number",
			description: "The most characters the text may hold. Once reached, the typing keys stay focusable but type nothing.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "minLength",
			type: "number",
			default: "0",
			description: "The fewest characters Done accepts. Below it, Done stays focusable, dimmed, and raises nothing.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "placeholder",
			type: "string",
			description: "What the readout shows, muted, while the text is empty.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "wrap",
			type: "boolean",
			default: "false",
			description: "Stepping past an edge of the grid comes round to the other side of the same row or column. Off, the cursor stops at the edge.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "size",
			type: "Size",
			default: "md",
			description: "The key and type size: `sm`, `md`, or `lg`.",
			bindings: ["html", "svelte", "astro"],
			options: ["sm", "md", "lg"],
		},
		{
			name: "label",
			type: "string",
			default: "Keyboard",
			description: "The accessible name of the key grid. The host's `aria-label` / `aria-labelledby` wins over it.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "disabled",
			type: "boolean",
			default: "false",
			description: "Disables every key and takes the grid out of the tab order.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "focusable",
			type: "boolean",
			default: "true",
			description: "Set `false` to keep every key out of sequential focus navigation, for a game that drives the keyboard from its own cursor through `press()`.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "cursor",
			type: "boolean",
			default: "false",
			description:
				"Marks the keyboard as the one an app-owned cursor rests on, and draws exactly the `:focus-visible` ring (forced-colors outline included) on the key under that cursor without moving DOM focus. For a game driving it through `press()`, usually alongside `focusable={false}`. Changes no ARIA.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "name",
			type: "string",
			description: "The form field name the text posts under.",
			bindings: ["html", "svelte", "astro"],
		},
	],
	events: [
		{
			name: "input",
			detail: "{ value }",
			description: "The text changed: a key typed, Back or Clear erased, or a physical key typed in.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "done",
			detail: "{ value }",
			description: "Done was activated with the text at least `min-length` long. Named `done` rather than `submit` so it never reaches an enclosing `<form>`'s submit listeners.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "cancel",
			description: "The back action ran with nothing left to erase: Back, Backspace, or Escape on empty text.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "action",
			detail: "{ id, value }",
			description: "A key of your own from `actions`, one with no `text`, was activated.",
			bindings: ["html", "svelte", "astro"],
		},
	],
	methods: [
		{
			name: "press",
			description: "`press(key): boolean` drives the keyboard with no DOM key events, for a game whose input layer turns a stick and a confirm button into actions. The arrows, `Home`, and `End` walk the grid, moving DOM focus along when focus is already inside the keyboard and otherwise moving only the cursor (drawn by `cursor`); `Enter` or `\" \"` activates the key under the cursor; `Backspace` or `Escape` is the back action; a single character the layout carries types it. Answers whether the press did anything (false at a non-wrapping edge, on an unavailable key, or while disabled).",
			bindings: ["html", "svelte"],
		},
	],
	variants: [],
	sizes: [
		{ name: "sm", description: "Compact keys for a corner of the screen.", className: "xtyle-keyboard--sm" },
		{ name: "md", description: "The default keys.", className: "xtyle-keyboard", isDefault: true },
		{ name: "lg", description: "Keys for a couch-distance screen.", className: "xtyle-keyboard--lg" },
	],
	states: [
		{
			name: "unavailable",
			description: "A key that can't be taken right now (a typing key once the text is full, Done below `min-length`, Clear while empty): dimmed through the theme's disabled tokens and `aria-disabled`, but still focusable, so the cursor never jumps.",
			selector: '.xtyle-keyboard__key[aria-disabled="true"]',
			tokens: ["--state-disabled", "--fg-disabled", "--line"],
		},
		{
			name: "shifted",
			description: "Shift is on: the Shift key is pressed and the letters read turned over.",
			selector: '.xtyle-keyboard__key--shift[aria-pressed="true"]',
			tokens: ["--accent", "--accent-bg", "--accent-text"],
		},
		{
			name: "cursor",
			description: "App-owned cursor: `cursor` puts `data-cursor` on the key under the cursor, which shares the focus-visible rule, so it draws the same ring and the same forced-colors outline while DOM focus stays where it is. The mark follows `press()`.",
			selector: ".xtyle-keyboard__key[data-cursor]",
			tokens: ["--ring", "--border-thick"],
		},
		{
			name: "empty",
			description: "Nothing entered yet: the readout shows the `placeholder`, muted.",
			selector: ".xtyle-keyboard__readout--empty",
			tokens: ["--fg-2"],
		},
		{
			name: "disabled",
			description: "The whole keyboard is disabled: every key is a disabled button.",
			selector: ".xtyle-keyboard--disabled",
			tokens: ["--state-disabled", "--fg-disabled"],
		},
	],
	slots: [],
	consumedTokens: [
		"--accent",
		"--accent-bg",
		"--accent-fg",
		"--accent-text",
		"--bg-0",
		"--bg-1",
		"--bg-2",
		"--border-normal",
		"--border-thick",
		"--border-thin",
		"--cursor-action",
		"--cursor-disabled",
		"--duration-fast",
		"--ease-standard",
		"--fg-0",
		"--fg-1",
		"--fg-2",
		"--fg-disabled",
		"--font-mono",
		"--font-sans",
		"--line",
		"--line-2",
		"--radius-md",
		"--radius-sm",
		"--ring",
		"--space-1",
		"--space-2",
		"--space-3",
		"--state-disabled",
		"--state-hover",
		"--state-press",
		"--text-body",
		"--text-lg",
		"--text-sm",
		"--weight-medium",
	],
	composition: [
		"Open it in a `Dialog` or `Sheet` when a game needs a name, and close that on `done` or `cancel`.",
		"Set a `HintBar` under it with the pad's prompts (`Type`, `Back`, `Done`), so a player knows which button erases.",
		"For high-score initials, give it a short `rows` set, `min-length` and `max-length` of 3, and `wrap`, so the cursor cycles like an arcade cabinet's.",
	],
	a11y: [
		"The keys are real `<button>`s in a `role=\"group\"` named by `label`, with one roving tab stop: Tab reaches the grid once, the arrow keys move within it, and Home and End reach the ends of the row. Arrow keys follow the reading direction in a right-to-left page.",
		"The readout is a polite live region (`role=\"status\"`), so a screen reader hears the text after each key.",
		"A key that can't be taken right now carries `aria-disabled=\"true\"` and stays focusable, so the cursor never jumps away from where the player left it.",
		"Shift is an `aria-pressed` toggle.",
		"`cursor` is visual only and sets no ARIA: an app-owned cursor is not focus. The readout still announces each typed character; a game that needs the cursor's key announced moves real focus or owns a live region.",
		"The dimmed keys draw in `GrayText` under `forced-colors: active`.",
	],
	examples: [
		{
			id: "name-entry",
			title: "A name entry",
			description: "Done waits for three characters and the text stops at twelve. Back erases, and raises `cancel` once the readout is empty.",
			source: { html: htmlExample, svelte: svelteExample, astro: astroExample },
		},
		{
			id: "initials",
			title: "High-score initials",
			description: "A letters-only `rows` set, three characters exactly, a key that types a dash, a key of your own that raises `action`, Done relabeled, and `wrap` so the cursor cycles.",
			source: { html: initialsHtmlExample, svelte: initialsSvelteExample, astro: initialsAstroExample },
		},
		{
			id: "pad",
			title: "Driven by a game",
			description: "A game's input layer calls `press(key)` with no DOM key events. `cursor` draws the key under the cursor while `focusable={false}` leaves focus with the game.",
			source: { html: padHtmlExample, svelte: padSvelteExample, astro: padAstroExample },
		},
		{
			id: "locale",
			title: "A locale's alphabet",
			description: "A French layout in lowercase, with every action key relabeled and Clear added. Shift turns the accented letters over too.",
			source: { html: localeHtmlExample, svelte: localeSvelteExample, astro: localeAstroExample },
		},
	],
};
