import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { buildThemeFile, derive, drawFrame, emit, frameBox, frameSkin, godotTheme, parseThemeFile, serializeThemeFile, type ThemeFrames } from "../src/index.js";
import { xtyleDefault } from "../src/batteries.js";
import { inlineThemeAssets } from "../src/host/inline-assets.js";
import { frameForTarget, frameInState, getFrame, listFrames, registerFrames, themeFrameKind, unregisterFrames } from "../src/frames/theme.js";

const here = dirname(fileURLToPath(import.meta.url));
const fixture = resolve(here, "fixtures/neon-pack/frames.json");
const TITLED_DRAWER_KEYS = ["chamfer", "tab_height", "tab_padding", "gap", "nudge", "inset", "padding", "line_width", "scanlines", "fill_alpha", "glow_size", "glow_strength", "line", "fill", "tab", "tab_text", "notch", "tab_style"];

const register = derive(xtyleDefault, { constraints: { "--bg-0": "#140f22", "--accent": "#ff5dcc" } });

const stub = (size: number): string =>
	`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><path fill="#5efdf7" d="M2 2h${size - 4}v${size - 4}H2z"/></svg>`;

function block(tres: string, id: string): string {
	return new RegExp(`id="${id}"\\]\\n([\\s\\S]*?)\\n\\n`).exec(tres)?.[1] ?? "";
}

