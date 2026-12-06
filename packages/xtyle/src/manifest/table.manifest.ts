import type { ComponentManifest } from "./types.js";
import { FULL_TONES } from "../vocab.js";

const toneTokens = FULL_TONES.flatMap((t) => [`--${t}-bg`, `--${t}-text`]);

const tonedHtmlExample = `<xtyle-table hover aria-label="Deploys">
	<table>
		<thead>
			<tr><th scope="col">Service</th><th scope="col">Region</th><th scope="col">Status</th></tr>
		</thead>
		<tbody>
			<tr><td>api</td><td>us-east</td><td data-tone="success">Healthy</td></tr>
			<tr data-tone="danger"><td>billing</td><td>eu-west</td><td>Failing</td></tr>
			<tr><td>search</td><td>ap-south</td><td data-tone="warn">Degraded</td></tr>
		</tbody>
	</table>
</xtyle-table>`;

const tonedSvelteExample = `<script lang="ts">
	import { Table } from "@xtyle/svelte";

	const deploys = [
		{ service: "api", region: "us-east", status: "Healthy", tone: "success" },
		{ service: "billing", region: "eu-west", status: "Failing", tone: "danger" },
		{ service: "search", region: "ap-south", status: "Degraded", tone: "warn" },
	];
</script>

<Table hover ariaLabel="Deploys">
	<table>
		<thead>
			<tr><th scope="col">Service</th><th scope="col">Region</th><th scope="col">Status</th></tr>
		</thead>
		<tbody>
			{#each deploys as d (d.service)}
				<tr data-tone={d.tone === "danger" ? "danger" : undefined}>
					<td>{d.service}</td>
					<td>{d.region}</td>
					<td data-tone={d.tone}>{d.status}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</Table>`;

const tonedAstroExample = `---
import { Table } from "@xtyle/astro";
---

<Table hover aria-label="Deploys">
	<table>
		<thead>
			<tr><th scope="col">Service</th><th scope="col">Region</th><th scope="col">Status</th></tr>
		</thead>
		<tbody>
			<tr><td>api</td><td>us-east</td><td data-tone="success">Healthy</td></tr>
			<tr data-tone="danger"><td>billing</td><td>eu-west</td><td>Failing</td></tr>
			<tr><td>search</td><td>ap-south</td><td data-tone="warn">Degraded</td></tr>
		</tbody>
	</table>
</Table>`;

const htmlExample = `<xtyle-table variant="striped" hover sticky aria-label="Recent orders">
	<table>
		<caption class="xtyle-table__caption">Recent orders</caption>
		<thead class="xtyle-table__head">
			<tr class="xtyle-table__row">
				<th class="xtyle-table__header-cell xtyle-table__header-cell--sortable" scope="col" aria-sort="ascending">
					<span class="xtyle-table__header-content">Order
						<xtyle-icon class="xtyle-table__sort" name="chevron-down" aria-hidden="true"></xtyle-icon>
					</span>
				</th>
				<th class="xtyle-table__header-cell" scope="col">Customer</th>
				<th class="xtyle-table__header-cell" scope="col">Total</th>
			</tr>
		</thead>
		<tbody class="xtyle-table__body">
			<tr class="xtyle-table__row">
				<td class="xtyle-table__cell">#1024</td>
				<td class="xtyle-table__cell">Ada Lovelace</td>
				<td class="xtyle-table__cell">$42.00</td>
			</tr>
			<tr class="xtyle-table__row">
				<td class="xtyle-table__cell">#1025</td>
				<td class="xtyle-table__cell">Alan Turing</td>
				<td class="xtyle-table__cell">$17.50</td>
			</tr>
		</tbody>
	</table>
</xtyle-table>`;

const svelteExample = `<script lang="ts">
	import { Table } from "@xtyle/svelte";

	let sort: "ascending" | "descending" = $state("ascending");
</script>

<Table variant="striped" hover sticky ariaLabel="Recent orders">
	<table>
		<caption class="xtyle-table__caption">Recent orders</caption>
		<thead class="xtyle-table__head">
			<tr class="xtyle-table__row">
				<th
					class="xtyle-table__header-cell xtyle-table__header-cell--sortable"
					scope="col"
					aria-sort={sort}
					tabindex="0"
					onclick={() => (sort = sort === "ascending" ? "descending" : "ascending")}
				>
					<span class="xtyle-table__header-content">Order
						<xtyle-icon class="xtyle-table__sort" name="chevron-down" aria-hidden="true"></xtyle-icon>
					</span>
				</th>
				<th class="xtyle-table__header-cell" scope="col">Customer</th>
				<th class="xtyle-table__header-cell" scope="col">Total</th>
			</tr>
		</thead>
		<tbody class="xtyle-table__body">
			<tr class="xtyle-table__row">
				<td class="xtyle-table__cell">#1024</td>
				<td class="xtyle-table__cell">Ada Lovelace</td>
				<td class="xtyle-table__cell">$42.00</td>
			</tr>
		</tbody>
	</table>
</Table>`;

