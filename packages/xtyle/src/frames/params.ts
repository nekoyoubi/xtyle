import type { FrameParam, FrameParams, FrameParamValue } from "./types.js";

/** Turns a color parameter's value into the paint a drawing carries. */
export type FramePaintResolver = (value: string) => string;

/** Turns a `length` parameter's token (`--radius-lg`) into pixels, or null when it can't be resolved. */
export type FrameLengthResolver = (token: string) => number | null;

const ROOT_FONT_SIZE = 16;
const PIXELS = /^(-?[\d.]+)(px)?$/i;
const REMS = /^(-?[\d.]+)r?em$/i;

/** A length as written (`8`, `"8px"`, `"0.5rem"`) in pixels, a rem at 16px; null for a token or anything else. */
export function framePixels(value: string | number): number | null {
	if (typeof value === "number") return Number.isFinite(value) ? value : null;
	const trimmed = value.trim();
	const px = PIXELS.exec(trimmed);
	if (px) return Number.parseFloat(px[1]!);
	const rem = REMS.exec(trimmed);
	return rem ? Number.parseFloat(rem[1]!) * ROOT_FONT_SIZE : null;
}

/** Resolves nothing, so every `length` token draws at its parameter's fallback: the server render's resolver. */
export const noLengths: FrameLengthResolver = () => null;

/** A length resolver over a root's computed custom properties: the web's, so a frame's geometry follows the theme it sits in. */
export function computedLengths(element: Element): FrameLengthResolver {
	let style: CSSStyleDeclaration | null = null;
	return (token) => {
		style ??= getComputedStyle(element);
		const raw = style.getPropertyValue(token).trim();
		if (!raw) return null;
		const px = PIXELS.exec(raw);
		if (px) return Number.parseFloat(px[1]!);
		const rem = REMS.exec(raw);
		if (!rem) return null;
		const root = Number.parseFloat(getComputedStyle(element.ownerDocument.documentElement).fontSize) || ROOT_FONT_SIZE;
		return Number.parseFloat(rem[1]!) * (raw.toLowerCase().endsWith("rem") ? root : Number.parseFloat(style.fontSize) || root);
	};
}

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

function lengthToken(raw: string): string | null {
	const trimmed = raw.trim();
	return /^-{0,2}[a-z][a-z0-9-]*$/i.test(trimmed) ? `--${trimmed.replace(/^-+/, "")}` : null;
}

function lengthFallback(param: FrameParam): number {
	if (typeof param.fallback === "number") return param.fallback;
	return typeof param.default === "number" ? param.default : (framePixels(String(param.default)) ?? 0);
}

function readLength(param: FrameParam, raw: unknown, length: FrameLengthResolver): number | null {
	if (typeof raw !== "string" && typeof raw !== "number") return null;
	const direct = framePixels(raw);
	if (direct !== null) return clamp(direct, param);
	const token = lengthToken(String(raw));
	if (!token) return null;
	return clamp(length(token) ?? lengthFallback(param), param);
}

/** A `length` parameter's value as CSS: pixels as `8px`, a token as `var(--token, <fallback>px)`, or null when it reads as neither. */
export function frameLengthCss(param: FrameParam, raw: unknown): string | null {
	if (typeof raw !== "string" && typeof raw !== "number") return null;
	if (typeof raw === "string" && REMS.test(raw.trim())) return raw.trim();
	const direct = framePixels(raw);
	if (direct !== null) return `${clamp(direct, param)}px`;
	const token = lengthToken(String(raw));
	return token ? `var(${token}, ${lengthFallback(param)}px)` : null;
}

function readOne(param: FrameParam, raw: unknown, paint: FramePaintResolver, length: FrameLengthResolver): FrameParamValue | null {
	switch (param.type) {
		case "length":
			return readLength(param, raw, length);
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
		case "length":
			return "pixels, a rem, or a token";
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
 * a color handed to `paint`, a `length` token handed to `length`, and anything missing or unreadable taken from the
 * default. Keys may be written in camelCase, kebab-case, or snake_case. Keys the kind does not declare are left out.
 * `css` holds each `length` parameter as a CSS value, for a fallback drawn before anything is measured.
 */
export function resolveFrameParams(
	params: readonly FrameParam[],
	given: Record<string, unknown>,
	paint: FramePaintResolver = cssPaint,
	length: FrameLengthResolver = noLengths,
): { params: FrameParams; css: Record<string, string>; issues: FrameParamIssue[] } {
	const byKey = new Map<string, unknown>();
	for (const [key, value] of Object.entries(given)) byKey.set(frameParamKey(key), value);
	const resolved: FrameParams = {};
	const css: Record<string, string> = {};
	const issues: FrameParamIssue[] = [];
	for (const param of params) {
		const raw = byKey.get(param.name);
		const read = raw === undefined || raw === null ? null : readOne(param, raw, paint, length);
		if (raw !== undefined && raw !== null && read === null) {
			issues.push({ param: param.name, given: raw, message: `"${param.name}" is ${JSON.stringify(raw)}, not ${describe(param)}, so it took its default` });
		}
		resolved[param.name] = read ?? defaultValue(param, paint, length);
		if (param.type === "length") css[param.name] = (read === null ? null : frameLengthCss(param, raw)) ?? frameLengthCss(param, param.default) ?? `${resolved[param.name]}px`;
	}
	return { params: resolved, css, issues };
}

function defaultValue(param: FrameParam, paint: FramePaintResolver, length: FrameLengthResolver): FrameParamValue {
	if (param.type === "color") return paint(String(param.default));
	if (param.type === "length") return readLength(param, param.default, length) ?? lengthFallback(param);
	return param.default;
}
