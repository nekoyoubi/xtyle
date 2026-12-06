import { escapeAttr, escapeHtml } from "../escape.js";

interface OpsBuilder {
	replaceChildren(selector: string, html: string): void;
	setAttr(selector: string, attr: string, value: string): void;
	setText(selector: string, value: string): void;
}

type UnitState = "filled" | "partial" | "empty" | "open" | "locked" | "gain" | "loss";

interface RatingUnit {
	state: UnitState;
	fraction?: number;
	tone?: string | null;
}

interface RatingGlyphs {
	filled: string;
	empty: string;
	open?: string | null;
	locked?: string | null;
	gain?: string | null;
	loss?: string | null;
}

interface RatingBindings {
	units?: RatingUnit[];
	glyphs?: RatingGlyphs;
	openMark?: string;
	layout?: string;
	size?: string;
}

declare const hooks: {
	fragment: { [k: string]: (id: string, handler: (bindings: RatingBindings, ops: OpsBuilder) => void) => void };
};

const FILLED_STATES: readonly UnitState[] = ["filled", "gain", "loss"];


function ownGlyph(state: UnitState, glyphs: RatingGlyphs): string | null {
	return state === "partial" || state === "filled" || state === "empty" ? null : (glyphs[state] ?? null);
}

function glyphFor(state: UnitState, glyphs: RatingGlyphs): string {
	return ownGlyph(state, glyphs) ?? (FILLED_STATES.includes(state) ? glyphs.filled : glyphs.empty);
}

function unitHtml(unit: RatingUnit, index: number, count: number, b: RatingBindings): string {
	const glyphs = b.glyphs ?? { filled: "", empty: "" };
	const state = unit.state;
	const styles = [`--xtyle-rating-i:${index}`, `--xtyle-rating-n:${count}`];
	if (unit.tone) styles.push(`--xtyle-rating-unit-fill:var(--${escapeAttr(unit.tone)})`);
	let inner = glyphFor(state, glyphs);
	if (state === "partial") {
		const percent = Math.round(Math.min(Math.max(unit.fraction ?? 0, 0), 1) * 1000) / 10;
		inner += `<span class="xtyle-rating__unit-fill" part="unit-fill" style="width:${percent}%">${glyphs.filled}</span>`;
	}
	const own = ownGlyph(state, glyphs) !== null;
	if (state === "open" && !own && b.openMark) {
		inner += `<span class="xtyle-rating__mark" part="mark">${escapeHtml(b.openMark)}</span>`;
	}
	return (
		`<span class="xtyle-rating__unit xtyle-rating__unit--${state}${own ? " xtyle-rating__unit--own" : ""}" part="unit ${state}" data-unit data-index="${index}" data-state="${state}" style="${styles.join(";")}">` +
		inner +
		`</span>`
	);
}

function rowHtml(b: RatingBindings): string {
	const units = b.units ?? [];
	let out = "";
	for (let i = 0; i < units.length; i++) out += unitHtml(units[i] as RatingUnit, i, units.length, b);
	return out;
}

hooks.fragment.mount("rating", (bindings, ops) => {
	ops.replaceChildren("[data-rating]", rowHtml(bindings));
});

hooks.fragment.update("rating", (bindings, ops) => {
	ops.replaceChildren("[data-rating]", rowHtml(bindings));
});
