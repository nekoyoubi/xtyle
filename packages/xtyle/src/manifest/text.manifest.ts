import type { ComponentManifest } from "./types.js";
import { FULL_TONES } from "../vocab.js";

/** The on-surface chromatic ink each tone resolves to; AA-clean against `--bg-0`. */
const toneVividTokens = FULL_TONES.map((t) => `--${t}-vivid`);

const htmlExample = `<xtyle-text>The quiet default: body copy at comfortable measure.</xtyle-text>

<xtyle-text size="lg" weight="semibold">A lead paragraph that sets up the section.</xtyle-text>

<xtyle-text tone="muted" size="sm">A muted aside, dialed down a notch.</xtyle-text>

<xtyle-text as="span" tone="subtle" size="xs">inline fine print</xtyle-text>

<xtyle-text mono size="sm">npm install @xtyle/core</xtyle-text>`;

const svelteExample = `<script lang="ts">
	import { Text } from "@xtyle/svelte";
</script>

<Text>The quiet default: body copy at comfortable measure.</Text>

<Text size="lg" weight="semibold">A lead paragraph that sets up the section.</Text>

<Text tone="muted" size="sm">A muted aside, dialed down a notch.</Text>

<Text as="span" tone="subtle" size="xs">inline fine print</Text>

<Text mono size="sm">npm install @xtyle/core</Text>`;

const astroExample = `---
import { Text } from "@xtyle/astro";
---

<Text>The quiet default: body copy at comfortable measure.</Text>

<Text size="lg" weight="semibold">A lead paragraph that sets up the section.</Text>

<Text tone="muted" size="sm">A muted aside, dialed down a notch.</Text>

<Text as="span" tone="subtle" size="xs">inline fine print</Text>

<Text mono size="sm">npm install @xtyle/core</Text>`;

