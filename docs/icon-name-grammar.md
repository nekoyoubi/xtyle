# Icon name grammar

An icon **name is its spec**. A short name like `search` is a known glyph or a
pre-baked file; a longer name is a terse, human- and machine-writable description
of a mark, parsed into a composition and rendered on the fly when no baked artifact
exists. Baked-or-generated, the same way the engine treats a derived theme: baked is
the fast path, live generation is the novel-input path, and nothing about *consuming*
a finished icon requires the generator to be running.

Because a generated mark's colors resolve to theme slots (not dead hex), it recolors
with the active theme for free; the native win over a hashed-identicon library.

## Resolution cascade

`<xtyle-icon name="…">` resolves a name in order:

1. **Known glyph:** the name is an entry in the functional set (`search`, `check`,
   `chevron-right`, …) → render that glyph.
2. **Baked artifact:** a build/SSR/cache lookup finds a materialized SVG for the
   name → serve it.
3. **Generate:** parse the name as a spec and compose the SVG live.

Steps 1–2 are lookups; step 3 is the generator. A name that is *only* a label with no
spec and no baked artifact renders the missing-primitive placeholder, so a typo shows
on screen rather than vanishing.

## Grammar

```
{label}--{object}--{object}…---{finish}
```

- Split on `---` (triple) first → `[head, finish]`.
- Split `head` on `--` (double) → `[label, ...objects]`.
- Split `finish` on `--` (double) → finish flags. A flag's value can carry single hyphens, so a
  hyphenated token (`neutral-bg`, `accent-2`) rides the finish fine.

### label

The human handle: a readable prefix so an author greps the string without dissecting it. It
is an id, not a name. Assistive tech never hears it, and it never becomes a `<title>` tooltip;
the `label` attribute is what names a mark. It is **not** part of the cache identity either; the
store keys on the canonicalized spec, so `dice-3--{spec}` and `star--{spec}` with identical specs
generate one shared artifact. Optional; when omitted the mark is keyed by a hash of its spec.

### object

A primitive keyword followed by any number of flags, **in any order** (only the keyword is
positional):

```
{primitive}  p{1-9}  x{±%}  y{±%}  s{%}  sx{%}  sy{%}  r{±deg}  c{0-f}  o{1-3}[c{0-f}]  a{%}  fh  fv  ko  i
```

| flag | meaning | default |
|------|---------|---------|
| `p{1-9}` | grid cell on a phone-keypad 3×3 (`1`=top-left, `3`=top-right, `5`=center, `7`=bottom-left, `9`=bottom-right) | `p5` |
| `x{±%}` `y{±%}` | fine offset from the cell anchor, % of the grid | `0` |
| `s{%}` | size, % of the full 24-unit grid | `100` |
| `sx{%}` `sy{%}` | stretch on one axis, **multiplied onto `s`** rather than replacing it, so `s50-sx200` is "half size, then twice as wide". A squashed `circle` is a disc, a stretched `pill` a wide capsule, so a ratio needs no second primitive | `100` |
| `r{±deg}` | rotation about the object's own center | `0` |
| `c{0-f}` | fill color (see the palette) | `currentColor` |
| `o{1-3}[c{0-f}]` | outline: `1`/`2`/`3` = thin/medium/thick stroke, optional trailing `c{0-f}` stroke color | no outline; stroke `currentColor` |
| `a{%}` | opacity | `100` |
| `fh` / `fv` | flip horizontal / vertical | none |
| `ko` | knockout (subtract this shape from the art beneath it; see below) | paint |
| `i` | invert the shape's coverage to its complement; with `ko` (`-i-ko`) it clips the composite to the shape's silhouette (see below) | paint the shape |

Primitive keywords are single tokens (`square`, `circle`, `triangle`, `hex`, `diamond`, `shield`,
`ring`, `divider`, `star`, `bolt`, `dot`, …) mapping to the primitive library (`square` →
`shape-square`, `star` → `symbol-star`, `divider` → `divider-rule`, which rotates to vertical with
`r90`). Beyond the stamped shapes and symbols, the library carries **draw-with primitives** you compose
marks *from*, and the bulk of them are **filled art rather than line work** — a mark is built by
stacking solids, not by drawing outlines:

### Arbitrary polygons

`poly` and `polyline` take a point run instead of a library path, so a mark the library has never
heard of is still writable as a name:

