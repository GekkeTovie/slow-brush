# The Slow Brush drawing script

Slow Brush does not ask a model for a picture. It asks for a **drawing script**: a small JSON list of
brush commands that the studio checks and then paints on a canvas, one stroke at a time. This page is
the complete format, the brush pack, the rules the validator enforces, and the seven resident
painters' system prompts. Use it, remix it, or bring it to your own canvas.

## Format

The model replies with one JSON object — the arguments of the `draw_painting` tool published in
[`paint-tool-schema.json`](paint-tool-schema.json):

```json
{
  "title": "Lighthouse in fog",
  "strokes": [
    { "kind": "wash", "color": "ink", "x": 0, "y": 0, "w": 100, "h": 40, "opacity": 0.2 },
    { "kind": "curve", "color": "ink", "points": [[44, 40], [47, 52], [46, 80]], "width": 1.5, "brush": "ink", "taper": 0.3, "wetness": 0.7 }
  ]
}
```

Coordinates are `0..100` on a square sheet: x to the right, y down (`(0,0)` top-left, `(100,100)`
bottom-right). Every stroke has `kind` and `color`; every `line`, `curve` and `hatch` stroke may also
name a `brush` from the painter's brush pack and set its brush parameters.

| `kind` | Fields | What it paints |
| --- | --- | --- |
| `wash` | `x, y, w, h, opacity` | Soft translucent rectangle for sky, ground, fog or shadow. `opacity` 0.05–0.7, blurred edge. |
| `line` | `x1, y1, x2, y2, width` | Straight brush line. |
| `curve` | `points` (2–8 `[x, y]`), `width` | Smooth Catmull-Rom curve through the points. |
| `polygon` | `points` (3–14 `[x, y]`), `fill`, `width` | Filled or outlined polygon. |
| `ellipse` | `cx, cy, rx, ry, fill, width` | Filled or outlined ellipse. |
| `hatch` | `x, y, w, h, angle, gap, width` | Parallel shading lines inside a box. `angle` −90..90, `gap` 0.8–8. |
| `dot` | `x, y, r` | Soft round dab, lamp or star. `r` 0.3–12. |
| `seal` | `x, y, size, label` | The painter's stamp; `label` is 1–3 letters/digits. `size` 2.5–12. |

The `width` field is 0.3–6 on every stroke that takes one.

## Brush pack (`src/engine/brushes.ts`)

Twelve brushes, each a recipe on top of one tapered ribbon. A stroke's brush fields may sit at the top
level of the stroke or inside a `params` object.

| Brush id | Name | What it is for / when to choose it | Parameters that matter |
| --- | --- | --- | --- |
| `ink` | Sumi-e ink brush | Bold expressive contours, branches, roofs, waves; Japanese ink wash and any confident line | taper, pressure, wetness, opacity, grain, ragged |
| `quill` | Illumination quill | Fine dark outlines, vines, faces, folds and small detail in medieval manuscript work | taper, pressure, opacity, ragged |
| `charcoal` | Vine charcoal | Rough dry contours, dark accents and smudged shadows in charcoal sketches | taper, pressure, grain, opacity, ragged, wetness |
| `impasto` | Impasto oil brush | Thick textured strokes with visible bristles: sky, cloth, fruit, boats | taper, pressure, bristles, ragged, opacity, grain |
| `watercolour` | Watercolour round | Soft wet shapes, petals, leaves, hills and washes of colour | opacity, wetness, taper, ragged |
| `drybrush` | Dry flat brush | Scumbled texture, dry grass, rough walls, wood, spray and distance | bristles, grain, opacity, ragged, taper, pressure |
| `nib` | Calligraphy nib | Broad-thin strokes, reeds, stems, decorative strokes and strong graphic marks | pressure, opacity, ragged |
| `chalk` | Soft chalk | Highlights, light planes, soft accent strokes on charcoal paper | grain, opacity, pressure, taper, ragged |
| `gouache` | Flat gouache | Poster shapes, flat fills, bodies, banners and clear silhouettes | taper, pressure, opacity, ragged, grain |
| `woodcut` | Woodcut gouge | Hard carved outlines, fur, wave ridges, hatch accents in woodcut or linocut work | ragged, pressure, grain, opacity, taper |
| `stipple` | Stipple spray | Stars, dust, foam, gold dust, texture speckle and soft shadow dots | grain, opacity, pressure, taper |
| `pencil` | Graphite pencil | Light sketch lines, construction marks, hatching and soft grey detail | grain, opacity, taper, pressure, ragged |