export const textManifest: ComponentManifest = {
	id: "text",
	name: "Text",
	category: "content",
	since: "0.1.0",
	keywords: ["paragraph", "body text", "copy", "prose", "span", "typography"],
	seeAlso: ["heading", "eyebrow", "link"],
	summary: "A body-text primitive: paragraph or inline span across four sizes, four weights, three leadings, and four tones.",
	description:
		"Text is the primitive for running copy. It renders a block `<p>` by default or an inline `<span>` via the `as` prop, then tunes appearance along four independent axes: `size` (xs, sm, body, lg), `weight` (normal, medium, semibold, bold), `leading` (tight, snug, loose), and `tone`. A `mono` flag swaps the family to the monospace stack for inline code and tabular figures. Every axis maps to a design token, so a paragraph picks up the active theme's type scale and ink ladder without any local color: the `default`/`muted`/`subtle` emphasis tones read as `--fg-0`/`--fg-2`/`--fg-3`, and the full color roster (every semantic role, accent variant, or named hue) paints the copy in that tone's on-surface ink, derived to stay legible against the page.",
	bindings: ["html", "svelte", "astro"],
	render: "auto",
	exposedParts: ["text"],
	anatomy: [
		{
			name: "text",
			description: "The paragraph or span element carrying the size, weight, leading, tone, and mono classes; exposed as `::part(text)` for a consumer-side color override.",
			selector: ".xtyle-text",
			tokens: ["--font-sans", "--text-body", "--weight-normal", "--leading-normal", "--fg-0"],
		},
	],
	props: [
		{
			name: "as",
			type: "TextAs",
			default: "p",
			description: "The element to render: a block paragraph or an inline span.",
			bindings: ["html", "svelte", "astro"],
			options: ["p", "span"],
		},
		{
			name: "size",
			type: "TextSize",
			default: "body",
			description: "Type scale step. `body` is the default and emits no class.",
			bindings: ["html", "svelte", "astro"],
			options: ["xs", "sm", "body", "lg"],
		},
		{
			name: "weight",
			type: "TextWeight",
			default: "normal",
			description: "Font weight. `normal` is the default and emits no class.",
			bindings: ["html", "svelte", "astro"],
			options: ["normal", "medium", "semibold", "bold"],
		},
		{
			name: "leading",
			type: "TextLeading",
			default: "snug",
			description: "Line height. `snug` is the default (maps to `--leading-normal`) and emits no class.",
			bindings: ["html", "svelte", "astro"],
			options: ["tight", "snug", "loose"],
		},
		{
			name: "tone",
			type: "TextTone",
			default: "default",
			description: "Ink: the `default`/`muted`/`subtle` emphasis ramp off the foreground, or any tone in the full roster (semantic role, accent variant, or named hue) for colored copy in that tone's on-surface ink. `default` emits no class.",
			bindings: ["html", "svelte", "astro"],
			options: ["default", "muted", "subtle", ...FULL_TONES],
		},
		{
			name: "mono",
			type: "boolean",
			default: "false",
			description: "Switches the font family to the monospace stack for inline code and tabular figures.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "fit",
			type: '"none" | "shrink"',
			default: '"none"',
			description:
				"`shrink` fits the text to its box (a card name in a fixed frame, a badge, a ribbon) in stages, stopping at the first that fits: the size steps down to `fitMin`; then each of `fitFallbacks` is tried in turn, fitted again from full size; then the box itself shrinks to `fitWithinMin`; and if nothing fits, the element fires `crowded`. It measures again when the box or the text resizes, when the text changes, once the page's fonts have loaded, and when a theme is applied. The size is scaled through `--xtyle-fit`, so the theme's type scale still decides the starting size. Needs the elements runtime; a server render draws the text at full size.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "fitWithin",
			attr: "fit-within",
			type: "string",
			description:
				"A selector for the box `fit=\"shrink\"` fits inside, matched from the parent outward with `closest()`, for a name that sits in a wrapper inside the frame that actually has the fixed size. Defaults to the parent element.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "fitWithinMin",
			attr: "fit-within-min",
			type: "number",
			default: "1",
			description:
				"The smallest scale the box itself shrinks to once the text is at `fitMin` and the fallbacks are spent. The box's `font-size` steps down and it carries `--xtyle-fit`, so everything in it sized in `em` (an icon, a footer, the art) and every other `Text` in it comes down together, and the text gets more of a fixed frame. `1` leaves the box alone.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "fitFallbacks",
			attr: "fit-fallbacks",
			type: "string[]",
			description:
				"Shorter strings (a short name, an abbreviation) tried in order once the text is at `fitMin` and still overflows, each fitted again from full size. The attribute takes a JSON array. While a fallback shows, the full text is kept as the text's `title`, and the original content comes back the moment it fits again.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "fitMin",
			attr: "fit-min",
			type: "number",
			default: "0.6",
			description: "The smallest scale `fit=\"shrink\"` goes to, as a fraction of the text's own size. Text that still overflows at this scale stays there rather than turning unreadable.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "fitStep",
			attr: "fit-step",
			type: "number",
			default: "0.05",
			description: "How far each `fit=\"shrink\"` step shrinks the scale.",
			bindings: ["html", "svelte", "astro"],
		},
	],
	events: [
		{
			name: "crowded",
			detail: "{ fits, scale, withinScale, fallback }",
			description:
				"Nothing fit under `fit=\"shrink\"`: the text is at `fitMin`, every fallback was tried, and the box is at `fitWithinMin`. Fires once each time the text becomes crowded; `detail.fallback` is the index of the last fallback in effect.",
			bindings: ["html", "svelte"],
		},
	],
	methods: [
		{
			name: "refit",
			description:
				"Measure the fit again on the next frame. The element already watches the box, the text, the fonts, and the theme; call this after changing something else in the box, such as the size of a sibling.",
			bindings: ["html", "svelte"],
		},
	],
	variants: [
		{
			name: "default",
			description: "Primary ink at full strength; the standard reading tone.",
			className: "xtyle-text",
			tokens: ["--fg-0"],
		},
		{
			name: "muted",
			description: "A step down the ink ladder for secondary copy and asides.",
			className: "xtyle-text--muted",
			tokens: ["--fg-2"],
		},
		{
			name: "subtle",
			description: "The quietest ink: captions, fine print, and metadata.",
			className: "xtyle-text--subtle",
			tokens: ["--fg-3"],
		},
		{
			name: "accent",
			description: "Accent-colored ink for a highlighted word, link-like emphasis, or a figure; the first stop of the full tone roster, which paints any run in a tone's on-surface `--{tone}-vivid` ink.",
			className: "xtyle-text--accent",
			tokens: ["--accent-vivid"],
		},
		{
			name: "mono",
			description: "Monospace family for inline code and tabular figures; composes with any tone or size.",
			className: "xtyle-text--mono",
			tokens: ["--font-mono"],
		},
	],
	sizes: [
		{ name: "xs", description: "Smallest: fine print.", className: "xtyle-text--xs" },
		{ name: "sm", description: "Small: secondary copy.", className: "xtyle-text--sm" },
		{ name: "body", description: "Default reading size.", className: "xtyle-text", isDefault: true },
		{ name: "lg", description: "Large: lead paragraphs.", className: "xtyle-text--lg" },
	],
	states: [],
	slots: [
		{
			name: "default",
			description: "The text content.",
			bindings: ["html", "svelte", "astro"],
		},
	],
	consumedTokens: [
		"--fg-0",
		"--fg-2",
		"--fg-3",
		...toneVividTokens,
		"--font-mono",
		"--font-sans",
		"--leading-loose",
		"--leading-normal",
		"--leading-tight",
		"--text-body",
		"--text-lg",
		"--text-sm",
		"--text-xs",
		"--weight-bold",
		"--weight-medium",
		"--weight-normal",
		"--weight-semibold",
	],
	composition: [
		"Pair with Heading for titles; Text carries the running copy beneath them.",
		"Use `mono` for inline code spans; for code blocks reach for a dedicated Code component once it lands.",
		"Compose `tone=\"subtle\"` with `size=\"xs\"` for captions and metadata under cards and figures.",
		"A colored tone renders in its on-surface `--{tone}-vivid` ink by contract. To pin text to a tone's base shade instead, style `::part(text)` from the consumer side: `xtyle-text::part(text) { color: var(--accent) }`. A per-instance custom property set on the host does not reach the inner element's own token register, so `::part` is the reliable seam for a one-off color.",
	],
	a11y: [
		"Renders a native `<p>` or `<span>`, so the semantics carry meaning; no ARIA needed.",
		"Tone is purely visual; the ink ladder (default / muted / subtle) is derived to stay legible against the theme's surfaces, never below contrast thresholds.",
		"`mono` changes only the font family, not the accessible text, so screen readers announce the content unchanged.",
		"Choose `as=\"span\"` only for genuinely inline runs; block copy should stay a `<p>` so structure is conveyed.",
		"`fitMin` is a legibility floor; keep it high enough that the smallest text stays readable, and reach for `fitFallbacks` before pushing it lower. A fallback is what a screen reader announces while it shows, so make each one a real name, not a truncation; the full text stays on the `title`.",
	],
	examples: [
		{
			id: "sizes-tones-and-mono",
			title: "Sizes, tones, and mono",
			description: "The four axes are independent: size, weight, leading, and tone mix freely, and `mono` layers on top.",
			source: { html: htmlExample, svelte: svelteExample, astro: astroExample },
		},
		{
			id: "shrink-to-fit",
			title: "Shrink to fit a frame",
			description: "`fit=\"shrink\"` brings a long name down until it fits its parent's fixed box, never below `fitMin`.",
			source: {
				html: `<div style="inline-size: 8rem; block-size: 2.75rem; overflow: hidden;">
	<xtyle-text size="lg" weight="semibold" fit="shrink" fit-min="0.5">Warden of the Pass</xtyle-text>
</div>`,
				svelte: `<script lang="ts">
	import { Text } from "@xtyle/svelte";
</script>

<div style="inline-size: 8rem; block-size: 2.75rem; overflow: hidden;">
	<Text size="lg" weight="semibold" fit="shrink" fitMin={0.5}>Warden of the Pass</Text>
</div>`,
				astro: `---
import Text from "@xtyle/astro/Text.astro";
---

<div style="inline-size: 8rem; block-size: 2.75rem; overflow: hidden;">
	<Text size="lg" weight="semibold" fit="shrink" fitMin={0.5}>Warden of the Pass</Text>
</div>`,
			},
		},
		{
			id: "fallbacks-and-box",
			title: "Fallbacks, a shrinking box, and crowded",
			description:
				"Once the text is at `fitMin`, `fitFallbacks` are tried in order, then the box shrinks to `fitWithinMin`, and `crowded` fires if nothing fits. The function form, `fitText()` from `@xtyle/core/dom`, takes the same stages, and a fallback there can also be a function that makes room around the text.",
			source: {
				html: `<div class="card" style="inline-size: 8rem; block-size: 4rem; overflow: hidden;">
	<xtyle-text size="lg" weight="semibold" fit="shrink" fit-min="0.7"
		fit-fallbacks='["Warden","Wdn."]' fit-within=".card" fit-within-min="0.85">
		Warden of the Northern Pass
	</xtyle-text>
	<small style="font-size: 0.75em;">Level 12</small>
</div>

<div class="ring-card">
	<div class="ring-card__art"></div>
	<span class="ring-card__name">Warden of the Northern Pass</span>
</div>

<script type="module">
	import { fitText } from "@xtyle/core/dom";

	const name = document.querySelector(".ring-card__name");
	const art = document.querySelector(".ring-card__art");
	fitText(name, {
		min: 0.7,
		fallbacks: [
			() => {
				art.dataset.crowded = "";
				return () => delete art.dataset.crowded;
			},
			"Warden",
		],
		within: name.closest(".ring-card"),
		withinMin: 0.85,
		onCrowded: (result) => console.warn("still crowded", result),
	});
</script>`,
				svelte: `<script lang="ts">
	import { Text } from "@xtyle/svelte";
</script>

<div class="card" style="inline-size: 8rem; block-size: 4rem; overflow: hidden;">
	<Text
		size="lg"
		weight="semibold"
		fit="shrink"
		fitMin={0.7}
		fitFallbacks={["Warden", "Wdn."]}
		fitWithin=".card"
		fitWithinMin={0.85}
		oncrowded={(event) => console.warn("still crowded", event.detail)}
	>
		Warden of the Northern Pass
	</Text>
	<small style="font-size: 0.75em;">Level 12</small>
</div>`,
				astro: `---
import Text from "@xtyle/astro/Text.astro";
---

<div class="card" style="inline-size: 8rem; block-size: 4rem; overflow: hidden;">
	<Text
		size="lg"
		weight="semibold"
		fit="shrink"
		fitMin={0.7}
		fitFallbacks={["Warden", "Wdn."]}
		fitWithin=".card"
		fitWithinMin={0.85}
	>
		Warden of the Northern Pass
	</Text>
	<small style="font-size: 0.75em;">Level 12</small>
</div>`,
			},
		},
	],
};