const astroExample = `---
import { Table } from "@xtyle/astro";
---

<Table variant="bordered" size="compact" aria-label="Pricing">
	<table>
		<thead class="xtyle-table__head">
			<tr class="xtyle-table__row">
				<th class="xtyle-table__header-cell" scope="col">Plan</th>
				<th class="xtyle-table__header-cell" scope="col">Price</th>
			</tr>
		</thead>
		<tbody class="xtyle-table__body">
			<tr class="xtyle-table__row">
				<th class="xtyle-table__header-cell" scope="row">Starter</th>
				<td class="xtyle-table__cell">$0</td>
			</tr>
			<tr class="xtyle-table__row">
				<th class="xtyle-table__header-cell" scope="row">Pro</th>
				<td class="xtyle-table__cell">$12</td>
			</tr>
		</tbody>
	</table>
</Table>`;

const tablePartsExample = `<script lang="ts">
	import { Table } from "@xtyle/svelte";
	import { tableParts } from "@xtyle/core";

	let rows = $state([
		{ id: "#1024", customer: "Ada Lovelace", total: "$42.00" },
		{ id: "#1025", customer: "Alan Turing", total: "$17.50" },
	]);
</script>

<Table variant="striped" hover ariaLabel="Recent orders">
	<table>
		<thead class={tableParts.head}>
			<tr class={tableParts.row}>
				<th class={tableParts.headerCell} scope="col">Order</th>
				<th class={tableParts.headerCell} scope="col">Customer</th>
				<th class={tableParts.headerCell} scope="col">Total</th>
			</tr>
		</thead>
		<tbody class={tableParts.body}>
			{#each rows as row (row.id)}
				<tr class={tableParts.row}>
					<td class={tableParts.cell}>{row.id}</td>
					<td class={tableParts.cell}>{row.customer}</td>
					<td class={tableParts.cell}>{row.total}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</Table>`;