Brush parameters (all optional, defaults come from the brush):

| Field | Range | Meaning |
| --- | --- | --- |
| `taper` | 0.05–1 | Share of the full width left at the tips; low = sharp tips |
| `pressure` | 0.3–2 | Pressure curve; high = narrow tips and a full belly, low = even width |
| `grain` | 0–1 | Texture grain: tooth, flecks and dry breaks |
| `opacity` | 0.15–1 | Paint opacity for the stroke (a `wash` keeps its own `opacity` 0.05–0.7) |
| `wetness` | 0–1 | Bleed, halo and soft edges |
| `bristles` | 0–24, whole number | Streaks for impasto, dry brush, chalk and pencil |
| `ragged` | 0–1 | How uneven the two edges of the ribbon are |

A brush selection only affects `line`, `curve` and `hatch` strokes; `wash`, filled shapes, `dot` and
`seal` keep their own look. A brush name that is unknown, or a real brush that is not in the painter's
pack, falls back to the painter's own brush and is counted as `fallback`; the sitting still finishes.

## Styles and brush packs

| Painter id | Style | Colours | Brushes (default first) | Paper | Budget |
| --- | --- | --- | --- | --- | --- |
| `vera` | Ink & wash | ink, vermilion | ink, drybrush, stipple, watercolour | `#ece3cf` | 64 |
| `pip` | Poster gouache | ink, tomato, teal, mustard, navy | gouache, nib, chalk, drybrush | `#f1e8d4` | 64 |
| `moss` | Watercolour | ink, sage, clay, sky, plum | watercolour, drybrush, stipple, pencil | `#f0ead9` | 96 |
| `hana` | Japanese ink wash (sumi-e) | ink, vermilion, gold | ink, nib, drybrush, stipple | `#f2ead8` | 56 |
| `aldric` | Medieval manuscript illumination | ink, vermilion, ultramarine, gold, verdigris | quill, gouache, ink, stipple, nib | `#efe2c4` | 80 |
| `cinder` | Charcoal sketch | ink, umber, ochre, crimson | charcoal, chalk, pencil, drybrush | `#e3dccb` | 72 |
| `otto` | Oil painting | ink, umber, ochre, ultramarine, crimson, gold | impasto, drybrush, gouache, nib, ink | `#e6d6b8` | 64 |

## What the validator does (`src/engine/script.ts`)

- Unknown `kind` → the stroke is dropped.
- A `color` that is not in the painter's own list → the stroke is dropped.
- Any coordinate, size, width, opacity, angle or gap outside its range → clamped back into range.
- Unknown or off-style `brush` → falls back to the painter's default brush and counts in `fallback`.
- Brush parameters outside their range → clamped back into range and counted; a wash's own `opacity`
  is never treated as brush opacity.
- `polygon` is capped at 14 points, `curve` at 8.
- A script is capped at **160 strokes**; extra strokes are removed and reported.
- Fewer than **3 usable strokes** left → the script is rejected and the model is asked once more.
- `seal.label` is upper-cased and stripped to `A–Z0–9`, max 3 characters.
- The painter id is always the one the player chose; the model cannot switch painters.

## Studio audit (`auditScript` in `src/engine/audit.ts`)

A drawable script is not yet a good painting. After validation, the studio audit checks the script
against the composition rules and sends concrete issues back to the model for one repair round
before giving up or falling back to the next model. It rejects:

