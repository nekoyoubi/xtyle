# Frames

A frame is chrome a border can't draw: sliced art that keeps its corners at any size, or a shape that depends on
the box it's in (a heading set in the line, breaking it exactly as wide as the heading). Frames live in a theme by
name, the components wear them, and the Godot emitter carries them to a game, so a theme pack and its Godot theme
agree.

## The schema

A theme's `frames` is keyed by **name**. Each entry names a **kind**, the kind's parameters, and where it's worn:

```json
"frames": {
  "panel":        { "src": "panel.svg", "slice": "30", "outset": "14", "inset": "20", "fill": true, "repeat": "stretch repeat", "skins": ["PanelContainer/panel"] },
  "button_hover": { "src": "button_hover.svg", "slice": "17", "inset": "8 20", "fill": true, "skins": ["Button/hover"], "targets": ["button:hover"] },
  "grouped":      { "kind": "shape", "headingStyle": "legend", "corners": "cut", "size": 8, "targets": ["panel", "dialog"] }
}
```

| field | meaning |
|---|---|
| `kind` | The frame kind that draws it. Left out, an entry with a `src` is `slice`. |
| *parameters* | Whatever the kind declares (`src`, `slice`, `corners`, `headingStyle`, `line`, …), camelCase. |
| `skins` | Godot theme items it skins, each `"Type/item"`, exactly as a pack writes them. |
| `targets` | xtyle components it dresses, each a component id with an optional state: `button`, `button:hover`, `panel`, `card`, `dialog`, `field`, `menu`, `popover`, `tooltip`, `command-palette`, or `overlay` for the overlay family. The web's counterpart of `skins`. |
| `states` | How it draws in a state when worn by name: `hover`, `pressed`, `focus`, `disabled`, each another frame's name or parameters laid over this one's. |

It is a superset of the `frames.json` a theme pack already ships: a pack's file loads unchanged, its `slice`
strings (`"30"`, `"8 20"`, `"stretch repeat"`) read as written, and its `skins` route the same style boxes. A
frame is worn three ways: wherever its `targets` say, by name on a `Button`, `Panel`, `Card` or `Dialog`
(`frame="grouped"`), and by name on a `Frame` (`<xtyle-frame name="grouped">`).

## Kinds are a registry

A kind is a named way to draw a frame: a declared parameter schema and a pure `draw(box, params)`. Kinds are
registered last-wins on the name, with owner-scoped layers, exactly as effects are (`registerFrameKind`,
`unregisterFrameKind`, `unregisterFrameKinds`), so a theme or a mod can replace one kind or add a new one without
restating the rest, and taking an owner back restores what it displaced. There is no switch over kind names
anywhere: the frame component, the wearers, and the Godot emitter all go through the registry.

A parameter declares its name, type (`number`, `integer`, `length`, `color`, `enum`, `boolean`, `text`), default,
and range. `resolveFrameParams` reads a frame's values against it from camelCase, kebab-case, or snake_case keys,
clamps numbers, and falls back to the default for anything unreadable, reporting what it couldn't take. A `color`
takes a token (`accent`, `line-strong`, `--bg-1`) or a CSS color, a bare word reading as a token; on the web a token
draws as `var(--token)`, so a drawn frame follows the theme as it changes, and for Godot it resolves against the
register. A `length` takes pixels (`8`, `"8px"`), a rem, or a token (`radius-lg`, `space-4`); on the web the token
is read from the computed style of the element wearing the frame, for Godot from the register, and where neither is
available (a server render) the parameter's declared `fallback` draws. A frame redraws when a theme is applied, so a
theme that changes its radii changes its frames' corners.

### The built-in kinds

- **`slice`**: nine-patch art (`src`, `slice`, `width`, `outset`, `inset`, `repeat`, `fill`, `tint`), what
  `<xtyle-nine-patch>` draws.
- **`shape`**: the general-purpose frame, and the default. Every length and color it takes defaults to a token
  (`radius-lg`, `border-thin`, `space-4`, `line`, `bg-0`), so with nothing set it draws the theme's own panel.

| parameter | takes |
|---|---|
| `corners` | One to four of `square`, `round`, `cut`, `notch`, `scoop`, top-left first, filled in as `border-radius` fills its corners. |
| `size` | How far each corner reaches along its sides. |
| `edge` | `full` (the line all the way round), `corners` (only where it turns, reaching `length` along each side), or `none`. |
| `line`, `lineWidth`, `lineStyle` | The line's color, width, and `solid`, `dashed`, `dotted`, or `double`. |
| `fill`, `fillAlpha` | The fill's color and opacity. |
| `pattern`, `patternSpacing`, `patternColor`, `patternAlpha` | Lines hatched across the fill: `horizontal`, `vertical`, `diagonal`, `grid`, or `crosshatch`. |
| `headingStyle` | `inside` leads the content with the heading; `legend` sets it in the line, breaking it as wide as the heading; `tab` raises a tab from the edge to hold it. |
| `headingEdge`, `headingAlign` | The edge (`top`, `bottom`) and place along it (`start`, `center`, `end`) of a `legend` or `tab` heading. |
| `headingPadding`, `headingColor` | The space round a `legend` or `tab` heading, and its color. |
| `padding`, `gap` | The padding inside the line, and the space between the content and the actions. |

