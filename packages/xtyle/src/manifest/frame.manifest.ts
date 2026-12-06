import type { ComponentManifest, PropDef } from "./types.js";
import { BUILT_IN_FRAME_KINDS } from "../frames/builtins.js";
import type { FrameParam } from "../frames/types.js";

function paramType(param: FrameParam): string {
	if (param.type === "enum") return (param.options ?? []).map((option) => JSON.stringify(option)).join(" | ");
	return param.type === "number" || param.type === "integer" ? "number" : param.type === "boolean" ? "boolean" : "string";
}

function paramProps(): PropDef[] {
	const byName = new Map<string, Array<{ kind: string; param: FrameParam }>>();
	for (const kind of BUILT_IN_FRAME_KINDS) {
		for (const param of kind.params) byName.set(param.name, [...(byName.get(param.name) ?? []), { kind: kind.name, param }]);
	}
	return [...byName].map(([name, takers]) => {
		const types = [...new Set(takers.map(({ param }) => paramType(param)))];
		const defaults = [...new Set(takers.map(({ param }) => String(param.default)))];
		const code = (text: string): string => `\`${text}\``;
		const kinds = takers.map(({ kind }) => code(kind)).join(", ");
		const shown = (value: string): string => (value === "" ? "empty" : code(value));
		const perKind = defaults.length > 1 ? ` Defaults: ${takers.map(({ kind, param }) => `${kind} ${shown(String(param.default))}`).join(", ")}.` : "";
		const descriptions = [...new Set(takers.map(({ param }) => param.description ?? ""))].filter(Boolean);
		const described =
			descriptions.length <= 1
				? `${descriptions[0] ?? ""} A parameter of ${kinds}.`
				: descriptions
						.map((text) => `${takers.filter(({ param }) => param.description === text).map(({ kind }) => code(kind)).join(", ")}: ${text}`)
						.join(" ");
		const enumOptions = takers.find(({ param }) => param.type === "enum")?.param.options;
		return {
			name,
			type: types.join(" | "),
			...(defaults.length === 1 && defaults[0] !== "" ? { default: defaults[0] } : {}),
			description: `${described}${perKind}`,
			bindings: ["html", "svelte", "astro"],
			...(enumOptions ? { options: [...enumOptions] } : {}),
		} satisfies PropDef;
	});
}

const htmlExample = `<xtyle-frame kind="titled" heading="Crafting" glow-size="5" tab-style="striped">
	<p>Pick a recipe on the left to see what it takes.</p>
	<xtyle-button slot="actions" size="sm">Make</xtyle-button>
	<xtyle-button slot="actions" size="sm" variant="ghost">Back</xtyle-button>
</xtyle-frame>`;

const svelteExample = `<script lang="ts">
	import { Frame, Button } from "@xtyle/svelte";
</script>

<Frame kind="titled" heading="Crafting" params={{ glowSize: 5, tabStyle: "striped" }}>
	<p>Pick a recipe on the left to see what it takes.</p>
	{#snippet actions()}
		<Button size="sm">Make</Button>
		<Button size="sm" variant="ghost">Back</Button>
	{/snippet}
</Frame>`;

const astroExample = `---
import Frame from "@xtyle/astro/Frame.astro";
import Button from "@xtyle/astro/Button.astro";
---

<Frame kind="titled" heading="Crafting" params={{ glowSize: 5, tabStyle: "striped" }}>
	<p>Pick a recipe on the left to see what it takes.</p>
	<Button slot="actions" size="sm">Make</Button>
	<Button slot="actions" size="sm" variant="ghost">Back</Button>
</Frame>`;

const kindsHtmlExample = `<xtyle-frame kind="plate" corners="tr bl" heading="Status">Shields holding.</xtyle-frame>
<xtyle-frame kind="brackets" line="accent-2" length="18">Target acquired.</xtyle-frame>
<xtyle-frame kind="slice" src="frames/panel.svg" slice="30" outset="14" inset="20" fill>Sliced art.</xtyle-frame>`;

const kindsSvelteExample = `<script lang="ts">
	import { Frame } from "@xtyle/svelte";
</script>

<Frame kind="plate" heading="Status" params={{ corners: "tr bl" }}>Shields holding.</Frame>
<Frame kind="brackets" params={{ line: "accent-2", length: 18 }}>Target acquired.</Frame>
<Frame kind="slice" params={{ src: "frames/panel.svg", slice: "30", outset: "14", inset: "20", fill: true }}>Sliced art.</Frame>`;

const kindsAstroExample = `---
import Frame from "@xtyle/astro/Frame.astro";
---

<Frame kind="plate" heading="Status" params={{ corners: "tr bl" }}>Shields holding.</Frame>
<Frame kind="brackets" params={{ line: "accent-2", length: 18 }}>Target acquired.</Frame>
<Frame kind="slice" params={{ src: "frames/panel.svg", slice: "30", outset: "14", inset: "20", fill: true }}>Sliced art.</Frame>`;