- more than the painter's stroke budget (Vera 64, Pip 64, Moss 96, Hana 56, Aldric 80, Cinder 72,
  Otto 64; hard validator cap stays 160), or fewer than **12 strokes**;
- fewer than **3 washes**, no broad sky wash (wide wash starting at `y ≤ 25`), no ground wash
  (wide wash starting at `y ≥ 45`, area ≥ 600) or broad ground hatch (`y ≥ 55`, `h ≥ 6`), or a first
  stroke that is not a wash;
- a missing seal, more than one seal, or a seal that is not the last stroke;
- a solid **ink-filled** polygon or ellipse larger than 3.5 % of the sheet (or over 10 % of the sheet
  in total) — the black-blob failure;
- 4 or more outlines of width ≥ 3.2 that make up 20 % of all outline strokes;
- only one colour in the script, or fewer than 3 strokes in an accent colour (anything except `ink`
  and `navy`);
- a main subject (all non-wash, non-seal strokes) smaller than 25 × 20 units or centred outside the
  middle 15..85 box;
- strokes dropped for an unknown kind or colour, two or more clamped values, or truncated strokes,
  reported from the validator.

## Fixed studio palette

| Name | Hex | Vera | Pip | Moss | Hana | Aldric | Cinder | Otto |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ink` | `#1d1a17` | yes | yes | yes | yes | yes | yes | yes |
| `vermilion` | `#b23a2a` | yes | | | yes | yes | | |
| `tomato` | `#e2532f` | | yes | | | | | |
| `teal` | `#1f7a7a` | | yes | | | | | |
| `mustard` | `#e0a92f` | | yes | | | | | |
| `navy` | `#24324d` | | yes | | | | | |
| `sage` | `#7d9a6b` | | | yes | | | | |
| `clay` | `#c07a56` | | | yes | | | | |
| `sky` | `#9db8b0` | | | yes | | | | |
| `plum` | `#7a4f6a` | | | yes | | | | |
| `gold` | `#c99a2e` | | | | yes | yes | | yes |
| `ultramarine` | `#274690` | | | | | yes | | yes |
| `crimson` | `#8e2a2a` | | | | | | yes | yes |
| `umber` | `#5a3b26` | | | | | | yes | yes |
| `ochre` | `#c08a3e` | | | | | | yes | yes |
| `verdigris` | `#3d8a7a` | | | | | yes | | |

## Timing

Each stroke has a base duration: line 150 ms, curve 200 ms, polygon 230 ms, ellipse 200 ms, hatch
280 ms, wash 340 ms, dot 70 ms, seal 420 ms. A seeded wobble of ±14 % per stroke and a 35–80 ms gap
between strokes make the same script feel hand-made. The same script plus the same seed always gives
the same timeline.

The renderer adds small hand-made touches without changing the script: `line` and `curve` strokes are
filled as tapered brush ribbons (pressed-down middle, lifted ends) with a faint low-frequency tremor
whose amplitude stays under 0.3 units and whose endpoints stay pinned, then passed to the brush recipe
named on the stroke; `wash` strokes are multiply-blended soft blobs with a feathered bleed and a
tighter pigment body; `hatch` lines sit at 82 % opacity. The same script and seed always give the same
picture.

## The seven painter prompts

The full shared guide is generated by `schemaGuide()` in `src/data/painters.ts` (the source of truth,
with the painter stroke budget filled in per painter). It keeps the format above and adds the hard
composition rules:

1. Horizon and ground first: pick one horizon at y 42..68, wash the sky, wash the ground, add one or
   two shadow/glow washes. Never leave the subject floating on bare paper.
2. One main subject, about a third of the sheet, centred near x 35..65 / y 35..65, spanning about
   25..55 units, with 8..12 units of margin.
3. Moon or light source: 2..3 layered washes plus one crisp shape and a few tiny dots; never a single
   random dot in an empty sky.
4. Trees and foliage: a trunk that meets the ground plus a crown of 5..12 overlapping ellipse or
   curve clusters (rx/ry 4..11) with a soft wash behind them. No random loops or scribbles.
