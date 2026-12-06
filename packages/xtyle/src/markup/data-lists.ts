import { escapeHtml } from "./escape.js";
import { resolveOptionalTone } from "../vocab.js";

/** One step built from data: its label, or that with a second line. */
export type StepEntry = string | { label: string; description?: string };

/** One timeline event built from data: its title, or that with a `time`, a line of `text`, and a `tone` for its dot. */
export type TimelineEntry = string | { title: string; time?: string; text?: string; tone?: string };

const text = (tag: string, value: unknown, className?: string): string =>
	value === undefined || value === null || value === ""
		? ""
		: `<${tag}${className ? ` class="${className}"` : ""}>${escapeHtml(String(value))}</${tag}>`;

/** The `<ol>` a `Steps` would have been authored with, built from data, every value escaped. */
export function stepsListHtml(entries: readonly StepEntry[]): string {
	const items = entries.map((entry) =>
		typeof entry === "string"
			? `<li>${escapeHtml(entry)}</li>`
			: `<li>${text("span", entry.label, "xtyle-steps__text")}${text("small", entry.description, "xtyle-steps__description")}</li>`,
	);
	return `<ol>${items.join("")}</ol>`;
}

/** The `<ol>` a `Timeline` would have been authored with, built from data, every value escaped. */
export function timelineListHtml(entries: readonly TimelineEntry[]): string {
	const items = entries.map((entry) => {
		if (typeof entry === "string") return `<li>${text("strong", entry)}</li>`;
		const tone = resolveOptionalTone<string>(entry.tone);
		return `<li${tone ? ` data-tone="${tone}"` : ""}>${text("strong", entry.title)}${text("time", entry.time)}${text("p", entry.text)}</li>`;
	});
	return `<ol>${items.join("")}</ol>`;
}

/** Reads a list prop that arrives as a property or as a JSON attribute. Anything that isn't an array reads as none. */
export function readListData<T>(prop: T[] | null, raw: string | null): T[] {
	if (prop) return prop;
	if (!raw) return [];
	try {
		const parsed: unknown = JSON.parse(raw);
		return Array.isArray(parsed) ? (parsed as T[]) : [];
	} catch {
		return [];
	}
}
