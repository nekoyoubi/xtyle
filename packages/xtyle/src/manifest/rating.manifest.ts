import type { ComponentManifest } from "./types.js";
import { FULL_TONES, RATING_LAYOUTS } from "../vocab.js";
import { PALETTES } from "../series.js";

const htmlExample = `<xtyle-rating value="3" label="Rate this product"></xtyle-rating>

<xtyle-rating value="4.5" readonly label="4.5 out of 5 stars"></xtyle-rating>

<xtyle-rating value="4" icon="heart" tone="red" label="Rate this recipe"></xtyle-rating>

<xtyle-rating value="3.5" allow-half label="Rate this stay"></xtyle-rating>

<xtyle-rating value="4" icon="crest--shield-c1--star-s45-cf" colors="skittles" label="Rate this guild"></xtyle-rating>

<form>
	<xtyle-rating value="4" name="score" label="Rate this stay"></xtyle-rating>
</form>

<xtyle-rating value="7" max="10" size="sm" readonly label="7 out of 10"></xtyle-rating>`;

const pipsHtml = `<xtyle-rating readonly icon="slant" value="2" max="5" open="1" locked="2" label="Swordsmanship"></xtyle-rating>

<xtyle-rating readonly icon="slant" value="2" max="5" pending="2" label="Rank after training"></xtyle-rating>

<xtyle-rating readonly icon="shape-square" empty-icon="frame-border" open-icon="rank-open--frame-border--plus-s60" value="2" max="5" open="1" gap="1" label="Ranks"></xtyle-rating>

<xtyle-rating readonly icon="shape-circle" value="6" max="8" tones="success,success,success,warn,warn,danger" label="Heat"></xtyle-rating>

<xtyle-rating readonly icon="shape-diamond" value="5" max="12" layout="ring" size="sm" label="Combo"></xtyle-rating>`;

const pipsSvelte = `<script lang="ts">
	import { Rating } from "@xtyle/svelte";
</script>

<Rating readonly icon="slant" value={2} max={5} open={1} locked={2} label="Swordsmanship" />

<Rating readonly icon="slant" value={2} max={5} pending={2} label="Rank after training" />

<Rating readonly icon="shape-square" emptyIcon="frame-border" openIcon="rank-open--frame-border--plus-s60" value={2} max={5} open={1} gap={1} label="Ranks" />

<Rating readonly icon="shape-circle" value={6} max={8} tones="success,success,success,warn,warn,danger" label="Heat" />

<Rating readonly icon="shape-diamond" value={5} max={12} layout="ring" size="sm" label="Combo" />`;

const pipsAstro = `---
import Rating from "@xtyle/astro/Rating.astro";
---

<Rating readonly icon="slant" value={2} max={5} open={1} locked={2} label="Swordsmanship" />

<Rating readonly icon="slant" value={2} max={5} pending={2} label="Rank after training" />

<Rating readonly icon="shape-square" emptyIcon="frame-border" openIcon="rank-open--frame-border--plus-s60" value={2} max={5} open={1} gap={1} label="Ranks" />

<Rating readonly icon="shape-circle" value={6} max={8} tones="success,success,success,warn,warn,danger" label="Heat" />

<Rating readonly icon="shape-diamond" value={5} max={12} layout="ring" size="sm" label="Combo" />`;

const svelteExample = `<script lang="ts">
	import { Rating } from "@xtyle/svelte";

	let score = $state(3);
</script>

<Rating bind:value={score} label="Rate this product" />

<Rating value={4.5} readonly label="4.5 out of 5 stars" />

<Rating value={4} icon="heart" tone="red" label="Rate this recipe" />

<Rating value={3.5} allowHalf label="Rate this stay" />

<Rating value={4} icon="crest--shield-c1--star-s45-cf" colors="skittles" label="Rate this guild" />

<form>
	<Rating value={4} name="score" label="Rate this stay" />
</form>

<Rating value={7} max={10} size="sm" readonly label="7 out of 10" />`;

const astroExample = `---
import Rating from "@xtyle/astro/Rating.astro";
---

<Rating value={3} label="Rate this product" />

<Rating value={4.5} readonly label="4.5 out of 5 stars" />

<Rating value={4} icon="heart" tone="red" label="Rate this recipe" />

<Rating value={3.5} allowHalf label="Rate this stay" />

<Rating value={4} icon="crest--shield-c1--star-s45-cf" colors="skittles" label="Rate this guild" />

<form>
	<Rating value={4} name="score" label="Rate this stay" />
</form>

<Rating value={7} max={10} size="sm" readonly label="7 out of 10" />`;

