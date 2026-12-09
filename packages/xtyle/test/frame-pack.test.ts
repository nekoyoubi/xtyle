import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { buildThemeFile, derive, drawFrame, emit, frameBox, frameSkin, getFrameKind, godotTheme, parseThemeFile, serializeThemeFile, type ThemeFrames } from "../src/index.js";
import { xtyleDefault } from "../src/batteries.js";
import { inlineThemeAssets } from "../src/host/inline-assets.js";
import { frameForTarget, frameInState, getFrame, listFrames, registerFrames, themeFrameKind, unregisterFrames } from "../src/frames/theme.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixture = resolve(here, "fixtures/theme-pack/frames.json");

const register = derive(xtyleDefault, { constraints: { "--bg-0": "#141820", "--accent": "#3d7aff" } });

const stub = (size: number): string =>
	`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><path fill="#7a8899" d="M2 2h${size - 4}v${size - 4}H2z"/></svg>`;

function block(tres: string, id: string): string {
	return new RegExp(`id="${id}"\\]\\n([\\s\\S]*?)\\n\\n`).exec(tres)?.[1] ?? "";
}

describe("a theme pack's frames.json loads unchanged", () => {
	const dir = mkdtempSync(join(tmpdir(), "xtyle-theme-pack-"));
	afterAll(() => rmSync(dir, { recursive: true, force: true }));
	copyFileSync(fixture, join(dir, "frames.json"));
	for (const [name, size] of [["panel", 69], ["alert", 69], ["button", 43], ["button_hover", 43], ["button_pressed", 43], ["button_focus", 43]] as const) {
		writeFileSync(join(dir, `${name}.svg`), stub(size));
	}
	const pack = JSON.parse(readFileSync(join(dir, "frames.json"), "utf8")) as { frames: ThemeFrames };
	const frames = inlineThemeAssets({ frames: pack.frames }, join(dir, "frames.json")).frames!;

	it("reads each entry's kind: sliced art by its src, a procedural frame by name", () => {
		expect(Object.fromEntries(Object.entries(pack.frames).map(([name, frame]) => [name, themeFrameKind(frame)]))).toEqual({
			panel: "slice",
			grouped: "shape",
			alert: "slice",
			button: "slice",
			button_hover: "slice",
			button_pressed: "slice",
			button_focus: "slice",
		});
	});

	it("emits each sliced frame as a StyleBoxTexture on the Godot items its skins name, cut as the pack declares it", () => {
		const tres = emit(register, "godot", { frames });
		for (const skin of ["Button/normal", "Button/disabled", "OptionButton/normal", "Button/hover", "OptionButton/hover", "Button/hover_pressed", "Button/focus", "PanelContainer/panel"]) {
			const [type, item] = skin.split("/");
			expect(tres, skin).toContain(`${type}/styles/${item} = SubResource("StyleBoxTexture_${type}_${item}")`);
		}
		const hover = block(tres, "StyleBoxTexture_Button_hover");
		expect([...hover.matchAll(/texture_margin_(\w+) = ([\d.]+)/g)].map(([, side, value]) => `${side}=${value}`)).toEqual(["left=17.0", "top=17.0", "right=17.0", "bottom=17.0"]);
		expect([...hover.matchAll(/content_margin_(\w+) = ([\d.]+)/g)].map(([, side, value]) => `${side}=${value}`)).toEqual(["left=20.0", "top=8.0", "right=20.0", "bottom=8.0"]);
		expect(hover).toContain("expand_margin_left = 10.0");
		expect(hover, "`stretch repeat` stretches across and tiles down").not.toContain("axis_stretch_horizontal");
		expect(hover).toContain("axis_stretch_vertical = 1");
		expect(hover).not.toContain("draw_center = false");
		expect(tres, "a frame with no skins skins nothing").not.toContain("alert");
	});

	it("draws the procedural frame from the pack's own keys", () => {
		const drawn = drawFrame("shape", frameBox(300, 180, { titleWidth: 48, titleHeight: 16 }), pack.frames.grouped!)!;
		expect(drawn.issues).toEqual([]);
		expect(drawn.params).toMatchObject({ corners: "cut", size: 10, lineWidth: 2, line: "#7a8899", fill: "#1f2630", fillAlpha: 0.9, headingStyle: "legend", headingColor: "#e8eef5", padding: 12 });
		expect(drawn.drawing.title).toMatchObject({ x: 12, width: 48 + 16, color: "#e8eef5" });
	});

	it("carries the procedural frame to Godot as metadata in the kind's own keys, lengths in pixels", () => {
		const theme = godotTheme(register, { frames });
		expect(Object.keys(theme.frames)).toEqual(["grouped"]);
		const grouped = theme.frames.grouped!;
		expect(Object.keys(grouped.params)).toEqual(getFrameKind("shape")!.params.map((param) => param.name));
		expect(grouped.params).toMatchObject({ line: "#7a8899", fill: "#1f2630", headingColor: "#e8eef5", headingStyle: "legend", size: 10, lineWidth: 2, padding: 12, headingPadding: 8 });
		const tres = emit(register, "godot", { frames });
		const meta = /metadata\/xtyle_frames = (\{[\s\S]*?\n\}\n\})/.exec(tres)?.[1] ?? "";
		expect(meta).toContain('"grouped": {\n"kind": "shape",\n"corners": "cut",\n"size": 10.0,');
		expect(meta).toContain('"line": "#7a8899"');
		expect(meta).toContain('"headingStyle": "legend"');
	});

	it("resolves a procedural frame's tokens against the register, and carries a kind it doesn't know as written", () => {
		const theme = godotTheme(register, {
			frames: {
				outlined: { kind: "shape", line: "accent", fill: "--bg-1", size: "radius-md" },
				ribbon: { kind: "ribbon", color: "accent", "fold-width": "space-2", style: "folded", count: 3, states: { hover: { color: "accent-2" } } },
			},
		});
		expect(theme.frames.outlined?.params.line).toBe(register["--accent"]);
		expect(theme.frames.outlined?.params.fill).toBe(register["--bg-1"]);
		expect(theme.frames.outlined?.params.size).toBe(4);
		expect(theme.frames.ribbon).toEqual({ kind: "ribbon", params: { color: register["--accent"], foldWidth: 8, style: "folded", count: 3 }, integers: [] });
		expect(emit(register, "godot")).not.toContain("xtyle_frames");
	});

	it("lets every web wearer take a sliced frame by name", () => {
		const css = frameSkin(frames, { tokens: register });
		expect(css).toMatch(/xtyle-panel\[frame="alert"\] \.xtyle-panel/);
		expect(css).toMatch(/:host\(\[frame="button_hover"\]\) \.xtyle-button/);
		expect(css).toMatch(/border-image-repeat: stretch repeat/);
		expect(css).toMatch(/border-image-outset: 10px 10px 10px 10px/);
		expect(css).not.toMatch(/\[frame="grouped"\]/);
	});

	it("round-trips through a theme file", () => {
		const file = buildThemeFile({ meta: { name: "pack" }, recipe: { algorithm: "xtyle-default" }, register, frames: pack.frames });
		expect(parseThemeFile(serializeThemeFile(file))?.frames).toEqual(pack.frames);
	});
});

