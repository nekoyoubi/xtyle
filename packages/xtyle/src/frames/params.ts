import type { FrameParam, FrameParams, FrameParamValue } from "./types.js";

/** Turns a color parameter's value into the paint a drawing carries. */
export type FramePaintResolver = (value: string) => string;

const CSS_COLOR = /^(#|(rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color|color-mix|var|light-dark)\s*\()/i;
const KEYWORD_COLOR = /^(none|transparent|currentcolor)$/i;

/** Whether a color parameter's value names a token (`accent`, `--line-strong`) rather than a CSS color. */
export function isFrameToken(value: string): boolean {
	const trimmed = value.trim();
	return trimmed !== "" && !CSS_COLOR.test(trimmed) && !KEYWORD_COLOR.test(trimmed);
}

/** The token a color parameter names, with its leading `--`, or null for a CSS color. */
export function frameTokenName(value: string): string | null {
	if (!isFrameToken(value)) return null;
	const bare = value.trim().replace(/^-+/, "");
	return `--${bare}`;
}

/** The web's paint: a token becomes `var(--token)` so the drawing follows the theme live, and a CSS color is kept. */
export function cssPaint(value: string): string {
	const token = frameTokenName(value);
	return token ? `var(${token})` : value.trim();
}

/** A parameter's camelCase name as an attribute: `tabHeight` → `tab-height`. */
export function frameParamAttribute(name: string): string {
	return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

/** A key in any case (`tab_height`, `tab-height`, `tabHeight`) as the camelCase a parameter is named in. */
export function frameParamKey(key: string): string {
	return key.replace(/[-_]+([a-zA-Z0-9])/g, (_, letter: string) => letter.toUpperCase());
}

/** One value a parameter could not take, and what was drawn instead. */
export interface FrameParamIssue {
	param: string;
	given: unknown;
	message: string;
}

function readNumber(raw: unknown): number | null {
	if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
	if (typeof raw === "string" && raw.trim() !== "") {
		const parsed = Number.parseFloat(raw);
		return Number.isFinite(parsed) && /^-?[\d.]+(px)?$/.test(raw.trim()) ? parsed : null;
	}
	return null;
}

function clamp(value: number, param: FrameParam): number {
	const low = param.min ?? Number.NEGATIVE_INFINITY;
	const high = param.max ?? Number.POSITIVE_INFINITY;
	return Math.min(high, Math.max(low, value));
}

function readOne(param: FrameParam, raw: unknown, paint: FramePaintResolver): FrameParamValue | null {
	switch (param.type) {
		case "number":
		case "integer": {
			const read = readNumber(raw);
			if (read === null) return null;
			const clamped = clamp(read, param);
			return param.type === "integer" ? Math.round(clamped) : clamped;
		}
		case "boolean":
			if (typeof raw === "boolean") return raw;
			if (raw === "" || raw === "true") return true;
			if (raw === "false") return false;
			return null;
		case "enum":
			return typeof raw === "string" && (param.options ?? []).includes(raw) ? raw : null;
		case "color":
			return typeof raw === "string" && raw.trim() !== "" ? paint(raw) : null;
		case "text":
			return typeof raw === "string" ? raw : typeof raw === "number" ? String(raw) : null;
	}
}

function describe(param: FrameParam): string {
	switch (param.type) {
		case "number":
			return "a number";
		case "integer":
			return "a whole number";
		case "boolean":
			return "true or false";
		case "enum":
			return `one of ${(param.options ?? []).join(", ")}`;
		case "color":
			return "a token or a CSS color";
		case "text":
			return "text";
	}
}

/**
 * A kind's parameters from what a frame gave: each read in its declared type, a number clamped to its range,
 * a color handed to `paint`, and anything missing or unreadable taken from the default. Keys may be written in
 * camelCase, kebab-case, or snake_case. Keys the kind does not declare are left out.
 */
export function resolveFrameParams(
	params: readonly FrameParam[],
	given: Record<string, unknown>,
	paint: FramePaintResolver = cssPaint,
): { params: FrameParams; issues: FrameParamIssue[] } {
	const byKey = new Map<string, unknown>();
	for (const [key, value] of Object.entries(given)) byKey.set(frameParamKey(key), value);
	const resolved: FrameParams = {};
	const issues: FrameParamIssue[] = [];
	for (const param of params) {
		const raw = byKey.get(param.name);
		const read = raw === undefined || raw === null ? null : readOne(param, raw, paint);
		if (raw !== undefined && raw !== null && read === null) {
			issues.push({ param: param.name, given: raw, message: `"${param.name}" is ${JSON.stringify(raw)}, not ${describe(param)}, so it took its default` });
		}
		resolved[param.name] = read ?? (param.type === "color" ? paint(String(param.default)) : param.default);
	}
	return { params: resolved, issues };
}