describe("a theme pack's frames.json loads unchanged", () => {
	const dir = mkdtempSync(join(tmpdir(), "xtyle-neon-pack-"));
	afterAll(() => rmSync(dir, { recursive: true, force: true }));
	copyFileSync(fixture, join(dir, "frames.json"));
	for (const [name, size] of [["panel", 69], ["hostile", 69], ["button", 43], ["button_hover", 43], ["button_pressed", 43], ["button_focus", 43]] as const) {
		writeFileSync(join(dir, `${name}.svg`), stub(size));
	}
	const pack = JSON.parse(readFileSync(join(dir, "frames.json"), "utf8")) as { frames: ThemeFrames };
	const frames = inlineThemeAssets({ frames: pack.frames }, join(dir, "frames.json")).frames!;

	it("reads each entry's kind: sliced art by its src, the titled frame by name", () => {
		expect(Object.fromEntries(Object.entries(pack.frames).map(([name, frame]) => [name, themeFrameKind(frame)]))).toEqual({
			panel: "slice",
			titled: "titled",
			hostile: "slice",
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
		expect(tres, "a frame with no skins skins nothing").not.toContain("hostile");
	});

	it("draws the titled frame from the pack's own keys", () => {
		const drawn = drawFrame("titled", frameBox(300, 180, { titleWidth: 48 }), pack.frames.titled!)!;
		expect(drawn.issues).toEqual([]);
		expect(drawn.params).toMatchObject({ chamfer: 10, tabHeight: 26, gap: 6, nudge: 8, inset: 4, lineWidth: 2, scanlines: 3, line: "#5efdf7", fill: "#463c5e", fillAlpha: 0.88, tab: "#ff5dcc", tabStyle: "striped", tabText: "#ffffff", notch: "#4593a5", glowSize: 5, glowStrength: 0.7 });
		expect(drawn.drawing.title).toMatchObject({ x: 0, width: 48 + 12 + 8, color: "#ffffff" });
	});

	it("carries the titled frame to Godot as metadata in a titled-frame drawer's keys", () => {
		const theme = godotTheme(register, { frames });
		expect(Object.keys(theme.frames)).toEqual(["titled"]);
		const titled = theme.frames.titled!;
		const snake = Object.keys(titled.params).map((key) => key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`));
		for (const key of TITLED_DRAWER_KEYS) expect(snake, key).toContain(key);
		expect(titled.params).toMatchObject({ line: "#5efdf7", fill: "#463c5e", tab: "#ff5dcc", tabText: "#ffffff", notch: "#4593a5", tabStyle: "striped", glowSize: 5, tabPadding: 6, padding: 12 });
		const tres = emit(register, "godot", { frames });
		const meta = /metadata\/xtyle_frames = (\{[\s\S]*?\n\}\n\})/.exec(tres)?.[1] ?? "";
		expect(meta).toContain('"titled": {\n"kind": "titled",\n"chamfer": 10.0,');
		expect(meta).toContain('"scanlines": 3,');
		expect(meta).toContain('"line": "#5efdf7"');
		expect(meta).toContain('"tabStyle": "striped"');
	});

	it("resolves a procedural frame's tokens to colors against the register", () => {
		const theme = godotTheme(register, { frames: { hud: { kind: "plate", line: "accent", fill: "--bg-1", shade: "scrim" }, nope: { kind: "nonesuch" } } });
		expect(theme.frames.hud?.params.line).toBe(register["--accent"]);
		expect(theme.frames.hud?.params.fill).toBe(register["--bg-1"]);
		expect(theme.frames.hud?.params.shade).toMatch(/^#000000[0-9a-f]{2}$/);
		expect(theme.frames.nope, "a kind not registered where the theme is emitted is left out").toBeUndefined();
		expect(emit(register, "godot")).not.toContain("xtyle_frames");
	});

	it("lets every web wearer take a sliced frame by name", () => {
		const css = frameSkin(frames, { tokens: register });
		expect(css).toMatch(/xtyle-panel\[frame="hostile"\] \.xtyle-panel/);
		expect(css).toMatch(/:host\(\[frame="button_hover"\]\) \.xtyle-button/);
		expect(css).toMatch(/border-image-repeat: stretch repeat/);
		expect(css).toMatch(/border-image-outset: 10px 10px 10px 10px/);
		expect(css).not.toMatch(/\[frame="titled"\]/);
	});

	it("round-trips through a theme file", () => {
		const file = buildThemeFile({ meta: { name: "neon" }, recipe: { algorithm: "xtyle-default" }, register, frames: pack.frames });
		expect(parseThemeFile(serializeThemeFile(file))?.frames).toEqual(pack.frames);
	});
});

describe("registered frames", () => {
	afterEach(() => {
		unregisterFrames("theme-a");
		unregisterFrames("theme-b");
	});

	it("are last-wins on the name, and an owner's registration restores what it displaced", () => {
		registerFrames({ hud: { kind: "plate", chamfer: 4 } }, { owner: "theme-a" });
		registerFrames({ hud: { kind: "brackets", length: 9 } }, { owner: "theme-b" });
		expect(getFrame("hud")).toMatchObject({ kind: "brackets", params: { length: 9 } });
		unregisterFrames("theme-b");
		expect(getFrame("hud")).toMatchObject({ kind: "plate", params: { chamfer: 4 } });
		unregisterFrames("theme-a");
		expect(getFrame("hud")).toBeNull();
	});

	it("answer the frame a target names, the last registered winning", () => {
		registerFrames({ a: { kind: "plate", targets: ["panel"] }, b: { kind: "titled", targets: ["panel", "dialog"] } }, { owner: "theme-a" });
		expect(frameForTarget("panel")?.name).toBe("b");
		expect(frameForTarget("dialog")?.kind).toBe("titled");
		expect(frameForTarget("card")).toBeNull();
	});

	it("resolve a state to another frame, or to parameters laid over the frame", () => {
		registerFrames({ hud: { kind: "plate", line: "line", states: { hover: "hud_hover", pressed: { line: "accent" } } }, hud_hover: { kind: "plate", line: "accent-2" } }, { owner: "theme-a" });
		const hud = getFrame("hud")!;
		expect(frameInState(hud, "hover")?.params.line).toBe("accent-2");
		expect(frameInState(hud, "pressed")?.params).toEqual({ line: "accent" });
		expect(frameInState(hud, "focus")).toBeNull();
	});

	it("resolve a relative src against the theme's base and keep inline art", () => {
		registerFrames({ art: { src: "frames/a.svg", slice: 4 }, inline: { src: "<svg></svg>" } }, { owner: "theme-a", base: "https://themes.example/neon/theme.json" });
		expect(getFrame("art")?.params.src).toBe("https://themes.example/neon/frames/a.svg");
		expect(getFrame("inline")?.params.src).toBe("<svg></svg>");
		expect(listFrames().map(({ name }) => name)).toEqual(["art", "inline"]);
	});
});