5. Buildings: NEVER large solid ink fills. Contour (polygon outlines/lines), one soft wash, small
   details; small filled shapes only for windows, doors and lamps.
6. Colour balance: ink for lines and accents; accent colours for one focal point plus 2..5 small
   repeats. Never make the whole picture one dark colour.
7. Fixed order: washes → big masses → contours → details → dots → seal last.
8. Stroke budget: at most 64 (Vera, Pip, Otto), 56 (Hana), 72 (Cinder), 80 (Aldric) or 96 (Moss);
   aim for 32..budget.
9. Readable silhouettes with space between groups; no text except the seal label.

The schema guide also carries the **BRUSH PACK** section: one line per brush (what it is for, when to
choose it, which parameters it accepts), the parameter ranges, the rule to use only brushes from the
style's own pack and the rule to match the brush to the job and vary width, taper and pressure.

Each painter prompt ends with one worked **few-shot example** from `src/data/painterExamples.ts`:

- **Vera:** "a small cottage on the edge of a small mound surrounded by thick leaved oaks, moon
  shining over the whole view" — 59 strokes, the composition from the quest feedback.
- **Pip:** "a small ferry crossing the harbour under a big moon" — 46 strokes.
- **Moss:** "an old pear tree beside a garden wall in late afternoon" — 58 strokes.
- **Hana:** "a red-crowned crane in morning mist" — 35 strokes, brushes ink, nib, drybrush, stipple.
- **Aldric:** "a hare in a walled garden under a gold sky" — 56 strokes, brushes quill, gouache, stipple, nib.
- **Cinder:** "an old fishing boat on a winter shore" — 49 strokes, brushes charcoal, drybrush, pencil, chalk.
- **Otto:** "a fishing harbour at dusk" — 51 strokes, brushes impasto, drybrush, nib.

The unit tests run every example through the same validator and studio audit as live scripts.

### Vera Vellum — ink & wash (`vera`, colours `ink`, `vermilion`)

A confident urban sketcher working at night: washes in ink for sky, ground, fog and soft masses;
0.6..2.0 width contours (2..2.6 only for trunks); ellipse outlines and curve clusters for foliage;
vermilion for the single warm focal point and the `VV` seal. Never fills a building or large shape
solid with ink. Typical sitting: 32 to 64 strokes.

### Pip Poster — flat gouache (`pip`, colours `ink`, `tomato`, `teal`, `mustard`, `navy`)

Night streets, harbours, trams, big moons and bold flat poster shapes. Large sky wash and sea/ground
wash first, then the moon (mustard wash halo + ellipse + dots), then coloured shapes (teal, tomato,
mustard), windows, lights, rails and outlines, dots for lamps and stars, and the `PP` seal. Keeps dark
navy or ink fills small. Typical sitting: 32 to 64 strokes.

### Moss — watercolour (`moss`, colours `ink`, `sage`, `clay`, `sky`, `plum`)

Gardens, windowsills, fruit, leaves, trees and weather. Layered translucent washes for sky, ground,
wall or window light; ellipses and curves for organic forms; many dots of varying radius as petals,
seeds and dew; the `M` seal. Uses `watercolour` for soft stems, petals and foliage, `drybrush` for
grass and twigs, `stipple` for pollen and seed heads, `pencil` for light stems. Never fills a large
shape solid with ink. Typical sitting: 40 to 96 strokes.

### Hana Sumi — Japanese ink wash, sumi-e (`hana`, colours `ink`, `vermilion`, `gold`)

Loaded ink brush on rice paper: generous washes as mist and water, a few bold ink strokes for pines,
reeds, roofs, waves and the subject, `nib` for stems and calligraphic marks, `drybrush` for rock and
mist edges, `stipple` for spray and gold dust. One `vermilion` sun or accent, `gold` flecks, empty
paper as breathing space, the `HS` seal. Typical sitting: 24 to 56 strokes.

### Brother Aldric — medieval manuscript illumination (`aldric`, colours `ink`, `vermilion`, `ultramarine`, `gold`, `verdigris`)