```
flag--poly-pts0,0,100,18,0,36,0,100
zig--polyline-pts0,80,25,20,50,80,75,20,100,80
```

`pts` carries a flat run of `x,y` pairs in a **0–100 space**, mapped onto the 24-unit grid. The
separator is a **comma**, and this is the one place the grammar can spend one: `---`, `--` and `-`
are all structural, and `-` doubles as a sign inside a flag value, so a coordinate list written with
hyphens could not be told from the flags around it. The 0–100 space keeps every number non-negative
by construction, so no sign is ever needed.

`poly` closes the run and fills it; `polyline` leaves it open and strokes it. Either rides every
other flag: `poly-pts0,0,100,50,0,100-c3-s60-r90` is scaled, colored, and rotated like any primitive,
and a `poly` works as a `ko` knockout the same way a `circle` does.

A run shorter than three pairs, an odd number of coordinates, or a name nobody registered draws the
missing-primitive placeholder, so a typo shows on screen rather than emitting a malformed shape.

### Curves through points

`curve` and `curveline` take the same `pts` run and pass a smooth curve through every point instead of
joining them with straight edges:

```
ghost--curve-pts50,5,85,25,90,95,70,80,50,95,30,80,10,95,15,25-c9
wave--curveline-pts5,60,25,30,50,60,75,30,95,60-c6
```

`curve` closes and fills like `poly`; `curveline` stays open and strokes like `polyline`. The curve is a
Catmull-Rom spline written out as cubic Béziers, so it touches each point with no corner and needs no
handles in the name: the points alone shape it. A closed curve wraps its neighbors at the seam, and an
open one repeats its endpoints. Every other flag rides along unchanged, and `registerIconPrimitives`
takes `smooth: true` to mint a curved primitive from a point list.

The Icon Builder draws all four on its canvas: place points with the pointer, drag them, insert at a
midpoint, and switch between filled and line or straight and smooth, with the name updating as you go.
`iconLayerTransform(composition, index)` and `iconViewBox(composition)` are what make that possible
for any tool: an overlay wrapped in them lines up with a layer's own drawing space exactly.

`pts` also takes a **registered name**, for a shape worth reusing:

```
arrowmark--poly-ptsarrow
```

`registerIconShapes({ blade: "0,0 100,40 40,100" })` adds or replaces names, last-wins, the way the
effect library takes verbs. Names are lowercase alphanumeric with no hyphen, since a hyphen is how
the grammar separates flags. `arrow` and `pennant` ship built in.

### From a point list to a primitive

A registered point list is what `pts` takes; it is not itself a primitive, so reaching one still costs
a `poly-pts` prefix at every use. `registerIconPrimitives` mints the primitive:

```js
registerIconPrimitives({
  blade: { pts: "0,0 100,40 40,100", tags: ["blade", "shard"] },
  sig: { pts: "10,70 30,30 50,60 90,20", open: true },
  ring: { body: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/>' },
});
```

`blade` is then a primitive like any other — `mark--blade-c2-r45`, in the roster, in the tag search —
rather than `mark--poly-ptsblade-c2-r45`. `pts` takes a coordinate run or the name of a list already
registered, so a shape worth reusing is named once and minted from that name; `open` strokes the run
instead of closing it, the way `polyline` does; and `body` takes raw SVG for a shape no point run can
describe, which is how the built-in library is written.

Registration is last-wins and outranks a grammar keyword, so `registerIconPrimitives({ heart: … })`
replaces the built-in heart everywhere `heart` is written. Names follow the same rule point lists do:
lowercase alphanumeric, no hyphen.

Both registries answer a slot as well as a function call — `xtyle.icon-points` for the lists,
`xtyle.icon-primitives` for the primitives — so a mod declares either in its manifest and the
toolchain validates it before it runs.

