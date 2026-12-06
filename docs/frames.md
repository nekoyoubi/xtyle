# Frames

A frame is chrome a border can't draw: sliced art that keeps its corners at any size, or a shape that depends on
the box it's in (a chamfered HUD panel whose title tab grows with the title). Frames live in a theme by name, the
components wear them, and the Godot emitter carries them to a game, so a theme pack and its Godot theme agree.

## The schema

A theme's `frames` is keyed by **name**. Each entry names a **kind**, the kind's parameters, and where it's worn:

```json
"frames": {
  "panel":        { "src": "panel.svg", "slice": "30", "outset": "14", "inset": "20", "fill": true, "repeat": "stretch repeat", "skins": ["PanelContainer/panel"] },
  "button_hover": { "src": "button_hover.svg", "slice": "17", "inset": "8 20", "fill": true, "skins": ["Button/hover"], "targets": ["button:hover"] },
  "titled":       { "kind": "titled", "chamfer": 10, "tabHeight": 26, "line": "#5efdf7", "tab": "accent", "tabStyle": "striped", "glowSize": 5, "targets": ["panel", "dialog"] }
}
```

| field | meaning |
|---|---|
| `kind` | The frame kind that draws it. Left out, an entry with a `src` is `slice`. |
| *parameters* | Whatever the kind declares (`src`, `slice`, `chamfer`, `tabHeight`, `line`, …), camelCase. |
| `skins` | Godot theme items it skins, each `"Type/item"`, exactly as a pack writes them. |
| `targets` | xtyle components it dresses, each a component id with an optional state: `button`, `button:hover`, `panel`, `card`, `dialog`, `field`, `menu`, `popover`, `tooltip`, `command-palette`, or `overlay` for the overlay family. The web's counterpart of `skins`. |
| `states` | How it draws in a state when worn by name: `hover`, `pressed`, `focus`, `disabled`, each another frame's name or parameters laid over this one's. |

It is a superset of the `frames.json` a theme pack already ships: a pack's file loads unchanged, its `slice`
strings (`"30"`, `"8 20"`, `"stretch repeat"`) read as written, and its `skins` route the same style boxes. A
frame is worn three ways: wherever its `targets` say, by name on a `Button`, `Panel`, `Card` or `Dialog`
(`frame="titled"`), and by name on a `Frame` (`<xtyle-frame name="titled">`).

## Kinds are a registry

A kind is a named way to draw a frame: a declared parameter schema and a pure `draw(box, params)`. Kinds are
registered last-wins on the name, with owner-scoped layers, exactly as effects are (`registerFrameKind`,
`unregisterFrameKind`, `unregisterFrameKinds`), so a theme or a mod can replace one kind or add a new one without
restating the rest, and taking an owner back restores what it displaced. There is no switch over kind names
anywhere: the frame component, the wearers, and the Godot emitter all go through the registry.

A parameter declares its name, type (`number`, `integer`, `color`, `enum`, `boolean`, `text`), default, and range.
`resolveFrameParams` reads a frame's values against it from camelCase, kebab-case, or snake_case keys, clamps
numbers, and falls back to the default for anything unreadable, reporting what it couldn't take. A `color` takes a
token (`accent`, `line-strong`, `--bg-1`) or a CSS color, a bare word reading as a token; on the web a
token draws as `var(--token)`, so a drawn frame follows the theme as it changes, and for Godot it resolves against
the register.

### The built-in kinds

- **`slice`**: nine-patch art (`src`, `slice`, `width`, `outset`, `inset`, `repeat`, `fill`, `tint`), what
  `<xtyle-nine-patch>` draws.
- **`titled`**: a chamfered panel whose title sits in a tab nested in a notch of its own frame, with a footer for
  actions beside the tab. Its parameters, defaults, and geometry are the contract a game-side drawer implements, so
  the same frame draws alike in a browser and in an engine.
- **`plate`**: the titled frame's line, glow, fill, and scanlines with no tab, cutting whichever `corners` it names
  (`all`, or any of `tl tr br bl`). The most common sci-fi panel, and the shape the titled frame is when it has no
  title.
- **`brackets`**: an L at each corner and nothing between, over an optional fill. The HUD framing for an overlay,
  a target, or a card.

`plate` and `brackets` are the neighbors `titled` implies: they share its parameter names, so one palette dresses
all three, and they share its primitives, so they cost a few lines each.

### The drawing and its primitives

`draw` returns a `FrameDrawing`: path layers (SVG path data with fill, stroke, width, opacity) and nine-patch
layers in paint order, the content padding, the title's rect and color for a titled kind, the footer's rect for
actions, and how far the drawing bleeds past the box for a glow.

The built-ins are made of primitives exported from `@xtyle/core/frames`: `chamferOutline`, `offsetPolygon` (a
mitered inset, as Godot's `Geometry2D.offset_polygon`), `spanAt` and `hatchPath` (scanlines and stripes across any
polygon), `glowLayers` (the ring falloff Godot draws, with no filter to support), `framedShape` (glow, fill,
scanlines, line, inner line: the stack most frames are), `bracketArms`, and `titledGeometry`. **This is the seam for
shapes nobody has asked for yet**: a new kind composes the same primitives, returns a drawing, and every surface that
can wear a frame can wear it.