export const ratingManifest: ComponentManifest = {
	id: "rating",
	name: "Rating",
	since: "0.6.0",
	category: "control",
	keywords: ["stars", "star rating", "score", "review", "vote", "rank", "pips", "rank pips", "skill points", "hearts", "meter", "segments"],
	seeAlso: ["icon", "slider", "progress"],
	summary: "A row of `max` units, each drawn with the icon for its state: star ratings, rank pips, hearts, heat bars, interactive or read-only.",
	description:
		"Rating draws `max` units and gives each one a state: `filled` up to the value (one `partial` unit for a fraction like 4.5, its filled icon clipped to the fraction), `open` units after it that can be taken now (`open`), `locked` units at the end that can't be reached yet (`locked`), `empty` for the rest, and a previewed change (`pending`) as `gain` past the value or `loss` within it. Each state draws its own icon: `icon` for filled, and `empty-icon`, `open-icon`, `locked-icon`, `gain-icon`, `loss-icon` for the rest. One icon is enough. Without the others, an empty unit is the filled icon's silhouette in the track color, an open one adds a `+` mark (`open-mark`), a locked one dims, a gain lightens, and a loss turns the danger color. So star ratings, slanted rank pips, hollow boxes that fill in, heart containers, and a segmented heat bar are all the same component. Any icon works: `star`, a shape (`slant`, `shape-diamond`, …), a functional glyph, or a composed mark spec (`taco--…`). `tones` colors units by tier, `gap` sets the spacing (a negative step overlaps slanted units so they nest), and `layout` arranges them in a `row`, wrapped lines, or a `ring`. Every unit is the component's fill, so a mod filling `component.rating` can redraw any state or the whole row, and the element keeps the value, keys, pointer, and ARIA either way. By default it is an interactive slider (`role=\"slider\"`, pointer drag, click, Arrow/Home/End, a hover preview drawn as gain or loss, `input` and `change`, a hidden input when `name` is set); `readonly` makes it a fixed `role=\"img\"` display. Retune per instance with `--rating-track`, `--rating-fill`, `--rating-open`, `--rating-locked`, `--rating-gain`, `--rating-loss`, `--xtyle-rating-gap`, and `--xtyle-rating-ring-radius`.",
	bindings: ["html", "svelte", "astro"],
	render: "light",
	anatomy: [
		{
			name: "root",
			description:
				"The control wrapper. Sizes the icons and carries the interactive class, the focus ring, and the per-state color vars (`--rating-track`, `--rating-fill`, `--rating-open`, `--rating-locked`, `--rating-gain`, `--rating-loss`).",
			selector: ".xtyle-rating",
			tokens: ["--neutral-bg", "--accent", "--success", "--danger", "--text-lg", "--ring", "--radius-sm", "--border-thick", "--cursor-action"],
		},
		{
			name: "row",
			description:
				"The fill's own region (`part=\"rows\"`), laying the units out by `layout`: one line, wrapped lines (`.xtyle-rating--wrap` on the root), or a ring (`.xtyle-rating--ring`, sized by `--xtyle-rating-ring-radius`). Spaced by `--xtyle-rating-gap`.",
			selector: ".xtyle-rating__row",
			tokens: ["--space-1"],
		},
		{
			name: "unit",
			description:
				"One unit (`part=\"unit {state}\"`, `data-state`, `data-index`), drawn with its state's icon and colored by its state: `.xtyle-rating__unit--filled`, `--partial`, `--empty`, `--open`, `--locked`, `--gain`, `--loss`. A unit drawing its state's own icon also carries `--own`. A per-unit tone arrives as `--xtyle-rating-unit-fill`, and `--xtyle-rating-i` / `--xtyle-rating-n` give its position for a ring. The hover preview sets `data-preview=\"gain\"` or `\"loss\"` on the units it would change.",
			selector: ".xtyle-rating__unit",
			tokens: ["--neutral-bg", "--accent", "--success", "--danger"],
		},
		{
			name: "unit-fill",
			description: "Inside a `partial` unit, the filled icon clipped by width to the unit's fraction.",
			selector: ".xtyle-rating__unit-fill",
			tokens: ["--accent"],
		},
		{
			name: "mark",
			description: "The `+` (or `open-mark`) laid over an open unit that has no icon of its own, in the open color.",
			selector: ".xtyle-rating__mark",
			tokens: ["--success", "--weight-bold"],
		},
	],
	props: [
		{
			name: "value",
			type: "number",
			default: "0",
			description: "The rating. Fractional values render a partial icon; clamped to `0..max`. Two-way bindable in Svelte.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "max",
			type: "number",
			default: "5",
			description: "How many icons to draw.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "icon",
			type: "string",
			default: "star",
			description:
				"The icon a filled unit draws: `star` (default), a shape (`slant`, `shape-diamond`, `shape-square`, …), any functional glyph by name (`heart`, `bolt`, …), or a composed mark spec (a `--` name like `taco--…`) for a colorful multi-layer mark.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "emptyIcon",
			type: "string",
			description: "The icon an empty unit draws (`empty-icon`). Defaults to the filled icon's silhouette in the track color.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "openIcon",
			type: "string",
			description: "The icon an open unit draws (`open-icon`), in the open color. Defaults to the empty icon with `openMark` over it.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "lockedIcon",
			type: "string",
			description: "The icon a locked unit draws (`locked-icon`). Defaults to the empty icon, dimmed.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "gainIcon",
			type: "string",
			description: "The icon a previewed gain draws (`gain-icon`). Defaults to the filled icon, lightened.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "lossIcon",
			type: "string",
			description: "The icon a previewed loss draws (`loss-icon`). Defaults to the filled icon in the danger color.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "open",
			type: "number",
			default: "0",
			description: "How many units after the filled ones are available to take now. They draw as `open`, and the label says how many.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "locked",
			type: "number",
			default: "0",
			description: "How many units at the end can't be reached yet. They draw as `locked`.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "pending",
			type: "number",
			default: "0",
			description: "A previewed change to the value, without moving it: positive draws the units it would fill as `gain`, negative draws the filled units it would take as `loss`.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "openMark",
			type: "string",
			default: "+",
			description: "The mark laid over an open unit that has no `openIcon` (`open-mark`). Empty draws none.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "tones",
			type: "string",
			description: "A tone per unit, comma-separated, for tiers (`success,success,warn,danger`). The last carries on past the list; a blank entry takes `tone`.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "openTone",
			type: "string",
			default: "success",
			description: "The color of an open unit's mark or own icon (`open-tone`). Sets `--rating-open`.",
			bindings: ["html", "svelte", "astro"],
			options: [...FULL_TONES],
		},
		{
			name: "gap",
			type: "string | number",
			description: "Space between units: a space step (`0`–`8`, negative to overlap) or any CSS length. Unset, stars keep a hairline and `slant` overlaps so the pips nest. Sets `--xtyle-rating-gap`.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "layout",
			type: "\"row\" | \"wrap\" | \"ring\"",
			default: "row",
			description: "How the units are arranged: one line, wrapping lines, or a ring around a center (sized by `--xtyle-rating-ring-radius`).",
			bindings: ["html", "svelte", "astro"],
			options: [...RATING_LAYOUTS],
		},
		{
			name: "readonly",
			type: "boolean",
			default: "false",
			description:
				"Renders a fixed, fractional display (`role=\"img\"`) instead of the interactive slider. Omit it (the default) for an editable control.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "allowHalf",
			type: "boolean",
			default: "false",
			description: "Snaps interactive input (pointer and keys) to half steps instead of whole ones. The attribute is `allow-half`; the older all-lowercase `allowhalf` is still read.",
			bindings: ["html", "svelte", "astro"],
			aliases: ["allowhalf"],
		},
		{
			name: "tone",
			type: "string",
			description: "Fill hue for a monochrome icon: a register token name (`accent`, `success`, `red`, …). Sets `--rating-fill`.",
			bindings: ["html", "svelte", "astro"],
			options: [...FULL_TONES],
		},
		{
			name: "colors",
			type: "Palette",
			default: "accents",
			description: "The palette a colorful mark spec draws its colors from (`accents`, `skittles`, …).",
			bindings: ["html", "svelte", "astro"],
			options: [...PALETTES],
		},
		{
			name: "size",
			type: "Size",
			default: "md",
			description: "Icon size: `sm`, `md`, or `lg`.",
			bindings: ["html", "svelte", "astro"],
			options: ["sm", "md", "lg"],
		},
		{
			name: "name",
			type: "string",
			description: "Form field name; when set (and interactive), the current value posts through a hidden input.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "label",
			type: "string",
			description: "Accessible label. Defaults to the element's text content, then to a generated `\"{value} out of {max}\"`, with `, {open} available` when any are open.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "static",
			type: "boolean",
			default: "false",
			description:
				"Astro only: keep the server-rendered units but never load the runtime to hydrate them, so a static rating reads correctly, every state and fraction included. Pointer and keyboard input are what hydration adds, which is what `readonly` already opts out of. The Svelte and raw-element paths always upgrade, so they carry no equivalent.",
			bindings: ["astro"],
		},
	],
	events: [
		{ name: "input", detail: "{ value }", description: "The rating changed as the pointer moves across the row.", bindings: ["html", "svelte", "astro"] },
		{ name: "change", detail: "{ value }", description: "The rating was committed.", bindings: ["html", "svelte", "astro"] },
	],
	variants: [],
	sizes: [
		{ name: "sm", description: "Small icons.", className: "xtyle-rating--sm" },
		{ name: "md", description: "Default.", className: "xtyle-rating", isDefault: true },
		{ name: "lg", description: "Large icons.", className: "xtyle-rating--lg" },
	],
	states: [
		{
			name: "interactive",
			description: "Editable (the default, `readonly` absent): `role=\"slider\"`, focusable, pointer- and key-driven, with a pointer cursor.",
			selector: ".xtyle-rating--interactive",
			tokens: [],
		},
		{
			name: "hover",
			description: "Pointer over an interactive control: the units the value under the cursor would change take `data-preview=\"gain\"` or `\"loss\"`, without committing it.",
			selector: ".xtyle-rating--interactive:hover",
			tokens: [],
		},
		{
			name: "focus-visible",
			description: "Keyboard focus on an interactive control: a token-colored ring around the rounded control.",
			selector: ".xtyle-rating--interactive:focus-visible",
			tokens: ["--ring", "--radius-sm", "--border-thick", "--cursor-action"],
		},
		{
			name: "readonly",
			description: "Non-interactive display (`readonly` set): a fixed `role=\"img\"` with no cursor, tab stop, or events.",
			selector: ".xtyle-rating:not(.xtyle-rating--interactive)",
			tokens: [],
		},
	],
	slots: [
		{
			name: "default",
			description: "The no-JS fallback text, adopted as the accessible label. Give a human-readable score or prompt like `4.5 out of 5` or `Rate this product`.",
			bindings: ["html", "svelte", "astro"],
		},
	],
	consumedTokens: ["--accent", "--neutral-bg", "--line", "--success", "--danger", "--space-1", "--weight-bold", "--ring", "--text-lg", "--text-sm", "--text-2xl", "--radius-sm", "--border-thick", "--cursor-action"],
	composition: [
		"Leave it interactive to collect a rating in a form; pair it with a `name` so the value posts, or bind `value` in Svelte.",
		"Add `readonly` beside a product title with the numeric score and review count for a summary row.",
		"Swap `icon` (a `heart` with `tone=\"red\"`, a `bolt`, a colorful mark) so the rating matches the thing being rated.",
		"Use `size=\"sm\"` inside a dense list of results, `lg` for a hero or a single featured review.",
		"Every unit is the fill's markup: a mod filling `component.rating` can redraw any state, lay the units out its own way, or swap the glyph entirely, and the value, keys, ARIA, and form posting all keep working.",
		"For rank pips, use `readonly` with `icon=\"slant\"`, `open` for the ranks that can be taken now, `locked` for the ones that can't, and `pending` to preview what a choice would add or cost.",
		"Give each state its own icon when the look calls for it: a hollow box (`empty-icon`), a hollow box with a plus (`open-icon`), a solid box (`icon`).",
	],
	a11y: [
		"Interactive, it is a `role=\"slider\"` with `aria-valuemin`/`aria-valuemax`/`aria-valuenow`/`aria-valuetext` kept in sync, focusable, and driven by Arrow keys (by step), Home/End (to min/max), plus pointer drag and click.",
		"Read-only, it is a single `role=\"img\"` with a text label, so assistive tech announces the score once (\"2 out of 5, 1 available\") instead of reading each unit; the units are decorative.",
		"The value is carried by the label, not by color alone, so a color-deficient user gets the same information.",
		"With `name` set, an interactive control writes its value to a hidden input so it participates in form submission.",
		"With no JavaScript the fallback text stays visible, so the score or prompt is never lost behind the enhancement.",
	],
	examples: [
		{
			id: "interactive-and-icons",
			title: "Interactive, read-only, and custom icons",
			description:
				"An editable star rating, a fractional read-only score, a heart rating tinted red, a half-step control, a colorful mark drawn from a palette, a form-posting control, and a compact 10-point display.",
			source: { html: htmlExample, svelte: svelteExample, astro: astroExample },
		},
		{
			id: "rank-pips",
			title: "Rank pips and other unit meters",
			description:
				"Nested slanted pips with an open rank and two locked ones, a training preview drawn as gain, hollow boxes that take a plus when open and fill solid, a heat bar colored by tier, and a combo counter laid out in a ring.",
			source: { html: pipsHtml, svelte: pipsSvelte, astro: pipsAstro },
		},
	],
};
