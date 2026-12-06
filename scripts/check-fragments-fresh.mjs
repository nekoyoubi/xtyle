import { existsSync, readFileSync } from "node:fs";
import { dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { renderFragments } from "./build-fragments.mjs";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const normalize = (text) => text.replace(/\r\n/g, "\n");

const artifacts = await renderFragments();
const stale = artifacts
	.filter(({ path, content }) => !existsSync(path) || normalize(readFileSync(path, "utf8")) !== normalize(content))
	.map(({ path }) => relative(root, path).replace(/\\/g, "/"));

if (stale.length) {
	console.error(
		"\nGenerated fragments are stale: they no longer match their fill source.\n" +
			"Run `npm run build:fragments` and commit the result. Drifted files:\n  " +
			stale.join("\n  "),
	);
	process.exit(1);
}
console.log(`fragments in sync with fill source ✓ (${artifacts.length} files)`);