A kind may also declare a `fallback(params)`: plain CSS (a clip path for the chamfered kinds, gradient arms for the
brackets) that holds the shape before a frame is measured, on a server render, and with no script.

## Mods add kinds

The `xtyle.frame-kinds` slot takes a data fill of entries keyed by `name`, each naming the export that draws it:

```json
"fills": {
  "xtyle.frame-kinds": [
    { "name": "ticket", "draw": "drawTicket", "params": [{ "name": "line", "type": "color", "default": "accent" }] }
  ]
}
```

`loadFrameKinds(manifest, sources)` loads the mod into the same sandboxed runtime the fills run in and registers
each entry owned by the mod's name, its drawing the export called in the sandbox with the measured box and the
resolved parameters. The export builds its drawing from `@xtyle/core/frames`, bundled into the mod by
`xtyleModPlugin`. What comes back is held to the drawing's shape before anything renders it, and the fill's output
is sanitized like any other. `unloadFrameKinds(name)` takes them back.

## On the web

`<xtyle-frame>` measures itself, its heading, and its actions row, and draws its kind to fit, redrawing on the next
frame when any of them resizes, a kind is registered, or a parameter changes. It renders through the `frame`
fragment: the drawing's paths as one SVG, sliced art as composed `<xtyle-nine-patch>`es, the heading placed in the
tab, the actions in the footer. Every op is scoped to the frame's own id, so a frame nested in another's content is
never mistaken for it. Unmeasured, the kind's fallback holds the shape and the content is padded as the measured
frame will be, so nothing shifts once it draws.

The wearers split by kind:

- A **`slice`** frame is CSS. `frameSkin` writes `border-image` rules for each frame's `targets` and for every
  wearer naming it, each state from `states`, with any `tint` baked into SVG art so every engine draws the same
  picture. `applyTheme` registers that skin.
- A **procedural** frame is drawn per instance. `FrameWear` resolves the frame a `Panel`, `Card`, `Dialog`, or
  `Button` wears (its `frame` attribute, else the theme's target), measures the component's own surface, and hands
  the drawing to the component's fill, which paints it on a layer behind the content, pads the content clear of it
  (see [Padding](#padding)), and, for a titled kind, sets the heading in its tab. A `Button` draws one layer per state the frame names and
  shows the one its state calls for.

### Padding

A procedural frame pads the component that wears it, so its line, glow, and tab never sit on the content.

- **`Panel`, `Card`, `Dialog`** take the drawing's `padding`: the frame's `padding` parameter (12 by default),
  plus the tab strip for a `titled` frame, replacing the surface's own.
- **`Button`** has a size to keep, so it pads by the frame's **clearance** and only where the size's padding falls
  short. Clearance is, side by side, the larger of how far the line and glow reach in from the edge (the drawing's
  `bleed`) and the frame's own `padding`, taken across every state it draws so a heavier hover never shifts the
  label. A frame that sets no `padding` asks only for its reach, so a 2px line leaves a `md` button the height of a
  plain one, while a 4px line with an 8px glow grows it. Setting `padding` on the frame asks for at least that much.

Two knobs correct it when the default reads wrong, the same on every wearer:

| knob | effect |
|---|---|
| `frame-padding="none"` (`framePadding`) | Draws the frame and adds nothing. A button keeps its size's padding; a card its own; a panel or dialog leaves its header, body, and footer their unframed padding. |
| `--xtyle-button-frame-padding`, `--xtyle-panel-frame-padding`, `--xtyle-card-frame-padding`, `--xtyle-dialog-frame-padding` | Any `padding` value (`6px 18px`), set on the component or an ancestor. Replaces the computed padding outright, under either setting. |

```html
<xtyle-button frame="heavy" frame-padding="none">Flush</xtyle-button>
<xtyle-button frame="heavy" style="--xtyle-button-frame-padding: 6px 28px">Corrected</xtyle-button>
```

The fill writes the computed padding as `--_frame-top`, `--_frame-right`, `--_frame-bottom`, and `--_frame-left` on
the surface, and the component's stylesheet reads them, so a mod that replaces a wearer's fill pads it by writing the
same four.

`applyTheme` registers a theme's frames by name (`registerFrames`, owned by the theme), so they can be worn, and
`removeTheme` takes them back.

### Browsers

The drawing is plain SVG paths, styled with `fill`, `stroke`, and `opacity`, no filters or masks, so it draws the
same in Chromium, Firefox, and WebKit. Sliced art uses `border-image`, universal, or for a tinted `slice` frame on
`<xtyle-frame>`, the nine-patch's own per-region masks rather than `mask-border`, which Firefox lacks. The fallback
is a `clip-path` polygon or gradients, both universal.

## In Godot

See [Godot: Frames](godot.md#frames). A `slice` frame becomes a `StyleBoxTexture` on each theme item its `skins`
name. A procedural frame can't be a style box, so the emitter writes its kind and resolved parameters into the
theme's `xtyle_frames` metadata, colors as `#hex`, keyed by the parameters' camelCase names.
