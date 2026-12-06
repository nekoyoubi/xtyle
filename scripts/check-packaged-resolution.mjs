#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CORE = join(ROOT, "packages", "xtyle");

const scratch = mkdtempSync(join(tmpdir(), "xtyle-packaged-"));
let failed = false;

function tarField(block, start, length) {
	const raw = block.subarray(start, start + length);
	const end = raw.indexOf(0);
	return raw.subarray(0, end === -1 ? length : end).toString("utf8");
}

function linkEntries(tgz) {
	const tar = gunzipSync(readFileSync(tgz));
	const links = [];
	for (let offset = 0; offset + 512 <= tar.length; ) {
		const header = tar.subarray(offset, offset + 512);
		if (header.every((byte) => byte === 0)) break;
		const name = [tarField(header, 345, 155), tarField(header, 0, 100)].filter(Boolean).join("/");
		const type = String.fromCharCode(header[156]);
		if (type === "1" || type === "2") links.push(`${name} -> ${tarField(header, 157, 100)}`);
		const size = parseInt(tarField(header, 124, 12).trim() || "0", 8);
		offset += 512 + Math.ceil(size / 512) * 512;
	}
	return links;
}

function run(cmd, args, cwd) {
	return execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32" });
}

try {
	// INFO: dist/batteries.js is produced only by build-mods.mjs; tsconfig excludes src/batteries.ts, so `npm run build` won't refresh it
	console.log("rebuilding generated mods so the pack cannot capture a stale artifact");
	run("node", [join(ROOT, "scripts", "build-mods.mjs")], ROOT);

	console.log(`packing @xtyle/core into ${scratch}`);
	run("npm", ["pack", "--pack-destination", scratch], CORE);
	const tarball = readdirSync(scratch).find((f) => f.endsWith(".tgz"));
	if (!tarball) throw new Error("npm pack produced no tarball");

	const links = linkEntries(join(scratch, tarball));
	if (links.length) {
		throw new Error(
			`the tarball carries ${links.length} link entries, which pnpm extracts as empty files:\n  ${links.slice(0, 8).join("\n  ")}\n` +
				"something hardlinked packages/xtyle/dist (a pnpm `file:` or `link:` install of it does); delete dist and rebuild",
		);
	}

	// INFO: npm pack --dry-run, not tar: tar on Windows reads a `C:\…` path as a remote host
	const [{ files = [] } = {}] = JSON.parse(run("npm", ["pack", "--dry-run", "--json"], CORE));
	if (files.some((f) => /(^|\/)algorithms\/.*mod-manifest\.json/.test(f.path))) {
		throw new Error("the tarball now ships algorithms/ — this check assumes it does not; revisit the fallback");
	}

	const project = join(scratch, "consumer");
	mkdirSync(project, { recursive: true });
	writeFileSync(join(project, "package.json"), JSON.stringify({ name: "xtyle-packaged-consumer", private: true, type: "module" }));

	console.log("installing the tarball into a scratch project outside the repo");
	run("npm", ["install", "--no-audit", "--no-fund", join(scratch, tarball)], project);

	writeFileSync(
		join(project, "probe.mjs"),
		`
import { derive, resolveIconMark, composeIconThemed, seriesPalette } from "@xtyle/core";
import { resolveAlgorithm } from "@xtyle/core/algorithms";
import { derive as leanDerive, getAlgorithm, cssToHex, schemeOf, migratedTarget } from "@xtyle/core/derive";
import { resolveIconMark as iconsEntryMark } from "@xtyle/core/icons";
import { encodeQr } from "@xtyle/core/qr";

if (cssToHex("#0000ff") !== "#0000ff" || schemeOf("#101418") !== "dark" || typeof migratedTarget !== "function") {
  throw new Error("@xtyle/core/derive did not carry its theme helpers");
}
if (!iconsEntryMark("demo--letter-a")) throw new Error("@xtyle/core/icons did not resolve a generated mark");
if (!encodeQr("xtyle").size) throw new Error("@xtyle/core/qr did not encode");
import { bundledAlgorithms } from "@xtyle/core/host/bundle";
import { resolveInstalledAlgorithm, resolveAlgorithm as deprecatedAlias } from "@xtyle/core/host";
import { PACK_CDN, fetchPack, packBaseUrl } from "@xtyle/core/host/remote";
import { xtyleModPlugin } from "@xtyle/core/esbuild";

if (xtyleModPlugin().name !== "xtyle-mod") throw new Error("@xtyle/core/esbuild did not export the mod plugin");

const ids = bundledAlgorithms();
if (!ids.includes("xtyle-default")) throw new Error("bundledAlgorithms() omits xtyle-default: " + ids.join(","));
if (ids.length < 5) throw new Error("bundledAlgorithms() reported only " + ids.join(","));

const register = derive(await resolveAlgorithm("xtyle-default"), {});
if (!Object.keys(register).length) throw new Error("derive produced an empty register");

const leanRegister = leanDerive(getAlgorithm("xtyle-default"), {});
if (JSON.stringify(leanRegister) !== JSON.stringify(register)) {
  throw new Error("@xtyle/core/derive derived a different register than the main entry");
}

const parsed = resolveIconMark("demo--letter-a-x-20-y-6-s85-c5-o2cb---f0-Sigmar");
if (!parsed) throw new Error("resolveIconMark returned null for the generated mark");
const svg = composeIconThemed(parsed.composition, { register, scheme: "skittles", part: "icon" });
if (!svg.includes("<svg")) throw new Error("the baked icon mark is not an svg");

// The metrics helpers reach the same seam whenever the scheme is a *named* palette rather than an
// array, which is the default for every chart component.
const colors = seriesPalette("skittles", 4, register, {});
if (colors.length !== 4) throw new Error("seriesPalette did not resolve against the derived register");

for (const id of ids) {
  if ((await resolveAlgorithm(id)).id !== id) throw new Error("resolveAlgorithm returned the wrong id for " + id);
}

// The CDN twin is the one export with no filesystem at all, so a packaged install is the only place
// its promise can be checked. Resolved with an injected fetch: what is under test is the exports map
// and the URL grammar, not the network.
const base = packBaseUrl({ raw: "@demo/pack", kind: "npm", target: "@demo/pack" });
if (base !== PACK_CDN + "/npm/@demo/pack/") throw new Error("packBaseUrl did not map an npm reference onto the CDN: " + base);

const served = {
  [base + "package.json"]: JSON.stringify({ name: "@demo/pack", xtyle: { algorithms: [{ name: "a", entry: "a" }] } }),
};
const remote = await fetchPack("@demo/pack", {
  fetch: async (url) => {
    const body = served[String(url)];
    return body === undefined ? new Response("", { status: 404 }) : new Response(body, { status: 200 });
  },
});
if (remote.pack.algorithms[0]?.name !== "a") throw new Error("fetchPack did not read the pack's declared algorithm");

// The disk twin cannot work here and is not supposed to. What it owes the caller is an error that
// names the path that does work — that is the whole trap this check exists to keep shut.
await resolveInstalledAlgorithm("xtyle-default").then(
  () => { throw new Error("@xtyle/core/host resolved without an algorithms/ directory; it is the disk twin and should not"); },
  (err) => {
    if (!err.message.includes("@xtyle/core/algorithms")) {
      throw new Error("the disk twin's error does not point at the filesystem-free path: " + err.message);
    }
  },
);

// The old export name is a compatibility promise to anyone already on it, and only a real install can
// prove it survived the build and the exports map rather than merely existing in source.
if (deprecatedAlias !== resolveInstalledAlgorithm) {
  throw new Error("the deprecated resolveAlgorithm alias is missing or is not the same function");
}

console.log("packaged resolution OK — " + ids.length + " algorithms, icon mark baked, disk twin errors correctly");
`,
	);

	console.log("resolving + baking from the installed package");
	process.stdout.write(run("node", ["probe.mjs"], project));

	console.log("running the installed CLI, which has no algorithms/ directory to find");
	const cli = join(project, "node_modules", "@xtyle", "core", "dist", "cli.js");
	const listed = run("node", [cli, "list"], project).trim().split(/\r?\n/);
	if (!listed.includes("xtyle-default") || listed.length < 5) {
		throw new Error("the installed CLI lists " + (listed.join(", ") || "no algorithms"));
	}
	const css = run("node", [cli, "derive", "--format", "css"], project);
	if (!css.includes("--bg-0:")) throw new Error("the installed CLI's derive emitted no register:\n" + css.slice(0, 200));
	for (const id of listed) {
		const themed = run("node", [cli, "derive", "-a", id, "--format", "json"], project);
		if (!JSON.parse(themed)["--accent"]) throw new Error("the installed CLI could not derive " + id);
	}
	console.log("installed CLI OK — " + listed.length + " algorithms listed and derived");
	console.log("check-packaged-resolution: PASS");
} catch (err) {
	failed = true;
	console.error("check-packaged-resolution: FAIL");
	console.error(err.stdout ?? "");
	console.error(err.stderr ?? err.message);
} finally {
	rmSync(scratch, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);