| family | keywords |
|--------|----------|
| curves & nature | `wave` a water band, `water` a wavy fill level, `swish` a tapered swoosh, `blob`, `lens` a vesica petal, `leaf`, `cloud`, `mountain`, `sun`, `flame`, `drop` |
| volume | `disc` a flat cap, `cylinder` (alias `drum`) a square-edged oval, `cone`, `half`, `quarter`, `wedge` a pie sector, `oval`, `pill`, `egg`, `arch` |
| polygons | `pentagon`, `octagon`, `trapezoid`, `ramp` a right triangle, `squircle`, `gem` |
| markers | `banner`, `tag`, `bubble` a speech balloon, `chevron` a solid band, `arrow` a solid arrow |
| stars & seals | `star`, `star4` (alias `sparkle`), `star6`, `star8`, `burst` a spiky seal, `seal` a scalloped rosette |
| things | `crown`, `key`, `lock` (alias `padlock`), `bell`, `flask` (alias `potion`), `skull`, `sword` (alias `blade`), `hourglass`, `house` (alias `home`), `person` (alias `user`), `pine` (alias `tree`), `envelope` (alias `mail`), `pin` (alias `marker`), `puzzle`, `cog`, `paw`, `tower`, `pillar` |
| pen-strokes | `line`, `arc` a semicircle curve, `corner` an L-bracket, `vee` a chevron, `spiral`, `squiggle` a wavy line |

The things are solid silhouettes rather than line icons, so they stack the way every other solid
does: a `flask` with a `water` level clipped to it is a potion, two `sword`s at `r45` and `r-45` are
a battle mark, and a `person` clipped to a `circle` is an avatar. `cog` is the solid gear; the
`gear` keyword still reaches the line glyph.

### Worked examples as data

`ICON_EXAMPLES` (from `@xtyle/core` and `@xtyle/core/icons`) is the library of finished marks the
Icon Builder opens with: each entry is a name, a plain-words title, the palette it reads best in, and
search tags. They're ordinary names, so any of them renders anywhere a name does and makes a starting
point for a new mark. The `xtyle_icons` MCP tool hands them to agents beside the grammar.

`cylinder` is the shape a database icon is made of: stack a `disc` on top of one and you have the
classic drum. They all take the layer's `c` color like any shape and rotate to any angle (a `wedge`
spun around builds a pie; a `line-r45` is a diagonal rule), and `sx`/`sy` restretch any of them, so
one `oval` covers every ellipse ratio rather than the library shipping a shape per proportion.
A trailing index selects a variant where the library ships one: `square` is a sharp square,
`square1` / `square2` / `square3` its small / medium / large rounded corners, and `star4` / `star6` /
`star8` are the 4-, 6-, and 8-point stars beside the 5-point `star`. The single-token
functional glyphs are reachable as symbols by their bare name too (`check`, `close`, `search`,
`warning`, … → `symbol-check`, …), so a check badge is `badge--circle-c2--check-s55-cf`. Multi-token
glyph names (`chevron-right`) have no keyword, since a keyword is one token by rule; they stay
glyph-only.

**Text marks.** One primitive is *parametric*: `letter-{glyph}` typesets a single character as a mark,
so a monogram or initial composes like any other primitive (colored with `c`, outlined with `o`, framed,
scaled, knocked out). An optional `-f{n}` picks a **font slot**: the three theme families are indexed
`f0` sans (default), `f1` display, `f2` mono. So `--letter-A` is an "A" in the body font and
`--letter-Q-f1` a display-face "Q". The glyph is centered on the grid and takes the layer's fill through
`currentColor`, so `badge--circle-c1--letter-A-cb-s55` sets a background-colored "A" on an accent disc.
The glyph and its font-slot digit are consumed before the shared flag loop, so an arbitrary glyph never
collides with a flag like `-x` or `-a`.

### color palette

`c{n}` takes one **hex nibble** `0`–`f` into a 16-slot palette. Slots `1`–`9` are the nine **series
colors**; a named **palette** picks what they draw from. The six the engine ships are `accents`,
`skittles`, `statuses`, `thermal`, `severity`, and `intensity`. Each is a set of stops, and a mark asks
for nine colors off them, so `skittles` fills all nine with the crayon box while a ramp-shaped palette
(`thermal`, `severity`, `intensity`) hands back nine samples along its scale. The palette comes from the
host (`<xtyle-icon colors="skittles">`) unless the mark pins its own in the finish (`---ps-skittles`),
which wins. The high nibbles are theme chrome.

| slot | resolves to |
|------|-------------|
| `c0` | transparent |
| `c1`–`c9` | series colors 1–9 (drawn from `colors`) |
| `ca` | `currentColor` — the **a**ctive ink |
| `cb` | `--bg-0` — **b**ackground |
| `cc` | transparent — **c**lear |
| `cd` | reserved (inert) |
| `ce` | `--neutral-bg` — **e**mpty: the neutral track an unfilled Rating mark or Progress groove shows |
| `cf` | `--fg-0` — **f**oreground |

An object with no `c` inherits `currentColor`, so an un-colored spec renders like a flat
functional glyph and tints with surrounding text.