const customHtmlExample = `<script type="module">
	import { registerFrameKind, chamferOutline, framedShape, lineLayer, polylinePath } from "@xtyle/core/frames";

	registerFrameKind({
		name: "ticket",
		params: [
			{ name: "line", type: "color", default: "accent" },
			{ name: "fill", type: "color", default: "bg-1" },
			{ name: "notch", type: "number", default: 10, min: 0 },
		],
		draw(box, p) {
			const outline = chamferOutline(box.width, box.height, p.notch, ["tl", "bl"]);
			const tear = lineLayer(polylinePath([[box.width - 40, 6], [box.width - 40, box.height - 6]]), p.line, 1, 0.6);
			return {
				layers: [...framedShape(outline, { line: p.line, lineWidth: 2, fill: p.fill, fillAlpha: 1, scanlines: 0, shade: p.line, shadeAlpha: 0, inset: 0, glowSize: 0, glowStrength: 0 }), tear],
				padding: [12, 52, 12, 16],
				bleed: 2,
			};
		},
	});
</script>

<xtyle-frame kind="ticket">Admit one.</xtyle-frame>`;

const customSvelteExample = `<script lang="ts">
	import { Frame } from "@xtyle/svelte";
	import { registerFrameKind } from "@xtyle/core/frames";
	import { ticket } from "./ticket-frame";

	registerFrameKind(ticket);
</script>

<Frame kind="ticket">Admit one.</Frame>`;

const customAstroExample = `---
import Frame from "@xtyle/astro/Frame.astro";
---

<Frame kind="ticket">Admit one.</Frame>

<script>
	import { registerFrameKind } from "@xtyle/core/frames";
	import { ticket } from "../ticket-frame";

	registerFrameKind(ticket);
</script>`;

