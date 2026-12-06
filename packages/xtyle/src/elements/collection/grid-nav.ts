import { firstKey, lastKey, stepKey, type NavItem } from "./roving.js";
import type { NavIntent } from "./nav-reducer.js";

export interface GridItem extends NavItem {
	/** The center of the item's column. Defaults to its index in the row plus a half. */
	col?: number;
}

export interface GridNavOptions {
	/** Stepping past an edge comes round to the other edge of the same row or column, rather than stopping. */
	wrap?: boolean;
	/** Handle Home/End, to the first and last item of the current row. */
	homeEnd?: boolean;
}

function columnOf(row: GridItem[], index: number): number {
	return row[index]?.col ?? index + 0.5;
}

function locate(rows: GridItem[][], key: string | null): { row: number; index: number } | null {
	if (key === null) return null;
	for (let row = 0; row < rows.length; row++) {
		const index = rows[row]!.findIndex((item) => item.key === key);
		if (index !== -1) return { row, index };
	}
	return null;
}

function nearestInRow(row: GridItem[], column: number): string | null {
	let best: string | null = null;
	let distance = Infinity;
	row.forEach((item, index) => {
		if (item.skip) return;
		const gap = Math.abs(columnOf(row, index) - column);
		if (gap < distance) {
			distance = gap;
			best = item.key;
		}
	});
	return best;
}

function verticalStep(rows: GridItem[][], from: { row: number; index: number }, dir: 1 | -1, wrap: boolean): string | null {
	const column = columnOf(rows[from.row]!, from.index);
	const n = rows.length;
	for (let s = 1; s < n; s++) {
		let row = from.row + dir * s;
		if (wrap) row = ((row % n) + n) % n;
		else if (row < 0 || row >= n) return null;
		const target = nearestInRow(rows[row]!, column);
		if (target !== null) return target;
	}
	return null;
}

function firstInGrid(rows: GridItem[][]): string | null {
	for (const row of rows) {
		const key = firstKey(row);
		if (key !== null) return key;
	}
	return null;
}

/**
 * The two-axis keyboard reducer for a collection laid out in rows: Left/Right step within a row with the
 * shared linear stepping, Up/Down move to the neighboring row and land on the item nearest the current
 * one's column, and Home/End reach the ends of the row. Rows may be ragged; each item carries the center
 * of its column in any unit the caller likes, so a short row centered under a long one, or a wide key
 * spanning two columns, is reached from the item visually above or below it. A row with nothing
 * focusable is passed over. Pure and DOM-free, like `linearNav`: it returns the move and never touches focus.
 */
export function gridNav(rows: GridItem[][], currentKey: string | null, key: string, opts: GridNavOptions = {}): NavIntent {
	const wrap = opts.wrap ?? false;
	const at = locate(rows, currentKey);
	const moved = (target: string | null): NavIntent => (target !== null ? { focus: target, handled: true } : { handled: true });

	if (key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown") {
		if (!at) return moved(firstInGrid(rows));
		const row = rows[at.row]!;
		if (key === "ArrowRight") return moved(stepKey(row, row[at.index]!.key, 1, wrap));
		if (key === "ArrowLeft") return moved(stepKey(row, row[at.index]!.key, -1, wrap));
		return moved(verticalStep(rows, at, key === "ArrowDown" ? 1 : -1, wrap));
	}
	if (opts.homeEnd && (key === "Home" || key === "End")) {
		const row = at ? rows[at.row]! : (rows.find((each) => firstKey(each) !== null) ?? []);
		return moved(key === "Home" ? firstKey(row) : lastKey(row));
	}
	if (key === "Enter" || key === " " || key === "Spacebar") {
		return { activate: true, handled: true };
	}
	return {};
}