**Nine fixed slots.** Every `colors` palette resolves to exactly nine colors (`ICON_SERIES_COUNT`), so
slots `1`–`9` are always full and stable no matter the palette: a nine-stop palette (`skittles`) fills
them with the whole box, a shorter one spreads or interpolates its own stops across all nine. The count
is fixed rather than sized to the highest slot a mark references — sizing to `index + 1` made each slot
take the *last* color of its own little palette, collapsing a ramp-shaped palette (`thermal`) to its
endpoint and a sampled categorical (`skittles`) to its last color. A fixed nine keeps each slot a
distinct color, so `c1`…`c5` span the whole palette and a slot addresses the same way in any theme.

### finish

Everything after `---`, its flags `--`-separated (like objects), in any order. Two kinds of flag share
this tail, and each reader ignores the other's, so they coexist in one finish section:

**Render finish** modifies the whole mark. Per-shape rounding and silhouette clips are **layer** flags
(an indexed `square1`, an inverted knockout `-i-ko`); the finish holds modifiers that act on the
composite:

| flag | meaning | default |
|------|---------|---------|
| `d{c}p{1-9}s{1-5}t{%}` | **drop shadow**: a colored, offset, blurred copy cast behind the mark. `d{c}` shadow color (a palette nibble), `p{1-9}` cast direction (keypad; `5` = straight down/no offset), `s{1-5}` cast distance, `t{%}` softness (blur). Sub-params optional, default `dfp8s2t50`. | no shadow |
| `pc{n}-{value}` | **palette override**: repaint one slot for this mark. The value is a **hex** (`pc3-ff00ff` forces slot 3 to magenta), a single **nibble** `0`–`f` (`pc3-1` borrows slot 1's series color), or a **token name** (`pc3-accent` → `--accent`; also `success`, a named hue, or the `fg`/`bg` aliases). | none |
| `pc-{value}` | **silhouette**: force every painting slot to one color (transparent/reserved slots stay clear). Same three value shapes: `pc-424242` (fixed grey), `pc-fg` (the foreground token), `pc-a` (the active ink). | none |
| `f{n}-{name}` | **font slot**: bind slot `n` (`0`+) for this mark's `letter` layers to a font; `f-{name}` sets the default slot `0`. `{name}` is a theme alias (`sans` / `display` / `mono` → a `--font-*` token, portable), or a literal family with `+` for spaces (`f1-noto+sans+symbols` → `Noto Sans Symbols`). | slots `0`–`2` = sans / display / mono |
| `ps-{palette}` | **series palette**: pin the palette this mark's `c1`–`c9` slots draw from — one of `ps-accents`, `ps-skittles`, `ps-statuses`, `ps-thermal`, `ps-severity`, `ps-intensity` — so the *name* carries its palette instead of taking whatever the host hands it. | the host's `colors` |
| `e{n}` | **expand canvas**: pad the viewBox by `n`% of the grid on every side (capped at 100) while the rendered box stays `1em`, so the art maps a little smaller inside the same footprint and gains a margin. The art is unmoved, just given room; bump the icon's size to keep it visually the same. Its purpose is edge-hugging art under a drop shadow: Firefox clips a filter at the SVG viewport edge, so a shadow cast from art flush against the box streaks — the margin moves the art off the edge. | no padding |
| `s{%}` `sx{%}` `sy{%}` | **whole-mark size**: scale the finished composite about the canvas center. `s` sets the overall size and `sx`/`sy` then stretch that result on one axis — they layer, exactly as they do on an object. A negative value flips it. Wraps the outline and shadow, so a resized mark keeps its finish rather than sliding around inside its own rim. | `100` |
| `mx{±%}` `my{±%}` | **whole-mark move**: shift the finished composite by a signed percentage of the grid. The finish-side twin of a layer's `x`/`y`, so nudging a whole mark for optical alignment needs no edit to every layer. | `0` |
| `center` | **re-center**: measure the ink the mark actually leaves standing and translate it so that box sits centered on the canvas. Applied before `mx`/`my`, so the two compose (`---center--my-5` is "centered, then lifted"). Measured statically off the primitive geometry — no DOM, so it works in the CLI, in SSR, and in the sandbox alike. | off |
| `o{1-3}[c{0-f}]` | **whole-mark outline**: one stroke ringing the union silhouette of *everything the mark paints* — glyphs, shapes, through knockouts — drawn behind the art and *before* any drop shadow (so the shadow wraps the outlined shape). Same size steps (`1`/`2`/`3` = thin/medium/thick) and optional color nibble as a layer's `o`, but this rings the composite instead of one shape. Rendered by dilating the composite's alpha, so it needs no vector union and works across text and masks alike. | no outline |

A `pc` value stays **theme-reactive** when it's a nibble or a token — it resolves off the live register
at paint time, so the override tracks the theme instead of baking a dead color; a hex value is fixed.
Hyphenated tokens ride the finish directly (`pc-neutral-bg`, `pc3-accent-2`): finish flags are `--`-separated,
so a value keeps its single hyphens. Combine finish flags with `--`: `pc1-accent--d2p8s3t80` overrides *and*
casts a shadow. A future whole-composite modifier slots in the same way.

**`ps` and the two ways to pick a palette.** A palette reaches a mark from two places, and the narrower
one wins: `<xtyle-icon colors="skittles">` (the host) sets it for whatever mark it renders, while
`---ps-skittles` (the name) pins it *inside the mark*, so the spec is self-contained and colors the same
wherever it lands. A mark with no `ps` inherits the host exactly as before.

The value is any palette the engine ships. It validates against the `PALETTES` constant rather than a
literal list, so a palette added to the engine is a valid `ps` value the day it lands, with no parser
change. The retired names `ps-status` and `ps-accent` still resolve (to `severity` and `intensity`) with
a deprecation warning; an unrecognized value is dropped and the host's palette still applies. `ps`
re-points the slots, it does not repaint them: a `pc` override still wins over the pinned palette for the
one slot it names, so `---ps-skittles--pc3-accent` is "the crayon box, but slot 3 is the accent."

A `letter`'s font renders faithfully only where that family is **available**. A theme-alias slot
(`f1-display`) is as portable as the page it lands on — it inherits the page's own `--font-*` stack. A
literal family (`f-sigmar`, `f1-noto+sans+symbols`) must be loaded separately; the mark declares the
font but does not carry it. `iconFontImports(composition)` returns the families a mark uses, the glyphs
it draws in each, and — for a family Google actually serves — ready-made `@import` / `<link>` snippets,
so a builder can surface the loading code to the author.

### The family gate

**A family name is gated on its character set, not cleaned with a regex.** An icon name is untrusted
input: it can arrive from a shared spec, a mod, or an MCP call, and its family lands in a CSS `url()`, an
HTML `href`, and an SVG attribute. So `resolveFontSpec` admits a family only if it is either a theme alias
or a name drawn strictly from letters, digits, spaces, and hyphens, under a 64-character cap. **Anything
else returns `null` and the flag is dropped** — the slot falls back to the theme font rather than
rendering, or emitting a URL for, a name carrying a quote, a `)`, a `;`, an angle bracket, or a newline.

That charset is the whole safety property, and it stands on its own: a name that *cannot hold* those
characters has nothing to break out of the context it lands in. Sanitizing a name proves nothing of the
sort — and the gate deliberately runs on the name **as written**, because a pass that collapsed whitespace
*before* validating would launder `Sigmar\nOne` into the perfectly legitimate `Sigmar One`. `strictEncode`
on every URL segment and `escapeCssUrl` / `escapeAttr` on every emitted snippet sit behind it as defense in
depth.

### The Google catalogue is opt-in, and lives where names get typed

The gate is all `@xtyle/core` ships. It does *not* carry the ~1,900-name Google Fonts list, because that
list costs ~10 KB gzipped on the icon parse path — unshakeable weight for every library consumer, almost
none of whom will ever type a family name.

What the list buys is **exactness**, and exactness only matters where a human is typing: an autocomplete, the
catalogue's own casing (Google's `family=` is case-sensitive, so a capitalize-each-word guess turns
`ibm+plex+mono` into `Ibm Plex Mono`, which 404s and renders in a silent fallback where the real
`IBM Plex Mono` loads), and an honest "Google Fonts has no such family" with a `suggestGoogleFonts` did-you-mean
instead of a snippet that quietly loads nothing.