The line is drawn inside the box, the way a CSS border is, so a frame never reaches past what it frames. A glow is
not a frame parameter: put the effect layer on the frame (`data-fx="glow@hover"`), whose `drop-shadow` follows the
drawn shape and whose strength is each algorithm's policy.

### The drawing and its primitives

`draw` returns a `FrameDrawing`: path layers (SVG path data with fill, stroke, width, opacity, dash) and nine-patch
layers in paint order, the content padding, the heading's rect and color when the kind sets it in its chrome, the
footer's rect for actions, the rect for the actions that share the heading's edge (a panel header's buttons), and
how far the drawing bleeds past the box. A kind's `titled` says whether it sets the heading in its chrome: always,
never, or, as `shape` does, depending on its parameters.

`shape` sets a panel's header actions across the edge from a `legend` heading, breaking the line there too, or rests
them on the edge beside a `tab`. Where they would collide with the heading it returns no rect, and they stay in the
header row. `breakOutline` takes any number of gaps for this. A kind that ignores `headActionsWidth` /
`headActionsHeight` leaves the actions in the header row, so existing kinds keep working.

`shape` is made of primitives exported from `@xtyle/core/frames`: `boxVertices` and `cornerOutline` (an outline
through any run of vertices, each corner drawn its own way, turning either way so a tab is one outline),
`offsetVertices` and `offsetPolygon` (a mitered inset, as Godot's `Geometry2D.offset_polygon`), `cornerMarks` (the
corners alone), `breakOutline` (the line broken where a heading sits in it), `hatchPath` (parallel lines across any
polygon at any angle), and `fillLayer` / `lineLayer`. `glowLayers` draws a glow as widening rings, for a kind that
must look the same in an engine with no blur. **This is the seam for looks xtyle doesn't ship**: a new kind composes
the same primitives, returns a drawing, and every surface that can wear a frame can wear it. A look that belongs to
one project (a game's HUD, a brand's signature panel) is that project's kind, registered by its own code or mod,
not a built-in.

Corner styles are a registry of their own, last-wins on the name like kinds. `registerFrameCorner` adds one as a
`profile`: the corner's points in its own frame, in units of the corner's size, `[p, q]` sitting `p` sizes along the
side coming into the corner and `q` along the side going out (`cut` is `[[-1, 0], [0, 1]]`). The same profile draws
the outline, the corner marks, and the unmeasured clip path, so a new corner reaches every `shape` frame, on the web
and in Godot, without re-registering the kind. A mod adds corners as data through the `xtyle.frame-corners` slot
(`registerFrameCornerFills`), and `unregisterFrameCorners(owner)` restores what each displaced.

A kind may also declare a `fallback(params, css)`: plain CSS that holds the shape before a frame is measured, on a
server render, and with no script. `css` carries each `length` parameter as a CSS value (`var(--radius-lg, 8px)`),
so the fallback follows the theme too. `shape`'s is corner radii and a clip path for its cut corners, or gradient
arms for a corners-only line.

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
`xtyleModPlugin`. What comes back is held to the drawing's shape before anything renders it, heading actions
included, and the fill's output is sanitized like any other. An entry's `titled` is `true`, or the name of an
export that answers it for the parameters, as `shape`'s own does; `fallback` names the export for the unmeasured
CSS. `unloadFrameKinds(name)` takes them back.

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
  (see [Padding](#padding)), and, when the kind sets the heading in its chrome, places the heading there. A `Button`
  draws one layer per state the frame names and shows the one its state calls for.

Each wearer lays its own surface's tokens under the frame's parameters, so a frame that names only its shape
still looks like the component it dresses: a `Card` fills with `bg-1` and pads by `space-5`, a `Dialog` fills
with `surface-overlay` and lines with `surface-overlay-border`, and a `Button` pads by 0. Anything the frame sets
wins.

### Padding

A procedural frame pads the component that wears it, so its line and any heading set in its chrome never sit on
the content.

- **`Panel`, `Card`, `Dialog`** take the drawing's `padding`: the frame's `padding` parameter (the theme's
  `space-4` by default, `space-5` on a `Card`), plus room for a heading set in the line or a tab, replacing the
  surface's own.
- **`Button`** has a size to keep, so it pads by the frame's **clearance** and only where the size's padding falls
  short. Clearance is, side by side, the larger of the drawing's `padding` and its `bleed`, taken across every
  state it draws so a heavier hover never shifts the label. On a button a frame's `padding` defaults to 0, so a frame
  that sets none asks only for its line: a 1px line leaves a `md` button the height of a plain one, while a 4px
  double line grows it. Setting `padding` on the frame asks for at least that much.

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