describe("registered frames", () => {
	afterEach(() => {
		unregisterFrames("theme-a");
		unregisterFrames("theme-b");
	});

	it("are last-wins on the name, and an owner's registration restores what it displaced", () => {
		registerFrames({ outlined: { kind: "shape", size: 4 } }, { owner: "theme-a" });
		registerFrames({ outlined: { kind: "shape", edge: "corners", length: 9 } }, { owner: "theme-b" });
		expect(getFrame("outlined")).toMatchObject({ kind: "shape", params: { edge: "corners", length: 9 } });
		unregisterFrames("theme-b");
		expect(getFrame("outlined")).toMatchObject({ kind: "shape", params: { size: 4 } });
		unregisterFrames("theme-a");
		expect(getFrame("outlined")).toBeNull();
	});

	it("answer the frame a target names, the last registered winning", () => {
		registerFrames({ a: { kind: "shape", targets: ["panel"] }, b: { kind: "shape", headingStyle: "legend", targets: ["panel", "dialog"] } }, { owner: "theme-a" });
		expect(frameForTarget("panel")?.name).toBe("b");
		expect(frameForTarget("dialog")?.params.headingStyle).toBe("legend");
		expect(frameForTarget("card")).toBeNull();
	});

	it("resolve a state to another frame, or to parameters laid over the frame", () => {
		registerFrames({ key: { kind: "shape", line: "line", states: { hover: "key_hover", pressed: { line: "accent" } } }, key_hover: { kind: "shape", line: "accent-2" } }, { owner: "theme-a" });
		const key = getFrame("key")!;
		expect(frameInState(key, "hover")?.params.line).toBe("accent-2");
		expect(frameInState(key, "pressed")?.params).toEqual({ line: "accent" });
		expect(frameInState(key, "focus")).toBeNull();
	});

	it("resolve a relative src against the theme's base and keep inline art", () => {
		registerFrames({ art: { src: "frames/a.svg", slice: 4 }, inline: { src: "<svg></svg>" } }, { owner: "theme-a", base: "https://themes.example/pack/theme.json" });
		expect(getFrame("art")?.params.src).toBe("https://themes.example/pack/frames/a.svg");
		expect(getFrame("inline")?.params.src).toBe("<svg></svg>");
		expect(listFrames().map(({ name }) => name)).toEqual(["art", "inline"]);
	});
});