So the list lives in the site (`apps/site/src/lib/google-fonts.ts`) and is handed to the engine with
`useGoogleFontCatalogue(...)` at the one surface that needs it, the icon builder. Every font function
sharpens from that point on. With no catalogue installed, the engine cannot tell an invented family from a
real one — it builds the URL either way, and a name Google has never heard of simply loads nothing.

Refresh the list with `node scripts/refresh-google-fonts.mjs`. It reads the keyless
`fonts.google.com/metadata/fonts` endpoint (the Developer API needs an API key; this one does not, so it is
refreshable from any checkout with no secret), and it *refuses* to write if Google ever ships a name outside
the safe character set or over the length cap — which matters more now that a charset gate, rather than an
exact list, is what stands between a name and a URL.

### Carrying the font into an export

An exported SVG whose `letter` layer names a font does **not** carry that font, so it renders in whatever
face the *viewer's* machine substitutes — the export is correct only on the machine that authored it. An
external `@import` does not fix this: an SVG loaded as an image (which is how a PNG rasterizer sees it)
refuses external resources outright. `embedFontsInSvg(svg, requests)` bakes each family in as a `data:`-URI
`@font-face`, **subsetted via Google's `&text=` param to just the glyphs the mark draws** — a `letter`
layer uses one glyph, so the embedded face is a few KB rather than the whole font. That inlined face is
also what makes the PNG export show the right font.

