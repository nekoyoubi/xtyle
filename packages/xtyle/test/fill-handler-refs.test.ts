// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "../src/elements/date-picker.js";
import { loadFill, type FillManifest } from "../src/elements/fragment-host.js";

function datePickerMod(name: string, handlers: string[]): { manifest: FillManifest; fragmentSources: Record<string, string> } {
	return {
		manifest: {
			$schema: "https://xript.dev/schema/mod-manifest/v0.11.json",
			xript: "0.11",
			name,
			version: "0.0.1",
			title: name,
			description: "A test mod naming date-picker handlers.",
			capabilities: ["xtyle.component.date-picker"],
			entry: { script: "mod.js", format: "script" },
			fills: {
				"component.date-picker": [
					{
						id: "date-picker",
						format: "application/x-xtyle+html",
						source: "date-picker.html",
						handlers: handlers.map((handler) => ({ selector: ".xtyle-datepicker__input", on: "change", handler })),
					},
				],
			},
		} as unknown as FillManifest,
		fragmentSources: {
			"date-picker.html": '<div class="xtyle-datepicker" data-root></div>\n',
			"mod.js": `"use strict";\nhooks.fragment.mount("date-picker", (b, ops) => { ops.setAttr("[data-root]", "class", "xtyle-datepicker"); });\n`,
		},
	};
}

afterEach(() => vi.restoreAllMocks());

describe("fill handler references", () => {
	it("accepts an override that keeps the built-in's handler names", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const mod = datePickerMod("test-handler-refs-reuse", ["date-picker__commit", "date-picker__inputKeydown"]);
		await loadFill(mod.manifest, mod.fragmentSources);
		expect(warn.mock.calls.flat().join(" ")).not.toContain("test-handler-refs-reuse");
	});

	it("names a handler no loaded fill registers", async () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const mod = datePickerMod("test-handler-refs-dangling", ["date-picker__commit", "neverRegistered"]);
		await loadFill(mod.manifest, mod.fragmentSources);
		const messages = warn.mock.calls.flat().join(" ");
		expect(messages).toContain('"test-handler-refs-dangling"');
		expect(messages).toContain("neverRegistered");
		expect(messages).not.toContain("date-picker__commit");
	});
});
