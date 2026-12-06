import { describe, expect, it } from "vitest";
import { derive, emit, emitters, godotTheme, registerEmitter } from "../src/index.js";
import { xtyleDefault } from "../src/batteries.js";

const register = derive(xtyleDefault, { constraints: { "--bg-0": "#0f1115", "--accent": "#5b8cff" } });

describe("emit", () => {
	it("emits a :root css block with every token", () => {
		const css = emit(register, "css");
		expect(css.startsWith(":root {")).toBe(true);
		expect(css).toContain("--accent:");
		expect(css.trim().endsWith("}")).toBe(true);
	});

	it("emits a flat json object that round-trips", () => {
		const json = emit(register, "json");
		const parsed = JSON.parse(json);
		expect(parsed["--accent"]).toBe(register["--accent"]);
		expect(Object.values(parsed).every((v) => typeof v === "string")).toBe(true);
	});

	it("lists known emitters and throws on unknown", () => {
		expect(emitters()).toContain("css");
		expect(emitters()).toContain("json");
		expect(() => emit(register, "yaml")).toThrow();
	});

	it("is extensible via registerEmitter", () => {
		registerEmitter("count", (r) => String(Object.keys(r).length));
		expect(emit(register, "count")).toBe(String(Object.keys(register).length));
	});

	it("emits prism css that maps token classes onto the code family", () => {
		const css = emit(register, "prism");
		expect(css).toContain("var(--code-keyword");
		expect(css).toContain(".token.comment");
		expect(css).toContain("var(--code-bg");
	});

	it("emits a Godot theme resource whose every sub-resource it references is declared", () => {
		const tres = emit(register, "godot");
		const declared = [...tres.matchAll(/\[sub_resource type="\w+" id="(\w+)"\]/g)].map((match) => match[1]);
		const referenced = [...tres.matchAll(/SubResource\("(\w+)"\)/g)].map((match) => match[1]);
		expect(tres.startsWith(`[gd_resource type="Theme" load_steps=${declared.length + 1} format=3]`)).toBe(true);
		expect(new Set(declared).size).toBe(declared.length);
		expect(referenced.every((id) => declared.includes(id))).toBe(true);
		expect(tres).toContain('Button/styles/normal = SubResource("StyleBoxFlat_Button_normal")');
		expect(tres).toContain('HeaderLarge/base_type = &"Label"');
		expect(tres).toMatch(/default_font_size = 16\n/);
		expect(tres).not.toMatch(/NaN|undefined/);
		const filled = /\[sub_resource type="StyleBoxFlat" id="StyleBoxFlat_Button_normal"\]\n([\s\S]*?)\n\n/.exec(tres)?.[1] ?? "";
		expect(/border_color = (Color\([^)]*\))/.exec(filled)?.[1], "a transparent border is filled the way CSS paints the background under it").toBe(/bg_color = (Color\([^)]*\))/.exec(filled)?.[1]);
		const tab = /\[sub_resource type="StyleBoxFlat" id="StyleBoxFlat_TabContainer_tab_selected"\]\n([\s\S]*?)\n\n/.exec(tres)?.[1] ?? "";
		expect(tab, "a selected tab is underlined, not boxed").toMatch(/border_width_bottom = \d+/);
		expect(tab).not.toMatch(/border_width_(left|top|right)/);
	});

	it("maps the register onto Godot items the way the components read it", () => {
		const theme = godotTheme(register);
		const hex = (value: readonly number[]): string => `#${value.slice(0, 3).map((n) => Math.round(n * 255).toString(16).padStart(2, "0")).join("")}`;
		const normal = theme.types.Button!.styles!.normal!;
		expect(normal.kind).toBe("flat");
		expect(normal.kind === "flat" && hex(normal.bg)).toBe(register["--accent"]);
		const hover = theme.types.Button!.styles!.hover!;
		expect(hover.kind === "flat" && hex(hover.bg), "the hover wash flattened over the fill").not.toBe(register["--accent"]);
		expect(theme.types.Button!.colors!.font_color).toEqual(theme.colors["accent-fg"]);
		expect(theme.types.HeaderLarge!.fontSizes!.font_size).toBe(Math.round(Number.parseFloat(register["--text-3xl"]!) * 16));
		expect(theme.numbers["space-4"]).toBe(16);
		expect(theme.numbers["duration-fast"]).toBeCloseTo(Number.parseFloat(register["--duration-fast"]!) / 1000);
		expect(theme.curves["ease-standard"]).toHaveLength(4);
		expect(theme.strings.scheme).toBe(register["--scheme"]);
		expect(theme.fonts.mono!.names.at(-1)).toBe("monospace");
		expect(theme.fonts.sans!.names).not.toContain("system-ui");
	});

	it("marks only its own label variations as varying a class, since Godot refuses a built-in class as one", () => {
		const varied = Object.entries(godotTheme(register).types)
			.filter(([, items]) => items.base !== undefined)
			.map(([name]) => name);
		expect(varied.sort()).toEqual(["ButtonGhost", "ButtonLink", "ButtonOutline", "ButtonSubtle", "FlatButton", "HeaderLarge", "HeaderMedium", "HeaderSmall"]);
	});

	it("writes the quieter button variants over the same box, so a row of them sits in line with a filled one", () => {
		const theme = godotTheme(register);
		const solid = theme.types.Button!.styles!.normal!;
		for (const variant of ["ButtonOutline", "ButtonGhost", "ButtonSubtle"]) {
			const normal = theme.types[variant]!.styles!.normal!;
			expect(normal.kind === "flat" && solid.kind === "flat" && [normal.marginX, normal.marginY, normal.borderWidth]).toEqual([solid.kind === "flat" && solid.marginX, solid.kind === "flat" && solid.marginY, solid.kind === "flat" && solid.borderWidth]);
			expect(theme.types[variant]!.colors!.font_color, `${variant} reads the accent's text colour`).toEqual(theme.colors["accent-text"]);
		}
		const ghost = theme.types.ButtonGhost!.styles!;
		expect(ghost.normal!.kind === "flat" && ghost.normal!.bg[3], "a ghost draws nothing at rest").toBe(0);
		expect(ghost.hover!.kind === "flat" && ghost.hover!.bg[3], "and washes on hover").toBeGreaterThan(0);
		const outline = theme.types.ButtonOutline!.styles!.normal!;
		expect(outline.kind === "flat" && outline.borderColor).toEqual(theme.colors.accent);
		const subtle = theme.types.ButtonSubtle!.styles!.normal!;
		expect(subtle.kind === "flat" && subtle.bg).toEqual(theme.colors["accent-bg"]);
	});

	it("draws its own icons, so a light scheme does not get Godot's white ones", () => {
		const light = derive(xtyleDefault, { constraints: { "--bg-0": "#f7f5f0", "--accent": "#2563eb" } });
		const theme = godotTheme(light);
		expect(theme.strings.scheme).toBe("light");
		expect(theme.types.CheckBox!.colors!.checkbox_checked_color, "a drawn icon is not tinted again").toEqual([1, 1, 1, 1]);
		expect(theme.types.CheckBox!.icons!.checked!.fill).toEqual(theme.colors.accent);
		expect(theme.types.CheckBox!.icons!.unchecked!.border).toEqual(theme.colors["line-strong"]);
		expect(theme.types.CheckBox!.icons!.radio_checked!.mark).toBe("dot");
		expect(theme.types.OptionButton!.constants!.modulate_arrow, "the arrow takes the field's text colour").toBe(1);
		const grabber = theme.types.HSlider!.icons!.grabber!;
		expect([grabber.fill, grabber.border, grabber.radius], "the thumb is the page ringed in the accent, round, as the slider draws it").toEqual([theme.colors["bg-0"], theme.colors.accent, grabber.size / 2]);

		const tres = emit(light, "godot");
		expect(tres).toContain('CheckBox/icons/checked = SubResource("ImageTexture_CheckBox_checked")');
		const encoded = /id="Image_CheckBox_checked"\]\ndata = \{\n"data": PackedByteArray\("([^"]+)"\)/.exec(tres)?.[1] ?? "";
		const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
		expect(bytes.length).toBe(grabber.size * grabber.size * 4);
		const pixel = (x: number, y: number): number[] => [...bytes.slice((y * grabber.size + x) * 4, (y * grabber.size + x) * 4 + 4)];
		const byte = (value: number): number => Math.round(value * 255);
		expect(pixel(0, 0)[3], "a rounded corner is clear").toBeLessThan(255);
		expect(pixel(2, grabber.size / 2), "the box is the accent").toEqual([...theme.colors.accent.slice(0, 3).map(byte), 255]);
		const marked = Array.from({ length: grabber.size * grabber.size }, (_, at) => pixel(at % grabber.size, Math.floor(at / grabber.size))).filter(
			(shade) => shade[3] === 255 && shade.slice(0, 3).join() === theme.colors["accent-fg"].slice(0, 3).map(byte).join(),
		);
		expect(marked.length, "the check is drawn in the accent's text colour").toBeGreaterThan(4);
		for (const type of ["Button", "ButtonGhost", "ButtonLink", "MenuButton"]) {
			expect(theme.types[type]!.colors!.icon_normal_color, `${type}'s icon follows its text`).toEqual(theme.types[type]!.colors!.font_color);
		}
	});

	it("reads rem against the pixels a host gives it", () => {
		expect(godotTheme(register, { remPixels: 20 }).numbers["space-4"]).toBe(20);
	});

	it("emits an xterm.js ITheme from the terminal family", () => {
		const theme = JSON.parse(emit(register, "terminal"));
		expect(theme.background).toMatch(/^#[0-9a-f]{6}$/);
		expect(theme.foreground).toMatch(/^#[0-9a-f]{6}$/);
		expect(theme.cursor).toMatch(/^#[0-9a-f]{6}$/);
		expect(theme.cursorAccent).toMatch(/^#[0-9a-f]{6}$/);
		for (const name of ["black", "red", "green", "yellow", "blue", "magenta", "cyan", "white"]) {
			expect(theme[name]).toMatch(/^#[0-9a-f]{6}$/);
			const bright = `bright${name[0]!.toUpperCase()}${name.slice(1)}`;
			expect(theme[bright]).toMatch(/^#[0-9a-f]{6}$/);
		}
	});

	it("emits a valid monaco theme from the code family", () => {
		const theme = JSON.parse(emit(register, "monaco"));
		expect(theme.base).toBe("vs-dark");
		expect(theme.inherit).toBe(true);
		const keyword = theme.rules.find((r: { token: string }) => r.token === "keyword");
		expect(keyword.foreground).toMatch(/^[0-9a-f]{6}$/);
		expect(theme.colors["editor.background"]).toMatch(/^#[0-9a-f]{6}$/);
		expect(theme.colors["editor.selectionBackground"]).toMatch(/^#[0-9a-f]{8}$/);
	});
});