`loadGoogleFont(family)` loads a family into the page for preview. It builds no markup: it creates a
`<link>` through DOM APIs and assigns `.href`, so there is nothing to escape out of. Neither function
fires on its own — reaching `fonts.googleapis.com` discloses the visitor's IP address to Google, so it
must be an explicit choice.

**Lock flags** (`l{index}{codes}`) are **authoring metadata the renderer ignores**: they pin an
object's props against the icon builder's Randomize, so a *template* name carries its own re-roll
policy. A flag is `l` + the object's **1-based index** + either `*` (the whole layer) or a run of
single-char property codes:

| code | `w` | `p` | `s` | `r` | `x` | `y` | `a` | `c` | `o` | `h` | `v` | `k` | `i` |
|------|-----|-----|-----|-----|-----|-----|-----|-----|-----|-----|-----|-----|-----|
| prop | keyword | pos | size | rotate | x | y | opacity | color | outline | flip-h | flip-v | knockout | invert |

Multiple locks join with `-`: `---l1o-l2*` pins layer 1's outline and the whole of layer 2. The two
kinds coexist, render finish first: `---d2p8s3t80-l1o` casts a shadow **and** pins a lock. Render
finish is part of the mark and survives export; the lock tokens are the only ones an export strips (so
"strip for production" lifts `l…` and keeps `d…`, not `name.split("---")[0]`).

## Render model

Objects paint **back-to-front**. Two ways to make emptiness:

- **`c0` (transparent):** paints nothing; layers below still show through where they exist.
- **`ko` (knockout):** punches this shape through everything painted beneath it, to the page
  behind the whole icon. Implemented as a mask over the accumulated art below; later painted
  objects sit on top of the hole. `ko` with an outline rims the hole (a recessed-with-highlight
  edge); the grammar allows it, no special case.
- **`i` (invert):** flips the shape's coverage to its complement. Painted alone (`-i`) it fills
  everything *except* the shape (a filled area with a shape-hole). Paired with `ko` (`-i-ko`) it inverts
  the knockout mask so only the shape survives — clipping the accumulated art to the shape's
  silhouette: `--circle-i-ko` rounds the whole mark to a circle, `--square1-i-ko` to a small-rounded
  square, `--heart-i-ko` to a heart. It replaces the old whole-composite round finish with one
  composable primitive that works for *any* shape.

## Parser notes

- **Tokenizer, not `split('-')`.** A param key is always preceded by a separator, so a signed
  value's sign (`x-10`) never collides with the separator dash, and label dashes (`dice-3`) are
  safe because the label is peeled off on `--` first.
- **`r{±deg}` is always numeric rotation** on an object; there is no alpha `r` finish anymore
  (whole-icon rounding moved to indexed primitives like `square1` and the `-i-ko` silhouette clip).
- **`sx`/`sy` are matched before `s`.** Both the object tokenizer and the finish reader try the
  two-letter axis flags first, so `sx160` is one axis scale rather than an `s` followed by a stray `x`.
- **`center` measures coverage, not a union of boxes.** A knockout is not ink — it is the tool that
  *carves* ink — so a mark's real extent is what survives the carve. `--circle--circle-x50-ko` bites a
  bite out of a disc, and centering seats the mark on what is left rather than on the disc that is no
  longer all there. The composite is walked the way it paints (a knockout clears coverage, an inverted
  knockout keeps only what it covers, a plain `i` invert floods the canvas), sampled to a quarter unit.
  Filters and the whole-mark outline sit outside the measurement; a pen-stroke primitive counts its
  stroke width, so a `ring` measures its rim rather than the hole in the middle.
