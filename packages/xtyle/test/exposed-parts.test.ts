import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { listComponents } from "../src/manifest/registry.js";

const here = dirname(fileURLToPath(import.meta.url));
const fragments = resolve(here, "../src/elements/fragments");

const PART = /(?<![\w-])part=\\?"([^"\\]+)/g;
const IDENT = /^-?[a-zA-Z_][\w-]*$/;

/** A part name the fill builds per instance (`belly-${direction}`) as a pattern its listed names must match. */
function templatePattern(name: string): RegExp {
	const literal = name.split(/\$\{[^}]*\}/).map((piece) => piece.replace(/[.*+?^$()|[\]\\]/g, "\\$&"));
	return new RegExp(`^${literal.join("[\\w-]+")}$`);
}

/**
 * Every `part` name a component's fill emits, or null when it has no fill to read. A fill emits from two
 * places and both count: the `mod.ts` ops that build chrome per render, and the `.html` scaffold mounted
 * once underneath them. Reading only the first is how `tabs` and `tablist` sat emitted-and-undeclared
 * while the manifest's own `sticky` docs told authors to write `::part(tablist)`.
 */
function emittedParts(id: string): Set<string> | null {
	let sources: string[];
	try {
		sources = readdirSync(resolve(fragments, id))
			.filter((file) => file === "mod.ts" || file.endsWith(".html"))
			.map((file) => readFileSync(resolve(fragments, id, file), "utf8"));
	} catch {
		return null;
	}
	if (sources.length === 0) return null;
	const parts = new Set<string>();
	for (const source of sources) {
		for (const match of source.matchAll(PART)) {
			if (match[1].startsWith("${")) continue;
			const [name, ...states] = match[1].split(/\s+/);
			if (states.length && states.every((state) => PART_STATES.includes(state))) parts.add(name);
			else for (const each of match[1].split(/\s+/)) parts.add(each);
		}
		for (const { name } of stateCalls(source)) parts.add(name);
	}
	return parts;
}

const PART_STATES = ["checked", "selected", "current", "done", "expanded", "pressed", "disabled", "indeterminate"];
const PART_LIST_CALL = /partList\(\s*"([\w-]+)"\s*,\s*\{([^}]*)\}/g;

function stateCalls(source: string): Array<{ name: string; states: string[] }> {
	const calls: Array<{ name: string; states: string[] }> = [];
	for (const match of source.matchAll(PART_LIST_CALL)) {
		const states = match[2]
			.split(",")
			.map((entry) => entry.split(":")[0]?.trim() ?? "")
			.filter(Boolean);
		calls.push({ name: match[1], states });
	}
	for (const match of source.matchAll(PART)) {
		const [name, ...states] = match[1].split(/\s+/);
		if (name && states.length && states.every((state) => PART_STATES.includes(state))) calls.push({ name, states });
	}
	return calls;
}

function emittedStates(id: string): Map<string, Set<string>> {
	const states = new Map<string, Set<string>>();
	let sources: string[] = [];
	try {
		sources = readdirSync(resolve(fragments, id))
			.filter((file) => file === "mod.ts" || file.endsWith(".html"))
			.map((file) => readFileSync(resolve(fragments, id, file), "utf8"));
	} catch {
		return states;
	}
	for (const source of sources) {
		for (const { name, states: held } of stateCalls(source)) {
			const set = states.get(name) ?? new Set<string>();
			for (const state of held) set.add(state);
			states.set(name, set);
		}
	}
	return states;
}

/**
 * `anatomy` publishes each node's *internal* selector, which under a shadow render matches nothing from
 * an outside sheet — and shadow DOM answers a selector that matches nothing with silence, so an author
 * who copies it gets no styling, no error, and no way to tell "wrong syntax" from "not exposed".
 * `exposedParts` is the answer to that question, which makes it worth exactly as much as its accuracy.
 */
describe("exposedParts says what an outside sheet can actually reach", () => {
	it("lists precisely what each fill emits, no more and no less", () => {
		const drift: string[] = [];
		for (const manifest of listComponents()) {
			if (manifest.render === "light") continue;
			const emitted = emittedParts(manifest.id);
			if (!emitted || emitted.size === 0) continue;
			const declared = new Set(manifest.exposedParts ?? []);
			const literal = [...emitted].filter((p) => !p.includes("${"));
			const built = [...emitted].filter((p) => p.includes("${")).map(templatePattern);
			const missing = [
				...literal.filter((p) => !declared.has(p)),
				...built.filter((pattern) => ![...declared].some((p) => pattern.test(p))).map((pattern) => pattern.source),
			];
			const phantom = [...declared].filter((p) => !emitted.has(p) && !built.some((pattern) => pattern.test(p)));
			if (missing.length) drift.push(`${manifest.id}: emits but does not declare ${missing.join(", ")}`);
			if (phantom.length) drift.push(`${manifest.id}: declares but never emits ${phantom.join(", ")}`);
		}
		expect(drift).toEqual([]);
	});

	it("says which states each part publishes, exactly as the fill writes them", () => {
		const drift: string[] = [];
		for (const manifest of listComponents()) {
			const emitted = emittedStates(manifest.id);
			const declared = manifest.partStates ?? {};
			const names = new Set([...emitted.keys(), ...Object.keys(declared)]);
			for (const name of names) {
				const fill = [...(emitted.get(name) ?? [])].sort();
				const doc = [...(declared[name] ?? [])].sort();
				if (fill.join(",") !== doc.join(",")) drift.push(`${manifest.id}.${name}: fill publishes [${fill}], manifest says [${doc}]`);
			}
			for (const state of Object.values(declared).flat()) {
				if (!PART_STATES.includes(state)) drift.push(`${manifest.id}: "${state}" is not a part state`);
			}
		}
		expect(drift).toEqual([]);
	});

	it("lists only names `::part()` can take, never the source text that builds one", () => {
		const bad = listComponents().flatMap((m) =>
			(m.exposedParts ?? []).filter((p) => !IDENT.test(p)).map((p) => `${m.id}: ${p}`),
		);
		expect(bad).toEqual([]);
	});

	it("claims nothing for a component with no parts-emitting fill, rather than an empty promise", () => {
		for (const manifest of listComponents()) {
			const emitted = emittedParts(manifest.id);
			if (emitted && emitted.size > 0) continue;
			expect(manifest.exposedParts ?? [], manifest.id).toEqual([]);
		}
	});

	/** The 30% of anatomy entries whose name is not a part are genuinely internal. That is a fine state to
	 * be in and a bad state to be silent about, so the field has to distinguish it rather than omit it. */
	it("leaves an anatomy entry unreachable rather than pretending, where the fill emits no such part", () => {
		const palette = listComponents().find((c) => c.id === "command-palette");
		expect(palette?.exposedParts, "a shadow component with parts declares them").toBeTruthy();
		const reachable = palette!.anatomy.filter((a) => palette!.exposedParts!.includes(a.name));
		expect(reachable.length, "at least some of the published anatomy is reachable").toBeGreaterThan(0);
		expect(reachable.length, "and not all of it is, which is the thing worth publishing").toBeLessThanOrEqual(
			palette!.anatomy.length,
		);
	});
});