Flat jewel-bright pictures with a fine dark `quill` outline, solid vermilion, ultramarine and
verdigris fills, `gouache` bands and banners, and gold leaf with `gold` fills and `stipple` stars.
Ink only for short contours and accents, never big fills. The `BA` seal. Typical sitting: 36 to 80
strokes.

### Cinder — charcoal sketch (`cinder`, colours `ink`, `umber`, `ochre`, `crimson`)

Fast tonal sketches on toothed paper: umber and ink washes as tonal masses, `charcoal` for rough
contours and dark accents, `drybrush` for weather and moor grass, `pencil` for light rigging and
construction, `chalk` in ochre for the one warm highlight, crimson for one focal accent and the `CS`
seal. Typical sitting: 28 to 72 strokes.

### Otto Impasto — oil painting (`otto`, colours `ink`, `umber`, `ochre`, `ultramarine`, `crimson`, `gold`)

Loaded `impasto` strokes with visible bristles for sky, clouds, water and cloth; `gouache` and
`impasto` over filled shapes so forms stay painterly; `drybrush` for sparkle and rough texture;
`nib` and `ink` only for thin dark accents like masts and rails. Thick, warm, full of light; the `OI`
seal. Typical sitting: 32 to 64 strokes.

## User message

```text
Paint this for tonight's sitting: "<prompt>".
Plan the composition before you write: horizon height, one main subject at about a third of the sheet, where the light comes from, and the ground plane. Let the seed <seed> guide small choices such as placement, weather and time of day; do not mention the seed or the sheet in the picture. Write the JSON drawing script now.
```

## Model and retry

The app asks `openai/gpt-6.2-sol` first (a stronger Quest-credit text model than the old
`openai/gpt-5.4-nano` fallback, checked against `GET https://gen.pollinations.ai/models` on
2026-12-23). A bad reply (not JSON, rejected by the validator, or rejected by the studio audit) is sent
back once with the concrete issues; if that fails or the primary is unavailable, `openai/gpt-5.4-nano`
gets one try. Anonymous calls to `gen.pollinations.ai` return HTTP 401 (`A valid API key is required`),
so live sittings require Pollinations sign-in. `src/engine/probe.test.ts` (`PROBE_MODELS=1`) compares
candidate models with the cottage prompt and writes `docs/model-probe.json`.

## Add your own painter

1. Add an entry to `PAINTERS` in `src/engine/script.ts` with a new id, name, role, style, blurb,
   allowed colours, paper colour, accent colour and its brush list (`brushes`, `defaultBrush`).
2. Add its style paragraph to `PAINTER_STYLE` in `src/data/painters.ts`, a stroke budget to
   `PAINTER_STROKE_LIMIT` in `src/engine/audit.ts`, and a worked example to
   `src/data/painterExamples.ts` (the tests check that it passes validation and the audit).
3. Optionally add a hand-written specimen to `src/data/specimens.ts` so visitors can watch it for free.
4. To add a brush, add a recipe to `BRUSHES` and `drawBrushStroke` in `src/engine/brushes.ts`; the tool
   schema, prompt guide and tests pick it up from `BRUSH_IDS`.
5. Run `npm run typecheck && npm test && npm run build`.

## Model guidance and repair

- The system prompt is built by `painterSystemPrompt()` in `src/data/painters.ts`: persona, style and
  brush list, the schema guide with the BRUSH PACK section, and one worked example.
- The reply is checked as the arguments of the `draw_painting` tool (`src/engine/toolSchema.ts`):
  shape, kinds, painter colours, coordinates, brush names and brush parameters.
- Unknown or off-style brushes fall back to the style brush; out-of-range numbers clamp. Both are
  counted and shown in the stroke panel.
- A not-JSON reply, fewer than 3 usable strokes or an audit failure goes back to the same model once
  with the concrete issues (`buildFeedbackMessages`); if that still fails, or the primary model is
  unavailable, the fallback model gets one try.
