import { build, type Metafile } from "esbuild";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
	cssToHex as indexCssToHex,
	derive as indexDerive,
	migratedTarget as indexMigratedTarget,
	type Algorithm,
	type DeriveOptions,
	type TokenRegister,
} from "../src/index.js";
import { bakedAlgorithms } from "../src/derive.js";

const PACKAGE_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC_DIR = join(PACKAGE_DIR, "src");
const LEAN_CEILING_BYTES = 150 * 1024;
const SINGLE_ALGORITHM_SAVING_BYTES = 6 * 1024;

const SELF_CONTAINED_TOP_LEVEL = new Set([
	"effects.ts",
	"icon-builder.ts",
	"icon-shapes.ts",
	"markup/markdown.ts",
	"qr.ts",
]);

const BUNDLED_OUTSIDE_TSC = /^(batteries|derive|baked-algorithms\/[\w-]+)\.ts$/;

interface LeanModule {
	derive(algorithm: Algorithm, opts?: DeriveOptions): TokenRegister;
	getAlgorithm(id: string): Algorithm;
	bakedAlgorithms: Record<string, Algorithm>;
	cssToHex(input: string): string;
	schemeOf(bg: string): "dark" | "light";
	migratedTarget(id: string, knobs?: Record<string, unknown>): { algorithm: string; knobs: Record<string, unknown> };
}

function staticInputs(metafile: Metafile, entrySuffix: string): string[] {
	const outputs = metafile.outputs;
	const entry = Object.keys(outputs).find((file) => outputs[file]?.entryPoint?.endsWith(entrySuffix));
	if (!entry) throw new Error(`no output for ${entrySuffix}`);
	const seen = new Set<string>();
	const visit = (file: string): void => {
		const output = outputs[file];
		if (seen.has(file) || !output) return;
		seen.add(file);
		for (const imported of output.imports) if (imported.kind === "import-statement") visit(imported.path);
	};
	visit(entry);
	return [...seen].flatMap((file) => Object.keys(outputs[file]?.inputs ?? {}));
}

function sideEffectPatterns(): RegExp[] {
	const pkg = JSON.parse(readFileSync(join(PACKAGE_DIR, "package.json"), "utf8")) as { sideEffects?: unknown };
	if (!Array.isArray(pkg.sideEffects)) throw new Error("package.json declares no sideEffects list");
	return (pkg.sideEffects as string[]).map(
		(glob) =>
			new RegExp(
				"^" +
					glob
						.replace(/[.+?^${}()|[\]\\]/g, "\\$&")
						.replace(/\*\*/g, "\u0000")
						.replace(/\*/g, "[^/]*")
						.replace(/\u0000/g, ".*") +
					"$",
			),
	);
}

function sourceModules(): string[] {
	const out: string[] = [];
	const walk = (dir: string): void => {
		for (const name of readdirSync(dir)) {
			const path = join(dir, name);
			if (statSync(path).isDirectory()) walk(path);
			else if (name.endsWith(".ts") && !name.endsWith(".d.ts") && !name.includes(".test.")) out.push(path);
		}
	};
	walk(SRC_DIR);
	return out
		.map((path) => relative(SRC_DIR, path).replace(/\\/g, "/"))
		.filter((path) => !/^elements\/fragments\/.*\/mod\.ts$/.test(path) && !BUNDLED_OUTSIDE_TSC.test(path));
}

function topLevelEffects(path: string): { runs: boolean; defines: boolean } {
	const source = ts.createSourceFile(path, readFileSync(join(SRC_DIR, path), "utf8"), ts.ScriptTarget.Latest, true);
	let runs = false;
	let defines = false;
	for (const statement of source.statements) {
		if (ts.isExpressionStatement(statement)) {
			runs = true;
			const expression = statement.expression;
			if (ts.isCallExpression(expression) && /^(define|customElements\.define)$/.test(expression.expression.getText())) {
				defines = true;
			}
		} else if (
			ts.isIfStatement(statement) ||
			ts.isIterationStatement(statement, false) ||
			ts.isTryStatement(statement) ||
			ts.isBlock(statement) ||
			ts.isSwitchStatement(statement) ||
			ts.isLabeledStatement(statement)
		) {
			runs = true;
		}
	}
	return { runs, defines };
}

const distPathOf = (srcPath: string): string => `./dist/${srcPath.replace(/\.ts$/, ".js")}`;

