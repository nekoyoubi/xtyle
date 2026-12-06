# Godot

`xtyle derive --format godot` writes a Godot 4 `Theme` resource (`.tres`) from a derived register.
`godotTheme(register)` returns the same theme as data. Use that to build a `Theme` at runtime, or to
write the resource some other way.

## What the theme carries

- **Godot's own Controls, skinned.** Each one reads the tokens its xtyle counterpart reads:
  - `Button` is the solid accent button. Hover and press are the state washes flattened over the
    fill, and focus is the ring.
  - `OptionButton`, `LineEdit` and `TextEdit` are fields.
  - `Panel` and `PanelContainer` are panels. `PopupPanel`, `PopupMenu`, `TooltipPanel` and
    `AcceptDialog` are overlay surfaces with the second elevation's shadow.
  - `CheckBox`, `CheckButton` and `MenuButton` draw nothing until hovered.
  - `ProgressBar`, the sliders, the scroll bars, the tabs, `ItemList`, `Tree` and the separators
    are covered too.
- **Quieter buttons as variations.** Set a `Button`'s `theme_type_variation` to `ButtonOutline`,
  `ButtonGhost`, `ButtonSubtle` or `ButtonLink` for xtyle's matching variant in the accent tone.
  Each keeps the filled button's box, so a row mixing them lines up. Godot's own `FlatButton` is
  the ghost.
- **Its own icons.** `CheckBox`'s check and radio icons and the sliders' thumbs are drawn from the
  tokens into small `ImageTexture`s, the way xtyle's checkbox, radio and slider draw them. Godot's
  default icons are white, which disappears on a light scheme. The option button's arrow and a
  button's icon take the text color.
- **Three label variations.** `HeaderLarge`, `HeaderMedium` and `HeaderSmall` (Godot's own
  variation names) use the display font at `--text-3xl`, `--text-2xl` and `--text-xl`.
- **The font stacks as `SystemFont`s.** The named families come first, in order. `system-ui` and
  its kin become `sans-serif`, `ui-monospace` becomes `monospace`, and the generic families go last.
- **The theme's own faces, ahead of the stack.** See [Fonts](#fonts).
- **The theme's frames,** sliced ones as `StyleBoxTexture`s on the items their `skins` name, procedural ones as `xtyle_frames` metadata. See [Frames](#frames).
- **Every token as typed metadata,** keyed by its name without the leading `--`:

| metadata | holds |
|---|---|
| `xtyle_colors` | each color token as a `Color` |
| `xtyle_numbers` | each single-number token as a `float`: lengths in pixels (`rem` at 16, or `remPixels`), durations in seconds, anything unitless as written |
| `xtyle_curves` | each `cubic-bezier` token as a `PackedFloat32Array` of its four control values |
| `xtyle_strings` | every other token as written, such as `--scheme` or a multi-layer shadow |
| `xtyle_frames` | each procedural frame by name: its `kind` and resolved parameters (see [Procedural frames](#procedural-frames)); written only when the theme has one |

A game reads a token by name with `theme.get_meta("xtyle_colors")["accent"]`, so a surface that
draws for itself (a map, a minimap, a health bar) follows the theme the same way a `Button` does.

## From a theme file

`xtyle derive --theme <file> --format godot` derives the file's recipe and carries its `fonts` and
`frames` into the resource. `--theme` also takes the name of a theme an installed pack declares.

By default every file the theme names is read off disk, resolved against the theme file, and
written into the `.tres`, so the resource works on its own. Pass `--res-root res://ui/theme/` to
reference font and raster files at that path in the Godot project instead, and copy them there.
SVG art is always written inline, because a frame's `tint` is baked into the drawing.

From code, pass the same inputs to the emitter or to `godotTheme`:

```ts
emit(register, "godot", { fonts: theme.fonts, frames: theme.frames, resRoot: "res://ui/theme/" });
```

There, a `data:` source or raw SVG markup is written inline, a relative path becomes a `res://`
reference under `resRoot`, and a remote URL is skipped.

## Fonts

For each font the theme uses (`--font-sans` at the normal and medium weights, `--font-display`,
`--font-mono`), the emitter looks for a face in the theme's `fonts` whose `family` that font names.
The first family in the stack with a usable face wins, and among that family's faces the one whose
`weight` is closest. A usable face has a `data:` source or a relative one; a `local()` source and a
remote URL are passed over for the next source in its `src` list.

A matched font becomes a `FontVariation` whose `base_font` is the face's `FontFile` and whose
`fallbacks` is the `SystemFont` stack, so a glyph the face lacks still draws. A face whose `weight`
is a range (`"100 900"`) is variable, and the font's weight is set on its `wght` axis. A font with
no matching face stays a plain `SystemFont`.

## Frames

A theme's `frames` are keyed by name, each a kind and its parameters (see [`frames.md`](frames.md)). The
same field drives the web components and the Godot theme, and it is a superset of a theme pack's
`frames.json`, so a pack's file emits unchanged.

### Sliced frames

A `slice` frame (any entry with a `src` and no `kind`) becomes a `StyleBoxTexture` on each theme item its
`skins` name, each `"Type/item"`. A type the theme doesn't otherwise carry is added. A frame with no
`skins` writes no style box; it is still worn on the web by its `targets` or by name.

| field | meaning | Godot |
|---|---|---|
| `src` | raw SVG markup, a `data:` URI, or a path relative to the theme file | `DPITexture` for SVG, `PortableCompressedTexture2D` for PNG, JPEG and WebP, or an `ext_resource` |
| `slice` | the four cuts in the art's own pixels or as percentages: a number, four numbers (top, right, bottom, left), or a CSS-style string (`"30"`, `"8 20"`) | `texture_margin_*` |
| `repeat` | `stretch` (default), `repeat`, `round`, or `space`, or two for across and down (`"stretch repeat"`) | `axis_stretch_horizontal`, `axis_stretch_vertical`: stretch, tile, tile fit (for both `round` and `space`) |
| `fill` | draw the center patch (default `false`) | `draw_center` |
| `tint` | a color or token (`accent`, `var(--accent)`) SVG art is recolored to, keeping its alpha | baked into the SVG |
| `inset` | padding that holds content clear of the art; left out, the slice | `content_margin_*` |
| `outset` | how far the art reaches past the box | `expand_margin_*` |

`width` (how thick the web draws the edges) has no Godot counterpart and is left out. The corners draw at
the art's own pixel size on both sides. Raster art is drawn as it is, since only SVG can be recolored.

```json
"frames": {
  "button":       { "src": "frames/bevel.svg", "slice": "17", "inset": "8 20", "fill": true, "tint": "accent", "skins": ["Button/normal", "OptionButton/normal"], "targets": ["button"] },
  "button_hover": { "src": "frames/bevel.svg", "slice": "17", "inset": "8 20", "fill": true, "tint": "accent-hover", "skins": ["Button/hover", "OptionButton/hover"], "targets": ["button:hover"] },
  "panel":        { "src": "frames/panel.png", "slice": 12, "repeat": "round", "outset": 4, "fill": true, "skins": ["PanelContainer/panel"], "targets": ["panel"] }
}
```

### Procedural frames

A procedural kind (`titled`, `plate`, `brackets`, or one a mod registers) is drawn for each panel's box,
so it can't be a style box. The emitter writes each one into the theme's `xtyle_frames` metadata instead,
keyed by the frame's name:

```
metadata/xtyle_frames = {
"titled": {
"kind": "titled",
"chamfer": 10.0,
"tabHeight": 26.0,
"line": "#5efdf7",
"tab": "#ff5dcc",
"tabStyle": "striped",
...
}
}
```

Each entry is the frame's `kind` and **every** parameter the kind declares, resolved: a value the frame
leaves out takes the kind's default, a number is clamped to its range, and a color (a token or a CSS
color) is written as `#rrggbb`, or `#rrggbbaa` when it has alpha. The keys are the parameters' own
camelCase names, so a game-side drawer that takes those names draws a titled frame with
`frame.configure(theme.get_meta("xtyle_frames")["titled"])` and nothing to translate. A drawer should
ignore keys it doesn't know (`kind`, `shade`, `shadeAlpha`).

| kind | keys |
|---|---|
| `titled` | `chamfer`, `tabHeight`, `gap`, `tabPadding`, `nudge`, `inset`, `padding`, `line`, `lineWidth`, `glowSize`, `glowStrength`, `fill`, `fillAlpha`, `scanlines`, `shade`, `shadeAlpha`, `tab`, `tabText`, `tabStyle`, `notch` |
| `plate` | `chamfer`, `corners`, `inset`, `padding`, `gap`, `line`, `lineWidth`, `glowSize`, `glowStrength`, `fill`, `fillAlpha`, `scanlines`, `shade`, `shadeAlpha` |
| `brackets` | `length`, `inset`, `padding`, `gap`, `line`, `lineWidth`, `glowSize`, `glowStrength`, `fill`, `fillAlpha`, `scanlines`, `shade`, `shadeAlpha` |

A frame's `targets` and `skins` are not carried: a procedural frame has no style box to route, and which
panels wear it is the game's call. A frame whose kind isn't registered where the theme is emitted is left
out.

## Applying it

Set it as the project theme (`gui/theme/custom`) or on any `Control` or `Window`. Godot looks up a
Control's class first and then the classes it inherits from, so a `Button` subclass with no entries
of its own reads `Button`'s.
