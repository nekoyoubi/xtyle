import { escapeAttr, escapeHtml } from "./escape.js";

/** The BEM part-class names the light-DOM `<xtyle-table>` decorator applies to a plain `<table>`.
 * Exported as typed constants so a consumer that hand-authors the classes — a framework rendering
 * its own rows at author time, skipping the runtime `MutationObserver` decorate — classes them from
 * one source instead of stringly-typed literals that would drift silently on a part rename. The
 * decorator itself writes these same constants, so the two can never disagree. */
export const tableParts = {
	wrap: "xtyle-table-wrap",
	table: "xtyle-table",
	head: "xtyle-table__head",
	body: "xtyle-table__body",
	row: "xtyle-table__row",
	cell: "xtyle-table__cell",
	headerCell: "xtyle-table__header-cell",
	sortableHeaderCell: "xtyle-table__header-cell--sortable",
	headerContent: "xtyle-table__header-content",
	caption: "xtyle-table__caption",
	footerCell: "xtyle-table__footer-cell",
	sort: "xtyle-table__sort",
} as const;

/** A named table part; the key set of {@link tableParts}. */
export type TablePart = keyof typeof tableParts;

/** A table column built from data: its header label, or that with a `key` naming it for row objects and
 * the `sort` event, `sortable` to make the header a sort control, an `align`, and its current `sort`. */
export type TableColumn =
	| string
	| { label: string; key?: string; sortable?: boolean; align?: "start" | "center" | "end"; sort?: "ascending" | "descending" };

/** A table row built from data: its cells in column order, that with a `tone` and a `value`, or an object
 * keyed by each column's `key`. */
export type TableRow = Array<string | number> | { cells: Array<string | number>; tone?: string; value?: string } | Record<string, string | number>;

const ALIGNS = new Set(["start", "center", "end"]);
const TONE = /^[a-z][a-z0-9-]{0,30}$/;



function rowCells(row: TableRow, columns: TableColumn[]): Array<string | number> {
	if (Array.isArray(row)) return row;
	if ("cells" in row && Array.isArray(row.cells)) return row.cells;
	return columns.map((column) => {
		const key = typeof column === "string" ? column : (column.key ?? column.label);
		return (row as Record<string, string | number>)[key] ?? "";
	});
}

/**
 * The `<table>` markup a table built from data renders: a caption, a header row from `columns`, and a
 * body row per entry of `rows`, every value escaped. Marked `data-generated` so authored children win.
 */
export function tableFromData(columns: TableColumn[], rows: TableRow[], caption?: string | null): string {
	const head = columns.length
		? `<thead><tr>${columns
				.map((column) => {
					if (typeof column === "string") return `<th scope="col">${escapeHtml(column)}</th>`;
					const attrs = [
						column.key ? ` data-key="${escapeAttr(column.key)}"` : "",
						column.sortable || column.sort ? " data-sortable" : "",
						column.sort === "ascending" || column.sort === "descending" ? ` aria-sort="${column.sort}"` : "",
						column.align && ALIGNS.has(column.align) && column.align !== "start" ? ` data-align="${column.align}"` : "",
					].join("");
					return `<th scope="col"${attrs}>${escapeHtml(column.label)}</th>`;
				})
				.join("")}</tr></thead>`
		: "";
	const body = `<tbody>${rows
		.map((row) => {
			const meta = (!Array.isArray(row) && "cells" in row ? row : null) as { tone?: unknown; value?: unknown } | null;
			const tone = typeof meta?.tone === "string" && TONE.test(meta.tone) ? ` data-tone="${meta.tone}"` : "";
			const value = meta && meta.value !== undefined ? ` data-value="${escapeAttr(String(meta.value))}"` : "";
			const cells = rowCells(row, columns)
				.map((cell, index) => {
					const column = columns[index];
					const align = column && typeof column !== "string" && column.align && column.align !== "start" && ALIGNS.has(column.align) ? ` data-align="${column.align}"` : "";
					return `<td${align}>${escapeHtml(String(cell))}</td>`;
				})
				.join("");
			return `<tr${tone}${value}>${cells}</tr>`;
		})
		.join("")}</tbody>`;
	const captionHtml = caption ? `<caption>${escapeHtml(caption)}</caption>` : "";
	return `<table data-generated>${captionHtml}${head}${body}</table>`;
}
