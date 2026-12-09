// @vitest-environment happy-dom
import { build } from "esbuild";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { SCHEME_CHANGE_EVENT, documentScheme, setDocumentScheme, wireSchemeToggles } from "../src/scheme.js";

const SRC_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const STANDALONE_CEILING_BYTES = 4 * 1024;

const root = document.documentElement;
let unwire: (() => void) | null = null;

afterEach(() => {
	unwire?.();
	unwire = null;
	document.body.innerHTML = "";
	root.removeAttribute("data-scheme");
	root.removeAttribute("data-effective-scheme");
	localStorage.clear();
});

function serverRenderedToggle(attrs = ""): HTMLButtonElement {
	document.body.innerHTML = `<xtyle-scheme-toggle class="xtyle-scheme-toggle xtyle-scheme-toggle--auto"${attrs}><xtyle-button icon-only><button type="button">x</button></xtyle-button></xtyle-scheme-toggle>`;
	return document.querySelector("button") as HTMLButtonElement;
}

describe("documentScheme", () => {
	it("reads the scheme the page renders over the one that was asked for", () => {
		root.setAttribute("data-scheme", "light");
		root.setAttribute("data-effective-scheme", "dark");
		expect(documentScheme()).toBe("dark");
	});

	it("falls back to the request, then to dark", () => {
		expect(documentScheme()).toBe("dark");
		root.setAttribute("data-scheme", "light");
		expect(documentScheme()).toBe("light");
	});
});

describe("setDocumentScheme", () => {
	it("drives the root, publishes the effective scheme, persists, and announces", () => {
		let heard: string | null = null;
		document.addEventListener(SCHEME_CHANGE_EVENT, (e) => (heard = (e as CustomEvent<{ scheme: string }>).detail.scheme), { once: true });
		setDocumentScheme("light");
		expect(root.getAttribute("data-scheme")).toBe("light");
		expect(root.getAttribute("data-effective-scheme")).toBe("light");
		expect(localStorage.getItem("xtyle.scheme")).toBe("light");
		expect(heard).toBe("light");
		setDocumentScheme("dark", { storageKey: "site.scheme" });
		expect(root.hasAttribute("data-scheme")).toBe(false);
		expect(localStorage.getItem("site.scheme")).toBe("dark");
	});
});

describe("wireSchemeToggles", () => {
	it("flips a server-rendered toggle with no element runtime, both ways", () => {
		const button = serverRenderedToggle();
		unwire = wireSchemeToggles();
		button.click();
		expect(root.getAttribute("data-scheme")).toBe("light");
		button.click();
		expect(root.hasAttribute("data-scheme")).toBe(false);
		expect(root.getAttribute("data-effective-scheme")).toBe("dark");
	});

	it("fires the change from the toggle and honors its storage key", () => {
		const button = serverRenderedToggle(` storage-key="site.scheme"`);
		const toggle = document.querySelector("xtyle-scheme-toggle") as HTMLElement;
		let heard: string | null = null;
		toggle.addEventListener(SCHEME_CHANGE_EVENT, (e) => (heard = (e as CustomEvent<{ scheme: string }>).detail.scheme));
		unwire = wireSchemeToggles();
		button.click();
		expect(heard).toBe("light");
		expect(localStorage.getItem("site.scheme")).toBe("light");
	});

	it("drives an owning theme scope instead of the document", () => {
		document.body.innerHTML = `<xtyle-theme-scope><xtyle-scheme-toggle><button type="button">x</button></xtyle-scheme-toggle></xtyle-theme-scope>`;
		let flipped = 0;
		(document.querySelector("xtyle-theme-scope") as HTMLElement & { toggleScheme(): void }).toggleScheme = () => flipped++;
		unwire = wireSchemeToggles();
		(document.querySelector("button") as HTMLButtonElement).click();
		expect(flipped).toBe(1);
		expect(root.hasAttribute("data-scheme")).toBe(false);
	});

	it("stops listening once unwired", () => {
		const button = serverRenderedToggle();
		wireSchemeToggles()();
		button.click();
		expect(root.hasAttribute("data-scheme")).toBe(false);
	});

	it("bundles to a few kilobytes, with nothing of the element runtime or the sandbox", async () => {
		const result = await build({
			entryPoints: [join(SRC_DIR, "scheme.ts")],
			bundle: true,
			minify: true,
			format: "esm",
			write: false,
			metafile: true,
			logLevel: "silent",
		});
		const bytes = result.outputFiles[0]?.contents.byteLength ?? Infinity;
		expect(bytes).toBeLessThan(STANDALONE_CEILING_BYTES);
		expect(Object.keys(result.metafile.inputs).map((path) => path.replace(/^.*src\//, "")).sort()).toEqual(["scheme.ts", "static-controllers/shared.ts"]);
	});
});