export const frameManifest: ComponentManifest = {
	id: "frame",
	name: "Frame",
	category: "shell",
	since: "0.14.0",
	keywords: ["panel", "hud", "chamfer", "cut corner", "brackets", "titled", "tab", "nine-patch", "sci-fi", "game", "window", "border"],
	seeAlso: ["panel", "card", "nine-patch", "dialog"],
	summary: "A frame drawn for its box by a frame kind: a titled HUD panel, a cut-corner plate, corner brackets, or sliced art.",
	description:
		"Frame draws chrome that a border can't: a shape that depends on the box it's in. A **frame kind** measures the element, its heading, and its actions, and draws to fit, so the corners stay sharp at any size and a title tab grows with the title.\n\nFour kinds ship. `titled` is a chamfered panel whose heading sits in a tab nested in a notch of the frame, with the `actions` slot in a footer beside it. `plate` is the same line, glow, fill, and scanlines with no tab, cutting whichever `corners` you name. `brackets` draws an L at each corner and nothing between. `slice` draws nine-patch art.\n\nEach kind declares its parameters, and each is an attribute in kebab-case (`tab-height`, `glow-size`) or a key of `params`. A color parameter takes a token (`accent`, `line-strong`) or any CSS color; a token draws as `var(--token)`, so the frame follows the theme as it changes.\n\nKinds are a registry, last-wins on the name. `registerFrameKind` adds one in a few lines over the primitives the built-ins are made of (`chamferOutline`, `framedShape`, `glowLayers`, `hatchPath`, from `@xtyle/core/frames`), and a mod adds one through the `xtyle.frame-kinds` slot with `loadFrameKinds`, its drawing run in the sandbox.\n\nBefore it is measured, on a server render or with no script, a kind's CSS fallback holds its shape: a clip path for the chamfered kinds, gradient arms for the brackets.",
	bindings: ["html", "svelte", "astro"],
	render: "auto",
	exposedParts: ["frame", "layer", "title", "title-text", "content", "body", "actions", "actions-row"],
	anatomy: [
		{
			name: "frame",
			description: "The frame's box, laid out as a column so the content can fill it. Carries the kind on `data-kind`.",
			selector: ".xtyle-frame",
			tokens: ["--fg-0", "--font-sans"],
		},
		{
			name: "layer",
			description: "The art layer behind the content, holding the drawing's SVG and any sliced art, or the fallback before the frame is measured.",
			selector: ".xtyle-frame__layer",
		},
		{
			name: "art",
			description: "The drawing's paths as one SVG, reaching past the box by the drawing's bleed for a glow.",
			selector: ".xtyle-frame__art",
			tokens: ["--line-strong", "--line", "--bg-2", "--scrim", "--accent"],
		},
		{
			name: "patch",
			description: "A `NinePatch` drawing a `slice` kind's art.",
			selector: ".xtyle-frame__patch",
		},
		{
			name: "fallback",
			description: "The kind's CSS fallback, holding the shape before the frame is measured.",
			selector: ".xtyle-frame__fallback",
		},
		{
			name: "title",
			description: "The heading. A `titled` frame places it in its tab, in the tab text color; any other kind leads the content with it.",
			selector: ".xtyle-frame__title",
			tokens: ["--font-display", "--text-xs", "--weight-semibold", "--leading-tight", "--accent-fg", "--fg-1", "--space-2", "--space-6"],
		},
		{
			name: "content",
			description: "The content area, padded clear of the frame by the drawing.",
			selector: ".xtyle-frame__content",
		},
		{
			name: "actions",
			description: "The actions row: in a `titled` frame's footer beside the tab, under the content otherwise.",
			selector: ".xtyle-frame__actions",
			tokens: ["--space-2", "--space-3"],
		},
	],
	props: [
		{
			name: "kind",
			type: "string",
			default: "plate",
			description: "The frame kind that draws it: `titled`, `plate`, `brackets`, `slice`, or any kind registered with `registerFrameKind` or a mod.",
			bindings: ["html", "svelte", "astro"],
			options: ["titled", "plate", "brackets", "slice"],
		},
		{
			name: "name",
			type: "string",
			description:
				"A theme frame to wear, by name: the frame the applied theme (or `registerFrames`) holds under that name lends its kind and parameters, and `kind`, `params`, and the parameter attributes lay over them. The frame follows the theme as it changes.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "heading",
			type: "string",
			description: "The heading. A `titled` frame draws it uppercase in its tab, and the tab and the notch follow its width; any other kind leads the content with it. Names the frame as a group.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "label",
			type: "string",
			description: "The accessible name of a frame with no heading, naming it as a group.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "params",
			type: "Record<string, unknown>",
			description:
				"The kind's parameters by name, in camelCase. Every parameter is also an attribute in kebab-case, which wins over `params`. `titled`: `chamfer`, `tabHeight`, `gap`, `tabPadding`, `nudge`, `inset`, `padding`, `line`, `lineWidth`, `glowSize`, `glowStrength`, `fill`, `fillAlpha`, `scanlines`, `shade`, `shadeAlpha`, `tab`, `tabText`, `tabStyle` (`solid` or `striped`), `notch`. `plate`: `chamfer`, `corners` (`all`, or any of `tl tr br bl`), `inset`, `padding`, `gap`, and the line and fill parameters. `brackets`: `length`, `inset`, `padding`, `gap`, and the line and fill parameters (no fill by default). `slice`: `src`, `slice`, `width`, `outset`, `inset`, `repeat`, `fill`, `tint`.",
			bindings: ["html", "svelte", "astro"],
		},
		...paramProps(),
	],
	variants: [],
	sizes: [],
	states: [
		{
			name: "unmeasured",
			description: "Before the frame has a size: the kind's CSS fallback holds the shape, and a `titled` heading sits at the bottom-left as a plain tab.",
			selector: ".xtyle-frame--unmeasured",
		},
		{
			name: "measured",
			description: "The kind has drawn for the measured box.",
			selector: ".xtyle-frame--measured",
		},
	],
	slots: [
		{ name: "default", description: "The content, padded clear of the frame.", bindings: ["html", "svelte", "astro"] },
		{ name: "actions", description: "Buttons for the frame's footer: beside the tab in a `titled` frame, under the content otherwise, right-aligned. A taller row makes the footer taller.", bindings: ["html", "svelte", "astro"] },
	],
	consumedTokens: [
		"--fg-0",
		"--fg-1",
		"--font-sans",
		"--font-display",
		"--text-xs",
		"--weight-semibold",
		"--leading-tight",
		"--accent",
		"--accent-fg",
		"--space-2",
		"--space-3",
		"--space-6",
	],
	composition: [
		"Reach for `Panel` or `Card` first; give them a theme frame to dress them in a kind. Use `Frame` on its own for a surface that is only chrome: a HUD readout, a target box, a game window.",
		"Keep a theme's frames in its theme file and let the components wear them by name, so a Godot port of the same theme draws the same frames.",
		"Build a new shape as a kind, not as page CSS: a kind gets measurement, the fallback, the token paints, and every surface that can wear a frame.",
	],
	a11y: [
		"A frame with a `heading` or `label` is a `role=\"group\"` named by it; one with neither adds no role.",
		"The art is `aria-hidden` and never takes pointer events, so it can't intercept a click meant for the content.",
		"The heading is real text, uppercased by CSS, so it is read as written.",
		"The host's `aria-label` / `aria-labelledby` names the group, ahead of `label`.",
	],
	examples: [
		{
			id: "titled",
			title: "A titled frame with actions",
			description: "The heading sits in a tab nested in the frame's notch, and the actions sit in the footer beside it.",
			source: { html: htmlExample, svelte: svelteExample, astro: astroExample },
		},
		{
			id: "kinds",
			title: "The other built-in kinds",
			description: "A plate cutting two corners, corner brackets, and sliced art.",
			source: { html: kindsHtmlExample, svelte: kindsSvelteExample, astro: kindsAstroExample },
		},
		{
			id: "custom-kind",
			title: "A kind of your own",
			description: "`registerFrameKind` adds a kind from the same primitives the built-ins use; every frame can then name it.",
			source: { html: customHtmlExample, svelte: customSvelteExample, astro: customAstroExample },
		},
	],
};
