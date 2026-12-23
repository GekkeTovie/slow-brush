# Slow Brush

[![Made with pollinations.ai](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai/?ref=badge)

**Seven painters. Twelve brushes. One easel. Every brushstroke in view.**

Slow Brush is a browser-only attic studio built for Pollinations quest
[#23937: Watch an AI paint by hand](https://github.com/pollinations/pollinations/issues/23937).
You give a resident painter a subject. The text model writes a **drawing script** — a short list of
brush commands, each naming a brush from that painter's brush pack — and the studio paints it on a
real canvas one stroke at a time: washes, ink lines, curves, hatching, dots and a red seal. The brush
pack turns one generic mark into twelve tools with their own character, from sumi-e ink, illumination
quill and charcoal to impasto oil, watercolour and stipple spray. You can pause, scrub the timeline,
slow it down, speed it up, repaint with a new seed, save a PNG or save the whole sitting as an
animation.

- **Watch:** https://slow-brush.vercel.app
- **Source:** https://github.com/GekkeTovie/slow-brush
- **Quest:** https://github.com/pollinations/pollinations/issues/23937
- Built by [GekkeTovie](https://github.com/GekkeTovie). MIT licence.

![Slow Brush on desktop](docs/screenshots/desktop.jpg)

## What you can do

- **Watch a free specimen right away.** Seven hand-written drawing scripts (one per style: ink &
  wash, poster gouache, watercolour, sumi-e crane, medieval illumination, charcoal boat and oil
  harbour) paint themselves on the easel. They make zero network calls and need no sign-in.
- **Give a painter a subject.** Type your own or pick one of the studio's twenty prompt cards (the 12
  classic cards plus 8 style cards for sumi-e, illumination, charcoal and oil). Choose one of the
  seven style cards, each showing its brushes, and press **Paint**. One text-model call returns the
  script with a brush choice and brush parameters for every drawn mark.
- **Watch it paint by hand.** Every stroke is drawn in order with eased timing, a visible brush tip,
  a paper grain, a lamp glow and a vignette. Contour lines and curves are painted as tapered brush
  ribbons with a faint hand tremor, washes are multiply-blended soft blobs with a feathered bleed
  and a tighter pigment body, and hatching sits softly on the paper. Pause, scrub the timeline,
  switch speed (0.5×, 1×, 2×, 4×), repaint with a new seed, save a PNG, save the whole sitting as a short
  animation or copy a share line.
- **See how the model drew this.** A panel counts the validated script by stroke kind (lines, curves,
  washes, dabs, the seal), shows a **Brushes picked** chart with the real brush of every drawn mark,
  and reports any strokes the studio dropped or clamped or any unknown brush name that fell back to
  the style's own brush.
- **Keep a studio wall.** Your last six live paintings hang as thumbnails, stored in `localStorage` as
  their drawing scripts so the studio can paint them again when you click one.
- **Read the rules of the studio.** Unknown commands and colours outside a painter's palette are
  dropped; coordinates are clamped to the sheet; the script is capped at 160 strokes, and a
  composition audit rejects known faults before a script is painted.

## Brush pack and styles

Every painter is a style with its own palette, paper and brush pack. The brush engine is one small
module (`src/engine/brushes.ts`): each brush draws a tapered ribbon (taper, pressure curve, ragged
edges) and then adds its own character. `line`, `curve` and `hatch` strokes carry the brush; washes,
filled shapes, dots and the seal keep their own look. A stroke may set any brush parameter, clamped by
the validator: `taper` 0.05–1, `pressure` 0.3–2, `grain` 0–1, `opacity` 0.15–1, `wetness` 0–1,
`bristles` 0–24 (whole number) and `ragged` 0–1. Missing fields use the brush's own defaults.

| Brush id | Name | Character | Default taper / pressure / grain / opacity / wetness / bristles / ragged |
| --- | --- | --- | --- |
| `ink` | Sumi-e ink brush | Sharp tapered loaded ink, wet bleed at the start, flying-white flecks at the dry tail | 0.30 / 1.20 / 0.25 / 0.96 / 0.65 / 5 / 0.30 |
| `quill` | Illumination quill | Fine crisp even pen line for dark outlines and small detail | 0.85 / 0.45 / 0.05 / 1.00 / 0.05 / 1 / 0.08 |
| `charcoal` | Vine charcoal | Rough dry stick: smudge halo, heavy grain flecks, ragged broken edges | 0.45 / 0.90 / 0.90 / 0.82 / 0.12 / 5 / 0.85 |
| `impasto` | Impasto oil brush | Thick paint with visible bristle streaks, light ridges and dark grooves | 0.55 / 1.10 / 0.35 / 1.00 / 0.18 / 12 / 0.40 |
| `watercolour` | Watercolour round | Multiply-blended soft ribbon with feathered bleed and a tighter pigment body | 0.40 / 0.80 / 0.20 / 0.50 / 0.95 / 3 / 0.50 |
| `drybrush` | Dry flat brush | Bristle streaks that skip and break across the paper tooth | 0.60 / 0.75 / 0.85 / 0.70 / 0.08 / 12 / 0.90 |
| `nib` | Calligraphy nib | Broad-edged nib: thick on one diagonal, hairline on the other | 0.80 / 0.60 / 0.05 / 1.00 / 0.08 / 2 / 0.12 |
| `chalk` | Soft chalk | Powdery light body with pale tooth flecks | 0.50 / 0.65 / 0.95 / 0.78 / 0.05 / 4 / 0.70 |
| `gouache` | Flat gouache | Clean opaque matte body with a slightly ragged edge | 0.55 / 0.85 / 0.12 / 0.97 / 0.25 / 4 / 0.20 |
| `woodcut` | Woodcut gouge | Hard carved line with nicked ragged edges and small breaks | 0.75 / 0.55 / 0.35 / 1.00 / 0.04 / 2 / 0.65 |
| `stipple` | Stipple spray | Trail of dots, dense on the path and thinner at the edges | 0.60 / 0.70 / 0.60 / 0.85 / 0.20 / 0 / 0.30 |
| `pencil` | Graphite pencil | Three light passes with grainy tooth for sketch lines | 0.50 / 0.60 / 0.80 / 0.62 / 0.04 / 3 / 0.50 |

| Painter | Style | Brushes in the pack (default first) | Paper |
| --- | --- | --- | --- |
| **Vera Vellum** | Ink & wash | `ink`, `drybrush`, `stipple`, `watercolour` | `#ece3cf` |
| **Pip Poster** | Poster gouache | `gouache`, `nib`, `chalk`, `drybrush` | `#f1e8d4` |
| **Moss** | Watercolour | `watercolour`, `drybrush`, `stipple`, `pencil` | `#f0ead9` |
| **Hana Sumi** | Japanese ink wash (sumi-e) | `ink`, `nib`, `drybrush`, `stipple` | `#f2ead8` |
| **Brother Aldric** | Medieval manuscript illumination | `quill`, `gouache`, `ink`, `stipple`, `nib` | `#efe2c4` |
| **Cinder** | Charcoal sketch | `charcoal`, `chalk`, `pencil`, `drybrush` | `#e3dccb` |
| **Otto Impasto** | Oil painting | `impasto`, `drybrush`, `gouache`, `nib`, `ink` | `#e6d6b8` |

How the model is guided and kept safe:

- **Prompt guide:** every system prompt gets one compact line per brush (`BRUSH_GUIDE`): what the brush
  is for, when to choose it and which parameters it accepts, plus the painter's style name, its own
  brush list and a rule to pick the brush that fits the job and vary width, taper and pressure.
- **Tool definition:** `src/engine/toolSchema.ts` defines the `draw_painting` function tool (title plus
  strokes, stroke kinds, the twelve-brush enum and every parameter range with min/max). The same
  schema is published as `community/paint-tool-schema.json`. The generation flow validates every
  reply with `checkPaintToolArgs` (`validateScript`).
- **Safe fallback:** an unknown brush name, or a real brush that is not in the painter's pack, falls
  back to the style's own brush and is counted (`fallback`) — the sitting still finishes. Out-of-range
  parameters are clamped and counted. The panel shows both in its tidy-up note. A reply that is
  unusable (not JSON, too few strokes, failed audit) still goes through the one repair round and the
  fallback model chain.
- **Bug fixed while building this:** a wash's `opacity` is its water dilution (0.05–0.7), not brush
  opacity. The validator keeps the wash opacity out of the brush-parameter clamps and never lets
  brush defaults overwrite it; existing wash-heavy scripts still validate with zero clamps.

## Animation export

**Save animation** sits next to **Save PNG** and records the whole sitting from empty paper to the seal
as a short silent video that is easy to drop in a chat. The export shows only the canvas: the paper
grain, the lamp glow, the vignette and the brush tip, stroke by stroke, with no buttons or cursor.

- **Format:** WebM (VP9, VP8 as fallback) recorded in the browser with `MediaRecorder` and
  `canvas.captureStream`, with MP4 (H.264) as the fallback for browsers that record MP4 but not WebM
  (Safari). No server, no library, no upload.
- **Why not GIF, APNG or animated WebP:** browsers cannot encode animated WebP from a canvas; GIF and
  APNG would need a hand-written encoder, and a 256-colour GIF turns the soft washes and paper grain
  into banding and grows far past a few MB. WebM keeps the grain and stays small.
- **Pace:** 720×720 at 24 fps and a fixed 2× timeline speed, independent of the studio speed and pause
  buttons. The finished painting rests for about 0.7 s at the end. Very long scripts are sped up to
  fit 15 s of painting.
- **Size:** about 0.2–0.5 MB for a specimen (a 24-stroke sitting came out at 191 kB, a 41-stroke
  sitting at 460 kB), well under a few MB.
- **Feedback:** the button shows `Recording… 42%` and a progress bar while it runs and is disabled so
  a second click cannot start another recording. A 720×720 24 fps recording takes about as long as the
  animation (4–8 s for a normal sitting).

## The cast

| Painter | Style | Colours | Temperament |
| --- | --- | --- | --- |
| **Vera Vellum** | Ink & wash | `ink`, `vermilion` | Confident pen lines, smoky washes, one red accent and a `VV` seal. Buildings, weather, lighthouses. |
| **Pip Poster** | Poster gouache | `ink`, `tomato`, `teal`, `mustard`, `navy` | Bold flat shapes and poster colours. Night streets, trams, big moons, a `PP` seal. |
| **Moss** | Watercolour | `ink`, `sage`, `clay`, `sky`, `plum` | Slow layered washes, wet dabs, stems and dew. Gardens, fruit, windowsills, an `M` seal. |
| **Hana Sumi** | Japanese ink wash (sumi-e) | `ink`, `vermilion`, `gold` | Bold loaded strokes, empty paper as mist, one red sun and a few gold flecks. Cranes, pines, mountains, an `HS` seal. |
| **Brother Aldric** | Medieval manuscript illumination | `ink`, `vermilion`, `ultramarine`, `gold`, `verdigris` | Fine quill outlines, flat jewel fills and gold leaf stars. Hares, walled gardens, towers, a `BA` seal. |
| **Cinder** | Charcoal sketch | `ink`, `umber`, `ochre`, `crimson` | Rough charcoal, soft smudge, one chalk highlight and one warm accent. Harbours, moors, old boats, a `CS` seal. |
| **Otto Impasto** | Oil painting | `ink`, `umber`, `ochre`, `ultramarine`, `crimson`, `gold` | Thick bristle-marked brushstrokes and warm light. Harbours at dusk, orchards, tables, an `OI` seal. |

![Seven styles side by side](docs/screenshots/brush-pack/styles-side-by-side.jpg)

Each painter's full system prompt, the brush pack, the `draw_painting` tool schema and the complete
script format live in [`community/drawing-script.md`](community/drawing-script.md).

## How Pollinations is used

Pollinations is the only backend. Hosting is static Vercel; there is no server, database or function of
our own. The browser talks directly to three Pollinations surfaces:

| Purpose | Endpoint | Notes |
| --- | --- | --- |
| Sign in / pay | `https://enter.pollinations.ai/authorize`, `/api/oauth/token`, `/api/oauth/userinfo` | OAuth 2.0 authorization code with PKCE (`S256`). |
| Drawing scripts | `POST https://gen.pollinations.ai/v1/chat/completions` | OpenAI-compatible chat completions with `response_format: { "type": "json_object" }`. |

Model chain (checked against `GET https://gen.pollinations.ai/models` on **2026-12-23**):

| Role | Model | Why |
| --- | --- | --- |
| Primary | **`openai/gpt-6.2-sol`** | Stronger model than nano for composition and instruction-following, `paid_only: false`, supports `response_format` and `reasoning_effort`, 99.93 % success over 1,497 requests. |
| Fallback | **`openai/gpt-5.4-nano`** | The previous cheap model. Used once when the primary is unavailable (402/403/404/429/5xx, timeout) or still fails the studio check. |
| Other free candidates | `openai/gpt-6.3-astra`, `moonshotai/kimi-k3.1-pro`, `deepseek/deepseek-v4.1-flash-1017`, `mistralai/mistral-large-4` | All `paid_only: false`; measured with `src/engine/probe.test.ts` (see below). |

Every sitting uses one chat call with `max_tokens: 5200` and `reasoning_effort: "minimal"`. The studio
checks the reply (see [Quality gate](#quality-gate)). If the JSON or the composition audit fails, the
concrete issues are sent back to the same model once; if that still fails, or the primary model is
unavailable, the fallback model gets one try. A 401 stops at once (trying another model cannot fix an
ended session).

List prices from `GET https://gen.pollinations.ai/models` on **2026-12-23**:

| Model | Prompt / 1M | Cached prompt / 1M | Completion / 1M |
| --- | --- | --- | --- |
| `openai/gpt-6.2-sol` | $1.50 | $0.075 | $7.50 |
| `openai/gpt-5.4-nano` (fallback) | $0.15 | $0.015 | $0.9375 |

A typical script is about 3,500–5,000 prompt tokens (style, schema guide, brush pack guide, worked
example and prompt) and about 1,500–2,500 completion tokens of JSON, so **one sitting costs roughly
$0.02–$0.04** on the primary model at list prices (a repaired sitting uses two calls). No image model is called. **A live
signed-in sitting and a live payment have not been measured yet** — see
[Development status](#development-status).

### Quality gate

After the schema validator (`src/engine/script.ts` → `validateScript`) the studio runs
`auditScript` (`src/engine/audit.ts`). A script with issues is not painted; the issues go back to the model as targeted
feedback. The audit rejects:

- more than the painter's stroke budget (Vera 64, Pip 64, Moss 96, Hana 56, Aldric 80, Cinder 72,
  Otto 64) or fewer than 12 strokes;
- fewer than 3 washes, no broad sky wash, no ground wash or broad ground hatch, or a first stroke
  that is not a wash;
- a missing seal, more than one seal, or a seal that is not the last stroke;
- a solid ink-filled shape over 3.5 % of the sheet (or over 10 % in total) — the "black blob" failure;
- 4 or more very thick outlines (width 3.2+) making up 20 % of all outlines;
- only one colour, or fewer than 3 accent-colour strokes;
- a subject smaller than 25 × 20 units or pinned to the edge;
- strokes dropped for a bad kind/colour, two or more clamped values, or truncated strokes.

A bad brush name or an off-style brush is **not** an audit failure: the validator falls back to the
style's own brush, counts it in `fallback`, and the sitting finishes. Bad brush parameter values are
clamped; two or more clamped values still trigger the repair round, and the clamped strokes are kept.

The studio stroke budgets live in `src/engine/audit.ts` (`PAINTER_STROKE_LIMIT`). The painter prompts
in `src/data/painters.ts` carry the hard composition rules: horizon and ground
wash first, one main subject at about a third of the sheet, moons built from layered washes plus a
crisp accent, tree crowns from 5–12 overlapping ellipse/curve clusters around a trunk, buildings as
contour + wash + accents (never solid ink fills), fixed order washes → masses → contours → details →
seal, and a stroke budget. Each painter also gets one worked few-shot script from
`src/data/painterExamples.ts` (checked by the same validator and audit in the tests).

### Model probe and the anonymous 401

`src/engine/probe.test.ts` sends the same prompt (Merlijn's cottage prompt) to the six candidate
models for a fixed number of repetitions and writes `docs/model-probe.json` (status, latency, JSON
validity, audit issues, stroke count). Run it with a Pollinations key:

```bash
POLLINATIONS_API_KEY=… PROBE_MODELS=1 npx vitest run src/engine/probe.test.ts
```

Without a key, every candidate returns **HTTP 401** (`A valid API key is required` from
`gen.pollinations.ai/v1/chat/completions`; the app maps that to "Your Pollinations session has ended").
The run from this workspace is saved in `docs/model-probe.json`: all six candidates returned 401, so
the live output quality of the candidates is **not yet measured** here. The model choice above is
based on the live model list (strength, `paid_only: false`, JSON/response-format support, health),
not on a measured side-by-side script comparison.

### Sign-in and payment

- **Sign in with Pollinations** starts `https://enter.pollinations.ai/authorize` with
  `response_type=code`, `scope=profile usage`, `models=text`, `budget=3`, `expiry=7`, a per-login
  `state`, and an `S256` code challenge. The redirect URI is the current origin plus pathname, with no
  query or hash.
- A publishable App Key can be supplied at build time as `VITE_POLLINATIONS_APP_KEY=pk_…`; it is sent
  as `client_id`. Without it, sign-in still starts and shows the site's hostname. **Never put a secret
  `sk_…` key in this frontend.**
- The callback `?code=…&state=…` is handled once in `src/main.tsx` before React mounts, so StrictMode
  cannot exchange the code twice. The code is exchanged at `/api/oauth/token` with the PKCE verifier;
  the name comes from `/api/oauth/userinfo`.
- The access token lives only in `sessionStorage` for the tab, is sent only to Pollinations, and ends
  with the session (there is no refresh token). No token reaches our hosting, logs, URLs or
  `localStorage`.
- The sitting is paid from the player's own Pollinations balance through Pollinations Pay. Scope
  `profile usage` is requested so the consent screen can show who is signing in; the app does not call
  the account API.

## Open for the community

Everything that makes a painter is plain text in this repo:

- [`community/drawing-script.md`](community/drawing-script.md) — the full JSON drawing-script schema,
  the brush pack and its parameters, the `draw_painting` tool, what the validator clamps, drops and
  falls back, timing weights, the fixed palette, **all seven painter system prompts** and a guide to adding your own painter.
- [`community/prompt-cards.json`](community/prompt-cards.json) — the studio's 20 prompt cards
  (`id`, `text`, `mood`, optional `style`). The app's deck (`src/data/promptCards.ts`) must stay identical; a unit test
  checks this.
- [`src/data/specimens.ts`](src/data/specimens.ts) — seven hand-written specimen scripts (one per
  style) that are open to remix and make no network calls.
- [`community/paint-tool-schema.json`](community/paint-tool-schema.json) — the `draw_painting` function
  tool schema (stroke kinds, brush enum, parameter ranges) as plain JSON.

If you add a painter, a brush or a prompt card, open a PR or fork the format for your own canvas.
The seven few-shot example scripts live in `src/data/painterExamples.ts` (the four brush-pack styles
in `src/data/styleScripts.ts`) and are rendered by the build-only gallery in
`scripts/render-gallery.ts`.

## Run locally

Needs Node 20 or newer.

```bash
npm install
npm run dev        # http://localhost:3007
npm run typecheck  # tsc -b --pretty false
npm test           # vitest run
npm run build      # tsc -b && vite build  -> dist/
npm run preview    # serves dist/ on http://localhost:4191
```

### Browser smoke test

`e2e/smoke.mjs` starts the preview server, drives Chromium with Playwright at 1280×900 and 390×844,
fails on any console error or page error, and writes JPEG screenshots to `docs/screenshots/`.

```bash
npm run build
npm run e2e
```

In this cloud workspace Playwright and Chromium live outside the app folder, so the script runs with:

```bash
FONTCONFIG_FILE=/tmp/fonts.conf \
LD_LIBRARY_PATH=/tmp/sysroot/usr/lib/x86_64-linux-gnu:/tmp/sysroot/lib/x86_64-linux-gnu \
NODE_PATH=/tmp/pw/node_modules \
node e2e/smoke.mjs
```

The render gallery (`scripts/render-gallery.ts`) paints the seven specimens and the seven few-shot
examples with the real renderer at their final frame:

```bash
npx vite build --config scripts/vite.gallery.config.ts   # -> ../tools/gallery-dist
# serve that folder and screenshot each canvas; previews are in docs/screenshots/examples/
```

## Tests

`npm test` runs 96 unit tests in eight files, plus one live probe test that is skipped unless
`PROBE_MODELS=1`:

- `src/engine/script.test.ts` — stroke validation: clamps, unknown kinds, palette and painter colour
  rules, point caps, seal labels, 3-stroke minimum, 160-stroke cap, fenced JSON parsing; timeline
  determinism (same script + seed → same fingerprint), ordering, `progressAt`, easing, stroke counts.
- `src/engine/audit.test.ts` — studio audit: every few-shot example and every specimen passes; no
  washes, missing/misplaced seal, solid ink blob, stroke budget, heavy outlines, one-colour scripts,
  tiny/edge subjects, dropped/clamped meta and missing ground are rejected with readable issues.
- `src/engine/animate.test.ts` — animation frame plan: fixed fps and speed, monotonic timeline,
  last frame at the seal, hold frames, cap for very long scripts, minimum length, empty timeline,
  every specimen planned at a pleasant length; MIME choice (WebM VP9 → VP8 → MP4), extensions and
  file names.
- `src/engine/render.test.ts` — coordinate mapping, Catmull-Rom curve sampling, length-based polyline
  truncation, hatch line spacing and rotation, brush tip travel for every stroke kind, deterministic
  hand wobble with pinned endpoints, brush pressure taper, ribbon outline geometry.
- `src/engine/brushes.test.ts` — brush pack: twelve named brushes with defaults inside range and all
  different, prompt guide lines, brush selection and fallback (unknown, off-style, `round` alias),
  parameter clamping (flat and nested `params`), taper and pressure curve maths, every style's brush
  list, and a fake-canvas render of every brush proving distinct call patterns, finite numbers and
  deterministic output.
- `src/engine/toolSchema.test.ts` — `draw_painting` tool schema (kinds, brush enum, parameter
  ranges, integer bristles) matches `community/paint-tool-schema.json`; every example passes as tool
  arguments with no fallback; every painter prompt carries the brush guide and its style; a bad brush
  name and wild values fall back and clamp without repair; a sitting with an invented brush still
  finishes on the primary model; junk tool arguments never throw.
- `src/engine/gallery.test.ts` — studio wall round-trip, newest first, six-entry cap, de-duplication,
  corrupt storage and blocked storage handling.
- `src/data/specimens.test.ts` — painter prompts (including rules and worked example), prompt cards
  matching the open JSON (20 cards), specimen validity, one specimen per style, note contents and
  brush use of the four new styles; `requestPainting` primary model request, feedback repair round,
  fallback to nano, immediate stop on 401, fenced JSON, error copy.
- `src/engine/probe.test.ts` — skipped by default; live model comparison against the cottage prompt.

The browser smoke test (`e2e/smoke.mjs`, 62 checks) covers:

1. Signed-out desktop: the Vera specimen paints itself to the end, the canvas holds real paint
   (1024×1024, many colour buckets, ink and warm samples), the stroke panel lists 24 strokes by kind,
   the wall is empty, zero console errors. Seven style cards are offered and each lists its brushes;
   the prompt deck holds 20 cards (the 12 classic ones plus 8 style cards). **Save animation** shows a
   progress bar, disables itself while recording, downloads `slow-brush-<title>.webm` with EBML magic
   bytes `1a 45 df a3` and a reasonable size, then enables itself again and confirms the save.
   Then the **sumi-e specimen** paints 35 strokes to the end, the brush panel lists the real brushes
   picked (Sumi-e ink brush, Calligraphy nib, Dry flat brush, Stipple spray), the canvas shows ink,
   vermilion and gold, and **Save PNG** downloads a valid PNG.
2. Sign-in gate and OAuth URL: pressing Paint signed-out opens the gate with the Pollinations Pay
   explanation and makes no request; the sign-in button lands on `enter.pollinations.ai/authorize`
   with code + PKCE S256, `scope=profile usage`, `models=text`, `budget=3`, `expiry=7`, a state token,
   the right `redirect_uri`, and no secret or fragment.
3. Signed-in (stubbed chat endpoint): the request carries the tab token as a Bearer header, uses
   `openai/gpt-6.2-sol`, JSON object mode, Hana Sumi's system prompt with the brush pack guide and
   style line, and the prompt text. The stub reply is the sumi-e example with one invented brush name
   (`glitter`) and one impossible taper (9); the studio falls back to the style brush, clamps the
   value, reports both in the tidy-up note, paints 35 strokes, shows the brushes picked, hangs the
   painting on the wall; scrubbing the timeline pauses, resuming finishes without duplicating the
   wall entry; zero console errors.
4. Mobile 390×844: the Moss specimen paints 41 strokes to the end, no horizontal overflow, every
   button (including **Save animation**) is at least 32 px high, the canvas holds real paint,
   **Save animation** downloads a valid WebM, zero console errors.
5. An anonymous probe records today's answer from the free endpoint (401).

Screenshots in `docs/screenshots/`: `desktop.jpg`, `desktop-sumi-e.jpg`, `desktop-live.jpg`,
`mobile.jpg`, `mobile-studio.jpg`; `docs/screenshots/brush-pack/` holds `style-cards.jpg` (the seven
style cards with brush chips), `brush-panel.jpg` (brushes picked) and `styles-side-by-side.jpg` (all
seven style specimens in one sheet). `docs/screenshots/examples/` has the render gallery of all seven
specimens and seven few-shot examples (Vera's is the cottage composition from the quest feedback).

## Development status

Checked in this workspace on 2026-12-23:

- `npm run typecheck`, `npm test` (96/96, live probe skipped), `npm run build` and the browser smoke
  test (62/62) pass. The downloaded WebM was opened in Chromium: 720×720, about 4 s, with the frame
  filling up over time (few dark samples early, many at the end).
- The renderer, brush pack, validator, studio audit, feedback-repair and fallback flow, timeline,
  studio wall, prompt cards and OAuth URL were exercised in real Chromium desktop and mobile
  viewports with zero console errors. The renderer was also run over the seven specimens and seven
  few-shot examples in a real Chromium canvas (previews in `docs/screenshots/examples/`, sheet in
  `docs/screenshots/brush-pack/styles-side-by-side.jpg`).
- **Live model brush selection is not yet seen.** The brush engine, brush choices and specimens were
  proven with the seven hand-written scripts and a stubbed model reply; a real signed-in model call
  that picks brushes on its own has not been run in this workspace (anonymous chat returns 401).
- **Anonymous live model calls do not work from this workspace.** A fresh request with no key to
  `gen.pollinations.ai/v1/chat/completions` returns HTTP 401 (`A valid API key is required`); the probe
  in `e2e/report.json` and `docs/model-probe.json` records this for all six candidate models. That is
  why the free path is the hand-written studio specimens and live sittings require Pollinations Pay
  sign-in.
- **Not verified:** a real signed-in sitting against the live primary/fallback models (actual script
  quality on Merlijn's cottage prompt, latency, token use and cost), a real OAuth token exchange and
  payment. Those paths were tested against a stubbed endpoint with fixed answers (the few-shot
  examples and a deliberately bad reply) and with unit tests only.
- Not tested in Firefox or Safari; the app uses standard Canvas 2D, `roundRect`, `filter` (canvas
  blur, ignored gracefully where missing) and `AbortSignal.any`.

## Project structure

```text
src/
  App.tsx                  studio state, playback loop, sign-in gate, wall
  components/Easel.tsx     the canvas
  components/StrokePanel.tsx  "How the model drew this"
  components/Wall.tsx      studio wall thumbnails (re-drawn from scripts)
  engine/api.ts            Pollinations client (chat, JSON retry, errors)
  engine/oauth.ts          Pollinations Pay OAuth code + PKCE
  engine/paint.ts          requestPainting: messages -> chatJson -> validated script
  engine/script.ts         schema, validator (brush fallback + param clamps), timing, deterministic sequence
  engine/brushes.ts        brush pack: twelve brush recipes, parameters, guide lines, brush drawing
  engine/toolSchema.ts     draw_painting function tool schema and argument check
  engine/audit.ts          studio audit: stroke budgets and composition rules, feedback issues
  engine/models.ts         primary and fallback text model names
  engine/render.ts         palette, brush ribbon dispatch, washes, hatching, brush tip, renderer
  engine/animate.ts        animation export: frame plan, WebM/MP4 recording from an off-screen canvas
  engine/paint.ts          requestPainting: model chain, studio feedback round, fallback
  engine/gallery.ts        studio wall storage
  engine/probe.test.ts     opt-in live model probe (PROBE_MODELS=1)
  data/painters.ts         schema guide, brush pack guide, hard composition rules, seven painter prompts
  data/painterExamples.ts  one worked few-shot script per painter (tested by validator + audit)
  data/styleScripts.ts     worked examples / specimens for sumi-e, illumination, charcoal and oil
  data/specimens.ts        seven hand-written specimen scripts (one per style)
  data/promptCards.ts      prompt cards, 20 in total (mirrors community/prompt-cards.json)
scripts/                   render gallery (specimens + few-shot examples) for visual checks
community/                 open drawing-script guide and prompt-card deck
e2e/smoke.mjs              Playwright browser smoke test (+ report.json)
docs/screenshots/          JPEG screenshots from the smoke test and examples/ gallery
docs/model-probe.json      latest live model probe result (all 401 without a key)
```
