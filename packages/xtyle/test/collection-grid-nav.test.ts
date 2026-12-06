import { describe, expect, it } from "vitest";
import { gridNav, type GridItem } from "../src/elements/collection/grid-nav.js";

const row = (keys: string, offset = 0): GridItem[] => Array.from(keys).map((key, i) => ({ key, col: offset + i + 0.5 }));

const grid: GridItem[][] = [row("abcd"), row("ef", 1), row("ghij")];

describe("collection/grid-nav gridNav", () => {
	it("steps within a row on Left/Right, stopping at the edge by default", () => {
		expect(gridNav(grid, "a", "ArrowRight")).toEqual({ focus: "b", handled: true });
		expect(gridNav(grid, "b", "ArrowLeft")).toEqual({ focus: "a", handled: true });
		expect(gridNav(grid, "d", "ArrowRight")).toEqual({ handled: true });
		expect(gridNav(grid, "a", "ArrowLeft")).toEqual({ handled: true });
	});

	it("wraps round the same row when asked", () => {
		expect(gridNav(grid, "d", "ArrowRight", { wrap: true })).toEqual({ focus: "a", handled: true });
		expect(gridNav(grid, "a", "ArrowLeft", { wrap: true })).toEqual({ focus: "d", handled: true });
	});

	it("lands on the nearest column in a ragged row, both ways", () => {
		expect(gridNav(grid, "b", "ArrowDown")).toEqual({ focus: "e", handled: true });
		expect(gridNav(grid, "c", "ArrowDown")).toEqual({ focus: "f", handled: true });
		expect(gridNav(grid, "f", "ArrowDown")).toEqual({ focus: "i", handled: true });
		expect(gridNav(grid, "e", "ArrowUp")).toEqual({ focus: "b", handled: true });
	});

	it("stops at the top and bottom by default, and wraps the column when asked", () => {
		expect(gridNav(grid, "h", "ArrowDown")).toEqual({ handled: true });
		expect(gridNav(grid, "b", "ArrowUp")).toEqual({ handled: true });
		expect(gridNav(grid, "h", "ArrowDown", { wrap: true })).toEqual({ focus: "b", handled: true });
		expect(gridNav(grid, "b", "ArrowUp", { wrap: true })).toEqual({ focus: "h", handled: true });
	});

	it("passes over a row with nothing focusable, and skips a skipped item", () => {
		const gapped: GridItem[][] = [row("ab"), [{ key: "x", col: 0.5, skip: true }, { key: "y", col: 1.5, skip: true }], row("cd")];
		expect(gridNav(gapped, "a", "ArrowDown")).toEqual({ focus: "c", handled: true });
		const holed: GridItem[][] = [[{ key: "p" }, { key: "q", skip: true }, { key: "r" }]];
		expect(gridNav(holed, "p", "ArrowRight")).toEqual({ focus: "r", handled: true });
	});

	it("reaches the ends of the current row on Home/End when asked", () => {
		expect(gridNav(grid, "h", "Home", { homeEnd: true })).toEqual({ focus: "g", handled: true });
		expect(gridNav(grid, "h", "End", { homeEnd: true })).toEqual({ focus: "j", handled: true });
		expect(gridNav(grid, "h", "Home")).toEqual({});
	});

	it("falls back to an item's index when it names no column", () => {
		const plain: GridItem[][] = [[{ key: "a" }, { key: "b" }, { key: "c" }], [{ key: "d" }, { key: "e" }, { key: "f" }]];
		expect(gridNav(plain, "c", "ArrowDown")).toEqual({ focus: "f", handled: true });
	});

	it("enters the grid at its first item from no cursor, reports activation, and leaves other keys alone", () => {
		expect(gridNav(grid, null, "ArrowDown")).toEqual({ focus: "a", handled: true });
		expect(gridNav(grid, "a", "Enter")).toEqual({ activate: true, handled: true });
		expect(gridNav(grid, "a", " ")).toEqual({ activate: true, handled: true });
		expect(gridNav(grid, "a", "x")).toEqual({});
	});
});
