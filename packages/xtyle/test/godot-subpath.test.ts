import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const PKG_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("@xtyle/core/godot", () => {
	it("is a package export pointing at the godot module", () => {
		const pkg = JSON.parse(readFileSync(join(PKG_DIR, "package.json"), "utf8")) as { exports: Record<string, unknown> };
		expect(pkg.exports["./godot"]).toBe("./dist/godot.js");
	});

	it("bundles for a document-free interpreter with nothing of the sandbox or the element runtime", async () => {
		const result = await build({
			entryPoints: [join(PKG_DIR, "src", "godot.ts")],
			bundle: true,
			format: "esm",
			platform: "neutral",
			write: false,
			metafile: true,
			logLevel: "silent",
		});
		const inputs = Object.keys(result.metafile.inputs);
		expect(inputs.filter((path) => /sandbox|quickjs|emscripten|elements\//i.test(path))).toEqual([]);
		const exported = result.metafile.outputs[Object.keys(result.metafile.outputs)[0]!]!.exports;
		expect(exported).toEqual(expect.arrayContaining(["godotTheme", "godotSkin", "godotPaint"]));
	});
});