export const tableManifest: ComponentManifest = {
	id: "table",
	name: "Table",
	category: "content",
	since: "0.1.0",
	keywords: ["data table", "rows", "columns", "spreadsheet", "sortable", "grid"],
	seeAlso: ["pagination", "tree", "icon"],
	summary: "A styled data table around native `<table>`: zebra, bordered, hover, sticky header, and a sortable-header affordance.",
	description:
		"Table dresses a native `<table>` in xtyle styling without taking over its markup. The binding is a thin wrapper that relays consumer-authored rows: you write the real `<thead>`/`<tbody>`/`<tr>`/`<th>`/`<td>` and tag them with the `xtyle-table__*` part classes, and the wrapper supplies the scroll container, variant, size, hover, and sticky behavior. Rows you render after mount get decorated automatically by a subtree observer, so a keyed `{#each}` or a live feed needs no classing at all. A framework that would rather class rows at author time (skipping the observer entirely) can, and to keep that path from hard-coding magic strings, `@xtyle/core` exports the part-class names as the typed `tableParts` map (`tableParts.head`, `.row`, `.cell`, `.headerCell`, `.body`, …); the same constants the decorator itself writes, so a part rename can't drift silently. Variants `default`/`striped`/`bordered` set the row and cell chrome; `compact`/`normal` sizes set the cell padding. The sortable-header affordance renders a sort caret — an `<xtyle-icon>`, so the glyph comes from the Icon component's fragment and re-skins with the rest of the icon set — and exposes an `aria-sort` hook on the header cell; the engine is presentation-only, so the consumer wires the actual sort and toggles `aria-sort` (`ascending`/`descending`/`none`), and the caret rotates to match. `scope` belongs on every header cell so screen readers associate it with its row or column.",
	bindings: ["html", "svelte", "astro"],
	render: "light",
	anatomy: [
		{
			name: "wrap",
			description: "The horizontal-scroll container that clips the table to its width and rounds the corners.",
			selector: ".xtyle-table-wrap",
			tokens: ["--radius-lg"],
		},
		{
			name: "table",
			description: "The `<table>` itself: collapsed borders, surface background, base typography.",
			selector: ".xtyle-table",
			tokens: ["--font-sans", "--text-body", "--leading-normal", "--fg-0", "--bg-1"],
		},
		{
			name: "caption",
			description: "An optional `<caption>` rendered above the table as a muted label.",
			selector: ".xtyle-table__caption",
			tokens: ["--space-2", "--space-4", "--text-sm", "--fg-2"],
		},
		{
			name: "head",
			description: "The `<thead>` group; its last header row carries the heavier under-rule.",
			selector: ".xtyle-table__head",
			tokens: ["--border-normal", "--line-2"],
		},
		{
			name: "body",
			description: "The `<tbody>` group that zebra striping and hover target.",
			selector: ".xtyle-table__body",
		},
		{
			name: "row",
			description: "A `<tr>`: the unit zebra striping and row hover apply to.",
			selector: ".xtyle-table__row",
		},
		{
			name: "header-cell",
			description: "A `<th>`: semibold ink on a tint, with `scope` and an optional sortable affordance.",
			selector: ".xtyle-table__header-cell",
			tokens: ["--space-3", "--space-4", "--weight-semibold", "--fg-1", "--bg-2", "--line"],
		},
		{
			name: "cell",
			description: "A `<td>`: the standard data cell with a row-separating bottom rule.",
			selector: ".xtyle-table__cell",
			tokens: ["--space-3", "--space-4", "--line"],
		},
		{
			name: "header-content",
			description: "The inline row inside a sortable `<th>` that keeps the label and the sort caret on one line.",
			selector: ".xtyle-table__header-content",
			tokens: ["--space-2"],
		},
		{
			name: "sort",
			description:
				"The decorative sort caret inside a sortable header; rotates and colors per `aria-sort`. It is an `<xtyle-icon name=\"chevron-down\">`, so the glyph itself renders through the Icon component's fragment and a mod that reskins `component.icon` reskins the caret too.",
			selector: ".xtyle-table__sort",
			tokens: ["--fg-3", "--accent-text", "--duration-fast", "--ease-standard"],
		},
		{
			name: "footer-cell",
			description: "A `<td>`/`<th>` in `<tfoot>`: a summary cell on a tint above a heavy top rule.",
			selector: ".xtyle-table__footer-cell",
			tokens: ["--space-3", "--space-4", "--weight-medium", "--fg-1", "--bg-2", "--border-normal", "--line-2"],
		},
	],
	props: [
		{
			name: "variant",
			type: "TableVariant",
			default: "default",
			description: "Row and cell chrome. `striped` zebra-stripes body rows; `bordered` outlines every cell.",
			bindings: ["html", "svelte", "astro"],
			options: ["default", "striped", "bordered"],
		},
		{
			name: "size",
			type: "TableSize",
			default: "normal",
			description: "Cell density. `compact` tightens the cell padding.",
			bindings: ["html", "svelte", "astro"],
			options: ["normal", "compact"],
		},
		{
			name: "hover",
			type: "boolean",
			default: "false",
			description: "Highlights the body row under the pointer with the hover state tint.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "sticky",
			type: "boolean",
			default: "false",
			description: "Pins the header cells to the top of the scroll container while the body scrolls.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "maxHeight",
			type: "string",
			description:
				"Caps the wrapper's height so it scrolls internally, as any CSS length. `sticky` needs this: a header can only stick inside a scrollport, and without a cap the page scrolls instead of the table.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "columns",
			type: "(string | { label: string; key?: string; sortable?: boolean; align?: \"start\" | \"center\" | \"end\"; sort?: \"ascending\" | \"descending\" })[]",
			description:
				"Builds the table from data instead of an authored `<table>`, for a tree of typed nodes with no bare HTML. Each column is a header label, or that with a `key` (naming it for row objects and the `sort` event), `sortable`, an `align`, and its current `sort`. A JSON attribute or the property. Authored `<table>` children win when both are present.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "rows",
			type: "(Array<string | number> | { cells: Array<string | number>; tone?: string; value?: string } | Record<string, string | number>)[]",
			description:
				"The rows of a table built from data: cells in column order, that with a row `tone` (`data-tone`) and `value` (`data-value`, the selection key), or an object keyed by each column's `key`. Every value is escaped.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "caption",
			type: "string",
			description: "The caption of a table built from data, which also names it.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "selection",
			type: '"none" | "single" | "multi" | "range"',
			default: "none",
			description:
				"Row selection, consumed from the shared collection core. Beyond `none` the body rows become a selectable, arrow-navigable grid keyed by each row's `data-value` (or index): click or Enter selects, Space toggles, Ctrl/Cmd-click toggles, Shift-click (or Shift+Arrow in range mode) extends a span. A row with `data-selected` starts selected, and an `<input type=\"checkbox\" data-row-select>` inside a row mirrors its state.",
			bindings: ["html", "svelte", "astro"],
			options: ["none", "single", "multi", "range"],
		},
		{
			name: "ariaLabel",
			type: "string",
			description: "Accessible name for the table. Required when there is no `<caption>`; the binding warns when both are missing.",
			bindings: ["html", "svelte", "astro"],
		},
		{
			name: "tone",
			type: "FullTone",
			description:
				"Paints a row or a single cell in a tone: its cells take the tone's soft background and on-surface ink. Set `data-tone` on a `<tr>` for the whole row or on a `<td>`/`<th>` for one cell; a cell's tone wins over its row's, and a selected row's accent fill wins over both. Any tone in the roster works (the semantic roles, the accent variants, the named hues).",
			bindings: ["html", "svelte", "astro"],
			attr: "data-tone",
			attrOn: "<tr>, <td> and <th> children",
			options: [...FULL_TONES],
		},
		{
			name: "static",
			type: "boolean",
			default: "false",
			description:
				"Astro only: emit the decorated table but never load the runtime to hydrate it. The part classes the element writes onto the authored `<table>` at upgrade are applied at build time, so a static table is fully styled; sorting, the scroll affordance, and row `selection` are what hydration adds. The Svelte and raw-element paths always upgrade, so they carry no equivalent.",
			bindings: ["astro"],
		},
	],
	events: [
		{ name: "change", detail: "{ value, values, index }", description: "The selection changed: `value` is the row just acted on, `values` the full set of selected keys, `index` the row's position in the body.", bindings: ["html", "svelte", "astro"] },
		{ name: "sort", detail: "{ column, key?, ascending }", description: "A sortable header was pressed, by pointer or Enter/Space: `column` is its index, `key` its `data-key` when it has one, and `ascending` the direction asked for (true unless the header already reads `aria-sort=\"ascending\"`). Sorting the rows and moving `aria-sort` stay yours.", bindings: ["html", "svelte", "astro"] },
	],
	variants: [
		{
			name: "default",
			description: "Plain rows separated by a bottom rule; no class needed.",
			className: "xtyle-table",
		},
		{
			name: "striped",
			description: "Alternating body-row backgrounds for scannability.",
			className: "xtyle-table--striped",
			tokens: ["--bg-1", "--bg-2"],
		},
		{
			name: "bordered",
			description: "A full grid; every cell gets a border.",
			className: "xtyle-table--bordered",
			tokens: ["--line", "--border-thin", "--line-2", "--border-normal"],
		},
	],
	sizes: [
		{ name: "normal", description: "Default density.", className: "xtyle-table", isDefault: true },
		{ name: "compact", description: "Tighter cell padding.", className: "xtyle-table--compact" },
	],
	states: [
		{
			name: "hover",
			description: "Pointer over a body row (with `hover`); each of its cells lays the hover tint over whatever it already paints, so a toned row, a stripe, or a cell a consumer made opaque for a sticky column all keep both.",
			selector: ".xtyle-table--hover .xtyle-table__body .xtyle-table__row:hover > *",
			tokens: ["--state-hover"],
		},
		{
			name: "sortable",
			description: "A sortable header cell: pointer cursor and a hover tint behind the label.",
			selector: ".xtyle-table__header-cell--sortable",
			tokens: ["--state-hover", "--duration-fast", "--ease-standard"],
		},
		{
			name: "sorted",
			description: "A header cell with `aria-sort` set; the glyph colors and points up (asc) or down (desc).",
			selector: '.xtyle-table__header-cell[aria-sort="ascending"]',
			tokens: ["--accent-text"],
		},
		{
			name: "focus-visible",
			description: "Keyboard focus on a sortable header: an inset token ring, plus a transparent outline that becomes real in forced-colors mode.",
			selector: ".xtyle-table__header-cell--sortable:focus-visible",
			tokens: ["--border-normal", "--border-thick", "--ring"],
		},
		{
			name: "scroll-focus",
			description: "Keyboard focus on the scrollable wrap, which turns tabbable only when the table overflows: an outline sitting outside the border box, so the scrolled table can't cover it.",
			selector: ".xtyle-table-wrap:focus-visible",
			tokens: ["--border-thick", "--ring"],
		},
		{
			name: "selected",
			description: "A selected body row (with `selection`): an accent fill, plus a redundant check in the first cell under `--selection-cue: marker`.",
			selector: '.xtyle-table__body .xtyle-table__row[aria-selected="true"]',
			tokens: ["--accent-bg", "--fg-0", "--selection-cue"],
		},
		{
			name: "toned",
			description: "A row or cell carrying `data-tone`: the tone's soft background and on-surface ink, with the hover tint laid over it rather than replacing it.",
			selector: '.xtyle-table__row[data-tone], .xtyle-table__cell[data-tone]',
			tokens: toneTokens,
		},
		{
			name: "row-focus",
			description: "The roving keyboard cursor on a selectable row, kept distinct from selection: an inset accent ring.",
			selector: ".xtyle-table__body .xtyle-table__row[tabindex]:focus-visible",
			tokens: ["--accent", "--border-normal"],
		},
	],
	slots: [
		{
			name: "default",
			description: "The consumer-authored `<table>` (with `xtyle-table__*` part classes on its rows and cells).",
			bindings: ["html", "svelte", "astro"],
		},
	],
	consumedTokens: [
		"--cursor-action",
		"--radius-lg",
		"--font-sans",
		"--text-body",
		"--text-sm",
		"--leading-normal",
		"--fg-0",
		"--fg-1",
		"--fg-2",
		"--fg-3",
		"--bg-1",
		"--bg-2",
		"--space-1",
		"--space-2",
		"--space-3",
		"--space-4",
		"--weight-medium",
		"--weight-semibold",
		"--border-thin",
		"--border-normal",
		"--border-thick",
		"--line",
		"--line-2",
		"--accent",
		"--accent-bg",
		"--accent-text",
		"--selection-cue",
		"--ring",
		"--state-hover",
		"--duration-fast",
		"--ease-standard",
		...toneTokens,
	],
	composition: [
		"Pair header cells with the sortable affordance and wire sorting yourself: toggle `aria-sort` between `ascending`/`descending`/`none`; the glyph follows.",
		"Drop a Badge or Avatar into any cell for status pills and row identities.",
		"Wrap the table in a Card for an elevated, contained data surface.",
	],
	a11y: [
		"Under `forced-colors: active` a selected row's cells fill with the system `Highlight` and `HighlightText`, since the mode flattens the accent wash to `Canvas`.",
		"Built on a native `<table>` with `<thead>`/`<tbody>`/`<tfoot>`, `<th scope>`, and an optional `<caption>`. Row/column semantics come for free.",
		"Every header cell SHOULD carry `scope` (`col` or `row`) so assistive tech associates data cells correctly.",
		"A table with no `<caption>` needs an `aria-label`; the binding warns at runtime when both are missing.",
		"A row or cell tone is color only. Say the same thing in the cell's text (\"Failing\", not just a red row), so the meaning survives a screen reader, forced colors, and color blindness.",
		"Sortable headers expose state via `aria-sort` (`ascending`/`descending`/`none`), not via the glyph, which is `aria-hidden`.",
		"With `selection` set, the table becomes a `role=grid`: body rows carry `aria-selected` and a roving `tabindex`, Up/Down/Home/End move the row cursor, and selection is never color-only (a redundant check appears under `--selection-cue: marker`). Selection stays off the column axis, which keeps its native sort/scope semantics.",
		"The sortable header is keyboard-focusable; focus shows a token ring plus a transparent outline the forced-colors base rule promotes to a real system outline.",
		"A table wide or tall enough to scroll becomes a keyboard-scrollable region (a `tabindex` stop only while it overflows), and focus on it shows an outline, so a keyboard user can see they've landed there before arrowing through it (WCAG 2.4.7).",
	],
	examples: [
		{
			id: "variants-and-sorting",
			title: "Variants, sticky header, and a sortable column",
			description: "Striped rows with hover and a sticky, sortable header; the consumer supplies rows and owns the sort.",
			source: { html: htmlExample, svelte: svelteExample, astro: astroExample },
		},
		{
			id: "typed-part-classes",
			title: "Author-time classing with the typed `tableParts`",
			description:
				"When you render rows yourself, class them from the exported `tableParts` map instead of string literals; a part rename is then a compile error, not a silent style regression.",
			source: { svelte: tablePartsExample },
		},
		{
			id: "row-and-cell-tones",
			title: "Row and cell tones",
			description: "`data-tone` on a row paints the whole row; on a cell it paints just that cell. The status text still says what the color means.",
			source: { html: tonedHtmlExample, svelte: tonedSvelteExample, astro: tonedAstroExample },
		},
	],
};