describe("@xtyle/core/derive", () => {
	let scratch: string;
	let bundleText: string;
	let bundleInputs: string[];
	let lean: LeanModule;

	beforeAll(async () => {
		if (!existsSync(join(PACKAGE_DIR, "dist", "derive.js"))) {
			throw new Error("dist/derive.js is missing; run `node scripts/build-mods.mjs` after building @xtyle/core");
		}
		scratch = mkdtempSync(join(tmpdir(), "xtyle-derive-entry-"));
		const result = await build({
			stdin: { contents: 'export * from "@xtyle/core/derive";', resolveDir: PACKAGE_DIR, loader: "js" },
			bundle: true,
			format: "esm",
			platform: "neutral",
			treeShaking: true,
			minify: true,
			metafile: true,
			write: false,
			logLevel: "silent",
		});
		bundleText = result.outputFiles[0]!.text;
		bundleInputs = Object.keys(result.metafile.inputs).map((input) => input.replace(/\\/g, "/"));
		const file = join(scratch, "derive.bundle.mjs");
		writeFileSync(file, bundleText);
		lean = (await import(pathToFileURL(file).href)) as LeanModule;
	}, 60_000);

	afterAll(() => {
		if (scratch) rmSync(scratch, { recursive: true, force: true });
	});

	it("bundles for a neutral platform with nothing stubbed, so it never reaches `module`", () => {
		expect(bundleInputs.some((input) => input === "module" || input.endsWith("/module"))).toBe(false);
		expect(bundleInputs.some((input) => input.includes("@xriptjs/runtime"))).toBe(false);
		expect(bundleText).not.toContain("@xriptjs/runtime");
	});

	it("carries no manifests, sandbox, host loader, or elements", () => {
		const forbidden = /\/dist\/(manifest|host|elements|css|markup)\/|\/dist\/(sandbox|index|batteries)\.js$/;
		expect(bundleInputs.filter((input) => forbidden.test(input))).toEqual([]);
		expect(bundleText).not.toContain("consumedTokens");
		expect(bundleText).not.toContain("xtyle-button");
	});

	it(`stays under ${LEAN_CEILING_BYTES / 1024}KB minified`, () => {
		expect(Buffer.byteLength(bundleText)).toBeLessThan(LEAN_CEILING_BYTES);
	});

	it("exposes the same baked set the package does", () => {
		expect(Object.keys(lean.bakedAlgorithms).sort()).toEqual(Object.keys(bakedAlgorithms).sort());
		expect(() => lean.getAlgorithm("not-an-algorithm")).toThrow(/no baked algorithm/);
	});

	it("keys every baked algorithm by its own id", () => {
		for (const [id, algorithm] of Object.entries(lean.bakedAlgorithms)) expect(algorithm.id).toBe(id);
	});

	it("carries the pure helpers a theme loader needs beside derive", () => {
		expect(lean.cssToHex("#0000ff")).toBe(indexCssToHex("#0000ff"));
		expect(lean.schemeOf("#101418")).toBe("dark");
		expect(lean.schemeOf("#f4f1ea")).toBe("light");
		expect(lean.migratedTarget("xtyle-default", { density: "compact" })).toEqual(indexMigratedTarget("xtyle-default", { density: "compact" }));
	});

	for (const entry of ["@xtyle/core/derive", "@xtyle/core/algorithms"]) {
		it(`drops the other baked algorithms when only xtyleDefault is imported from ${entry}`, async () => {
			const result = await build({
				stdin: { contents: `export { xtyleDefault } from "${entry}";`, resolveDir: PACKAGE_DIR, loader: "js" },
				bundle: true,
				format: "esm",
				platform: "neutral",
				treeShaking: true,
				minify: true,
				write: false,
				logLevel: "silent",
				external: ["@xriptjs/*", "@jitl/*", "@nxis/*"],
			});
			const text = result.outputFiles[0]!.text;
			expect(text).toContain('"xtyle-default"');
			const others = Object.keys(bakedAlgorithms).filter((id) => id !== "xtyle-default");
			expect(others.filter((id) => text.includes(`"${id}"`))).toEqual([]);
			expect(Buffer.byteLength(text)).toBeLessThan(Buffer.byteLength(bundleText) - SINGLE_ALGORITHM_SAVING_BYTES);
		}, 60_000);
	}

	const samples: Array<[string, DeriveOptions]> = [
		["defaults", {}],
		["a seeded accent", { constraints: { "--accent": "#7c5cff" } }],
		["light knobs", { knobs: { scheme: "light", accentStrategy: "duo" } }],
		["an inversion", { constraints: { "--accent": "#e0457b", "--bg-0": "#101418" }, invert: true }],
	];

	for (const id of Object.keys(bakedAlgorithms)) {
		for (const [label, opts] of samples) {
			it(`derives ${id} with ${label} to the same register as the index`, () => {
				expect(lean.derive(lean.getAlgorithm(id), opts)).toEqual(indexDerive(bakedAlgorithms[id]!, opts));
			});
		}
	}
});