- **`o{1-3}c{N}` is one compound token:** the outline's color glues to `o` with no dash, so it
  never reads as the standalone fill `c{N}`.

## Worked examples

```
search                                                              a known functional glyph
dice-3--square3-c1--square-s80-ko--dot-p7-s10--dot-s10--dot-p3-s10   rounded face (square3),
                                                                    recessed window, solid pips on top
dice-3--square3-c1--dot-p7-s10-ko--dot-s10-ko--dot-p3-s10-ko        negative-space pips
badge--hex-c2--star-s55-cf--circle-i-ko                            a hex badge clipped to a circle
badge--circle-c2--star-s55-cf                                          a filled circle with a
                                                                       centered fg star
crest--shield-c1-o1--star-s45-cf---l1o-l2*                          a re-rollable template: layer 1's
                                                                    outline and all of layer 2 hold
                                                                    while the builder randomizes the rest
badge--circle-c2--bolt-s52-cb---dfp8s3t60                            a bolt badge lifted off the page by
                                                                    a soft shadow cast down and behind
chip--hex-c1--dot-s30-c2---ps-skittles                              a chip that carries its own palette:
                                                                    the crayon box, whatever the host's
                                                                    `colors` says
heat--ring-c1--dot-s28-c9---ps-thermal--pc1-fg                      a thermal mark, slot 1 forced to the
                                                                    foreground ink (a `pc` still beats the
                                                                    pinned palette)
mark--letter-A-cf                                                   a foreground "A" in the body font
badge--circle-c1--letter-A-cb-s55---f0-display                      a display-font "A" on an accent disc
tag--letter-x-f1---f1-noto+sans+symbols                            an "x" in a named web font (load separately)
mono--letter-x-x-12-c8--letter-r-x18-cf---d8p8s1t20--e12           a shadowed monogram whose left-hugging "x"
                                                                    would streak in Firefox; `e12` pads the
                                                                    canvas so it doesn't
seal--letter-x-c8--letter-r-x18-cf---o3cb                          a two-glyph mark ringed by one bg-colored
                                                                    outline around the whole silhouette
database--cylinder-c1--disc-y-25-c3--disc-y-2-c2-a70               a drum with two platter bands: the
                                                                    square-edged oval plus flat `disc` caps
sea--circle-cb--water-c1--circle-i-ko                              a water disc: a wavy fill level
                                                                    clipped to a circle
lozenge--circle-c2-sx160-sy70                                      one `circle` stretched into an ellipse,
                                                                    no second primitive needed
nub--circle-c2-s50-sx200                                           `s` sizes, then `sx` stretches that:
                                                                    half-height, full-width
crest--star-p1-s40-c1---center                                     a mark built off-center, then measured
                                                                    and re-centered by the finish
inset--square1-c1--star-s50-cf---s70--my-6                        the whole mark shrunk and lifted inside
                                                                    its own box
```

## Extensibility

The mechanism/opinion line runs through this feature exactly as it runs through the token engine.
**Mechanism** (core, fixed) is the primitive library, `composeIcon`, and the `IconComposition`
shape a generator emits. **Opinion** (swappable) is `parseIconName` and everything it hardcodes:
the `--`/`---` grammar, the primitive keyword vocabulary, and the color ladder. `parseIconName` is
the blessed *default* generator, not engine law.

A generator is a pure `name → IconComposition` function. Alternatives (a hashed-identicon mode over
a seed, a domain-specific mark set) `registerIconGenerator(...)` and are tried after the default, so
one claims only the names the default declines; `<xtyle-icon>` resolves a name through that registry,
never through a hardwired parser. A variant vocabulary (different keywords, a different ladder) is a
whole new generator, not a knob on this one; the grammar's vocabulary is deliberately the default
generator's own, not a configurable surface. The default grammar above is one generator; it is not
the only one the engine can host.

## Accessibility

The `label` attribute is the accessible name. A labelled icon is `role="img"` with a `<title>`; an
unlabelled one is decorative and `aria-hidden`, a generated mark exactly like a built-in glyph, so an
adjacent text label carries the meaning and nothing announces the name's head or the raw spec.
