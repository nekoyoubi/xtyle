import type { ComponentManifest, PropDef } from "./types.js";
import { BUILT_IN_FRAME_KINDS } from "../frames/builtins.js";
import type { FrameParam } from "../frames/types.js";

function paramType(param: FrameParam): string {
	if (param.type === "enum") return (param.options ?? []).map((option) => JSON.stringify(option)).join(" | ");
	if (param.type === "length") return "number | string";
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

const htmlExample = `<xtyle-frame heading="Notifications" heading-style="legend">
	<p>Email me when someone replies to a thread I started.</p>
	<xtyle-button slot="actions" size="sm">Save</xtyle-button>
</xtyle-frame>

<xtyle-frame heading="Draft" heading-style="tab" corners="round round round square">
	<p>Last edited two minutes ago.</p>
</xtyle-frame>`;

const svelteExample = `<script lang="ts">
	import { Frame, Button } from "@xtyle/svelte";
</script>

<Frame heading="Notifications" params={{ headingStyle: "legend" }}>
	<p>Email me when someone replies to a thread I started.</p>
	{#snippet actions()}
		<Button size="sm">Save</Button>
	{/snippet}
</Frame>

<Frame heading="Draft" params={{ headingStyle: "tab", corners: "round round round square" }}>
	<p>Last edited two minutes ago.</p>
</Frame>`;

const astroExample = `---
import Frame from "@xtyle/astro/Frame.astro";
import Button from "@xtyle/astro/Button.astro";
---

<Frame heading="Notifications" params={{ headingStyle: "legend" }}>
	<p>Email me when someone replies to a thread I started.</p>
	<Button slot="actions" size="sm">Save</Button>
</Frame>

<Frame heading="Draft" params={{ headingStyle: "tab", corners: "round round round square" }}>
	<p>Last edited two minutes ago.</p>
</Frame>`;

const shapesHtmlExample = `<xtyle-frame corners="scoop" size="12" line-style="dashed" line="accent">20% off your next order</xtyle-frame>
<xtyle-frame corners="square cut square square" size="20" fill="bg-1">A note with a folded corner.</xtyle-frame>
<xtyle-frame edge="corners" corners="square" fill-alpha="0" line="accent" line-width="2">Drop a file here</xtyle-frame>
<xtyle-frame line-style="double" pattern="diagonal" pattern-alpha="0.15">Read-only</xtyle-frame>`;

const shapesSvelteExample = `<script lang="ts">
	import { Frame } from "@xtyle/svelte";
</script>

<Frame params={{ corners: "scoop", size: 12, lineStyle: "dashed", line: "accent" }}>20% off your next order</Frame>
<Frame params={{ corners: "square cut square square", size: 20, fill: "bg-1" }}>A note with a folded corner.</Frame>
<Frame params={{ edge: "corners", corners: "square", fillAlpha: 0, line: "accent", lineWidth: 2 }}>Drop a file here</Frame>
<Frame params={{ lineStyle: "double", pattern: "diagonal", patternAlpha: 0.15 }}>Read-only</Frame>`;

const shapesAstroExample = `---
import Frame from "@xtyle/astro/Frame.astro";
---

<Frame params={{ corners: "scoop", size: 12, lineStyle: "dashed", line: "accent" }}>20% off your next order</Frame>
<Frame params={{ corners: "square cut square square", size: 20, fill: "bg-1" }}>A note with a folded corner.</Frame>
<Frame params={{ edge: "corners", corners: "square", fillAlpha: 0, line: "accent", lineWidth: 2 }}>Drop a file here</Frame>
<Frame params={{ lineStyle: "double", pattern: "diagonal", patternAlpha: 0.15 }}>Read-only</Frame>`;

const customHtmlExample = `<script type="module">
	import { registerFrameKind, boxVertices, cornerOutline, polygonPath, fillLayer, lineLayer } from "@xtyle/core/frames";

	registerFrameKind({
		name: "ticket",
		params: [
			{ name: "line", type: "color", default: "line" },
			{ name: "fill", type: "color", default: "bg-1" },
			{ name: "stub", type: "length", default: 56, min: 0 },
		],
		draw(box, p) {
			const outline = cornerOutline(boxVertices({ x: 0.5, y: 0.5, width: box.width - 1, height: box.height - 1 }, ["round", "scoop", "scoop", "round"], 8));
			const tear = { ...lineLayer(\`M\${box.width - p.stub} 6 V\${box.height - 6}\`, p.line, 1), dash: [3, 3] };
			return {
				layers: [fillLayer(polygonPath(outline), p.fill), lineLayer(polygonPath(outline), p.line, 1), tear],
				padding: [12, p.stub + 12, 12, 16],
				bleed: 0,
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
	keywords: ["panel", "fieldset", "legend", "tab", "corner", "outline", "border", "coupon", "callout", "nine-patch", "game", "window"],
	seeAlso: ["panel", "card", "nine-patch", "dialog"],
	summary: "A frame drawn for its box: chosen corners, a full or corners-only line, a heading in the line or a tab, or sliced art.",
	description:
		"Frame draws chrome a border can't: a shape that depends on the box it's in. A **frame kind** measures the element, its heading, and its actions, and draws to fit, so corners keep their size at any width and a heading set in the line breaks it exactly as wide as the heading.\n\nTwo kinds ship. `shape` is the general-purpose frame: each corner `square`, `round`, `cut`, `notch`, or `scoop`; a line drawn all the way round, only at the corners, or not at all, `solid`, `dashed`, `dotted`, or `double`; a fill that can be hatched; and a heading that leads the content, sits in the line like a fieldset's legend, or rides in a tab raised from the top or bottom edge. Its lengths and colors default to the theme's own tokens (`radius-lg`, `border-thin`, `space-4`, `line`, `bg-0`), so an unconfigured frame looks like the theme's panel. `slice` draws nine-patch art.\n\nEach kind declares its parameters, and each is an attribute in kebab-case (`line-width`, `heading-style`) or a key of `params`. A color takes a token (`accent`, `line-strong`) or any CSS color, drawn as `var(--token)` so it follows the theme live. A length takes pixels, a rem, or a token (`radius-md`, `space-2`), resolved against the theme the frame sits in.\n\nKinds are a registry, last-wins on the name. `registerFrameKind` adds a look of your own over the primitives `shape` is made of (`boxVertices`, `cornerOutline`, `cornerMarks`, `breakOutline`, `hatchPath`, from `@xtyle/core/frames`), and a mod adds one through the `xtyle.frame-kinds` slot with `loadFrameKinds`, its drawing run in the sandbox. Corner styles are a registry too: `registerFrameCorner` adds one as a profile of points, and every `shape` frame can name it in `corners`, drawn and clipped alike; a mod adds them as data through `xtyle.frame-corners`.\n\nBefore it is measured, on a server render or with no script, a kind's CSS fallback holds its shape: corner radii and a clip path for `shape`, gradient arms for a corners-only line.",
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
			description: "The drawing's paths as one SVG, inside the box.",
			selector: ".xtyle-frame__art",
			tokens: ["--line", "--bg-0", "--radius-lg", "--border-thin"],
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
			description: "The heading. Set in the line or in a tab when the kind places it there; otherwise it leads the content.",
			selector: ".xtyle-frame__title",
			tokens: ["--text-sm", "--weight-semibold", "--leading-tight", "--fg-1", "--space-2", "--space-4"],
		},
		{
			name: "content",
			description: "The content area, padded clear of the frame by the drawing.",
			selector: ".xtyle-frame__content",
		},
		{
			name: "actions",
			description: "The actions row, under the content and inside the frame's padding.",
			selector: ".xtyle-frame__actions",
			tokens: ["--space-2", "--space-3"],
		},
	],
	props: [
		{
			name: "kind",
			type: "string",
			default: "shape",
			description: "The frame kind that draws it: `shape`, `slice`, or any kind registered with `registerFrameKind` or a mod.",
			bindings: ["html", "svelte", "astro"],
			options: ["shape", "slice"],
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
			description: "The heading. A `shape` frame with a `legend` or `tab` heading style sets it in its line or tab, sized to it; otherwise it leads the content. Names the frame as a group.",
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
				"The kind's parameters by name, in camelCase. Every parameter is also an attribute in kebab-case, which wins over `params`. `shape`: `corners`, `size`, `edge`, `length`, `line`, `lineWidth`, `lineStyle`, `fill`, `fillAlpha`, `pattern`, `patternSpacing`, `patternColor`, `patternAlpha`, `headingStyle`, `headingEdge`, `headingAlign`, `headingPadding`, `headingColor`, `padding`, `gap`. `slice`: `src`, `slice`, `width`, `outset`, `inset`, `repeat`, `fill`, `tint`.",
			bindings: ["html", "svelte", "astro"],
		},
		...paramProps(),
	],
	variants: [],
	sizes: [],
	states: [
		{
			name: "unmeasured",
			description: "Before the frame has a size: the kind's CSS fallback holds the shape, and a heading bound for the line or a tab sits at the top-left.",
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
		{ name: "actions", description: "Buttons under the content, right-aligned, inside the frame's padding. A taller row takes more room.", bindings: ["html", "svelte", "astro"] },
	],
	consumedTokens: ["--fg-0", "--fg-1", "--font-sans", "--text-sm", "--weight-semibold", "--leading-tight", "--space-2", "--space-3", "--space-4"],
	composition: [
		"Reach for `Panel` or `Card` first; give them a theme frame to dress them in a kind. Use `Frame` on its own for a surface that is only chrome: a settings group, a coupon, a drop zone outline, a game window.",
		"Keep a theme's frames in its theme file and let the components wear them by name, so a Godot port of the same theme draws the same frames.",
		"A look of your own belongs in a kind, not page CSS: a kind gets measurement, the fallback, the token paints, and every surface that can wear a frame. Ship a project-specific look as a mod, so it stays that project's.",
		"Want a glow or a lift? Put the effect layer on the frame (`data-fx=\"glow@hover\"`); its `drop-shadow` follows the drawn shape, and each algorithm decides how strong it is.",
	],
	a11y: [
		"A frame with a `heading` or `label` is a `role=\"group\"` named by it; one with neither adds no role.",
		"The art is `aria-hidden` and never takes pointer events, so it can't intercept a click meant for the content.",
		"The heading is real text wherever it is drawn, so it is read as written.",
		"The host's `aria-label` / `aria-labelledby` names the group, ahead of `label`.",
	],
	examples: [
		{
			id: "headings",
			title: "Headings in the line and in a tab",
			description: "A `legend` heading breaks the line around itself; a `tab` heading rides in a tab raised from the edge.",
			source: { html: htmlExample, svelte: svelteExample, astro: astroExample },
		},
		{
			id: "shapes",
			title: "Corners, lines, and fills",
			description: "Scooped corners with a dashed line, one cut corner, a corners-only line, and a double line over a hatched fill.",
			source: { html: shapesHtmlExample, svelte: shapesSvelteExample, astro: shapesAstroExample },
		},
		{
			id: "custom-kind",
			title: "A kind of your own",
			description: "`registerFrameKind` adds a kind from the same primitives `shape` uses; every frame can then name it.",
			source: { html: customHtmlExample, svelte: customSvelteExample, astro: customAstroExample },
		},
	],
};