describe("the neutral icon and QR entries", () => {
	for (const [entry, probe] of [
		["@xtyle/core/icons", "export { composeIcon, resolveIconMark, ICON_NAMES } from"],
		["@xtyle/core/qr", "export { encodeQr, qrPath } from"],
	] as const) {
		it(`${entry} bundles for a neutral platform with no runtime, manifests, or elements behind it`, async () => {
			const result = await build({
				stdin: { contents: `${probe} "${entry}";`, resolveDir: PACKAGE_DIR, loader: "js" },
				bundle: true,
				format: "esm",
				platform: "neutral",
				treeShaking: true,
				minify: true,
				metafile: true,
				write: false,
				logLevel: "silent",
			});
			const inputs = Object.keys(result.metafile.inputs).map((input) => input.replace(/\\/g, "/"));
			expect(inputs.some((input) => input === "module" || input.includes("@xriptjs/runtime"))).toBe(false);
			expect(inputs.filter((input) => /\/dist\/(manifest|host|elements|css)\/|\/dist\/(sandbox|index)\.js$/.test(input))).toEqual([]);
		}, 60_000);
	}

	it("shares one copy of culori between the derive entry and the icons entry", async () => {
		const result = await build({
			stdin: { contents: 'export { cssToHex } from "@xtyle/core/derive";\nexport { composeIcon } from "@xtyle/core/icons";', resolveDir: PACKAGE_DIR, loader: "js" },
			bundle: true,
			format: "esm",
			platform: "neutral",
			treeShaking: true,
			metafile: true,
			write: false,
			logLevel: "silent",
		});
		const inputs = result.metafile.inputs;
		const derive = Object.entries(inputs).find(([path]) => path.replace(/\\/g, "/").endsWith("dist/derive.js"));
		expect(derive?.[1].bytes ?? 0).toBeLessThan(4 * 1024);
		expect(Object.keys(inputs).some((path) => path.replace(/\\/g, "/").includes("node_modules/culori/"))).toBe(true);
	}, 60_000);
});

describe("sideEffects", () => {
	it("lists every module whose top level reaches past itself, and nothing that runs nothing", () => {
		const patterns = sideEffectPatterns();
		const matched = (srcPath: string): boolean => patterns.some((pattern) => pattern.test(distPathOf(srcPath)));
		const unlisted: string[] = [];
		const unregisteredDefines: string[] = [];
		for (const path of sourceModules()) {
			const { runs, defines } = topLevelEffects(path);
			if (defines && !matched(path)) unregisteredDefines.push(path);
			if (runs && !matched(path) && !SELF_CONTAINED_TOP_LEVEL.has(path)) unlisted.push(path);
		}
		expect(unregisteredDefines).toEqual([]);
		expect(unlisted).toEqual([]);

		const pkg = JSON.parse(readFileSync(join(PACKAGE_DIR, "package.json"), "utf8")) as { sideEffects: string[] };
		const stale = pkg.sideEffects
			.filter((entry) => !entry.includes("*"))
			.filter((entry) => {
				const src = entry.replace(/^\.\/dist\//, "").replace(/\.js$/, ".ts");
				return !existsSync(join(SRC_DIR, src)) || !topLevelEffects(src).runs;
			});
		expect(stale).toEqual([]);
		for (const path of SELF_CONTAINED_TOP_LEVEL) expect(topLevelEffects(path).runs).toBe(true);
	});

	it("keeps an element's registration when the element is imported alone", async () => {
		const result = await build({
			stdin: { contents: 'import "@xtyle/core/elements/cluster.js";', resolveDir: PACKAGE_DIR, loader: "js" },
			bundle: true,
			format: "esm",
			platform: "browser",
			treeShaking: true,
			write: false,
			logLevel: "silent",
			external: ["@xriptjs/*"],
		});
		const text = result.outputFiles[0]!.text;
		expect(text).toContain("customElements.define");
		expect(text).toContain('"xtyle-cluster"');
	}, 60_000);

	it("keeps the built-in bbcode tags registered when only the bbcode element is imported", async () => {
		const result = await build({
			stdin: { contents: 'import "@xtyle/core/elements/bbcode.js";', resolveDir: PACKAGE_DIR, loader: "js" },
			bundle: true,
			format: "esm",
			platform: "browser",
			treeShaking: true,
			write: false,
			logLevel: "silent",
			external: ["@xriptjs/*"],
			metafile: true,
		});
		const inputs = Object.keys(result.metafile.inputs).map((input) => input.replace(/\\/g, "/"));
		expect(inputs.some((input) => input.endsWith("dist/markup/bbcode-tags.js"))).toBe(true);
		expect(result.outputFiles[0]!.text).toContain('"xtyle-bbcode"');
		expect(result.outputFiles[0]!.text).toMatch(/registerBbcodeTags\(\[/);
	}, 60_000);

	it("lets a bundler shake the index down to derivation", async () => {
		const result = await build({
			stdin: {
				contents: 'import { derive } from "@xtyle/core";\nexport const run = (a) => derive(a, {});',
				resolveDir: PACKAGE_DIR,
				loader: "js",
				sourcefile: "index-derive.mjs",
			},
			bundle: true,
			format: "esm",
			platform: "browser",
			treeShaking: true,
			splitting: true,
			outdir: "out",
			metafile: true,
			write: false,
			logLevel: "silent",
			external: ["@xriptjs/*"],
		});
		const inputs = staticInputs(result.metafile, "index-derive.mjs").map((input) => input.replace(/\\/g, "/"));
		expect(inputs.filter((input) => /\/dist\/(manifest|elements|css)\//.test(input))).toEqual([]);
	}, 60_000);
});
