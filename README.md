# Slow Brush

[![Made with pollinations.ai](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai/?ref=badge)

**Three painters. One easel. Every brushstroke in view.**

Slow Brush is a browser-only attic studio built for Pollinations quest
[#23937: Watch an AI paint by hand](https://github.com/pollinations/pollinations/issues/23937).
You give a resident painter a subject. The text model writes a **drawing script** — a short list of
brush commands — and the studio paints it on a real canvas one stroke at a time: washes, ink lines,
curves, hatching, dots and a red seal. You can pause, scrub the timeline, slow it down, speed it up,
repaint with a new seed and save the picture.

- **Watch:** https://slow-brush.vercel.app
- **Source:** https://github.com/GekkeTovie/slow-brush
- **Quest:** https://github.com/pollinations/pollinations/issues/23937
- Built by [GekkeTovie](https://github.com/GekkeTovie). MIT licence.

![Slow Brush on desktop](docs/screenshots/desktop.jpg)

## What you can do

- **Watch a free specimen right away.** Three hand-written drawing scripts (one per painter) paint
  themselves on the easel. They make zero network calls and need no sign-in.
- **Give a painter a subject.** Type your own or pick one of the studio's prompt cards. Choose Vera
  Vellum, Pip Poster or Moss and press **Paint**. One text-model call returns the script.
- **Watch it paint by hand.** Every stroke is drawn in order with eased timing, a visible brush tip,
  a paper grain, a lamp glow and a vignette. Contour lines and curves are painted as tapered brush
  ribbons with a faint hand tremor, washes are multiply-blended soft blobs with a feathered bleed
  and a tighter pigment body, and hatching sits softly on the paper. Pause, scrub the timeline,
  switch speed (0.5×, 1×, 2×, 4×), repaint with a new seed, save a PNG, save the whole sitting as a short
  animation or copy a share line.
- **See how the model drew this.** A panel counts the validated script by stroke kind (lines, curves,
  washes, dabs, the seal) and reports any strokes the studio dropped or clamped.
- **Keep a studio wall.** Your last six live paintings hang as thumbnails, stored in `localStorage` as
  their drawing scripts so the studio can paint them again when you click one.
- **Read the rules of the studio.** Unknown commands and colours outside a painter's palette are
  dropped; coordinates are clamped to the sheet; the script is capped at 160 strokes, and a
  composition audit rejects known faults before a script is painted.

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
| **Pip Poster** | Flat gouache | `ink`, `tomato`, `teal`, `mustard`, `navy` | Bold flat shapes and poster colours. Night streets, trams, big moons, a `PP` seal. |
| **Moss** | Botanical watercolour | `ink`, `sage`, `clay`, `sky`, `plum` | Slow layered washes, wet dabs, stems and dew. Gardens, fruit, windowsills, an `M` seal. |

Each painter's full system prompt and the complete script format live in
[`community/drawing-script.md`](community/drawing-script.md).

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

A typical script is about 2,500–4,000 prompt tokens (style, schema guide, worked example and prompt)
and about 1,500–2,500 completion tokens of JSON, so **one sitting costs roughly $0.01–$0.03** on the
primary model at list prices (a repaired sitting uses two calls). No image model is called. **A live
signed-in sitting and a live payment have not been measured yet** — see
[Development status](#development-status).

### Quality gate

After the schema validator (`src/engine/script.ts` → `validateScript`) the studio runs
`auditScript` (`src/engine/audit.ts`). A script with issues is not painted; the issues go back to the model as targeted
feedback. The audit rejects:

- more than the painter's stroke budget (Vera 64, Pip 64, Moss 96) or fewer than 12 strokes;
- fewer than 3 washes, no broad sky wash, no ground wash or broad ground hatch, or a first stroke
  that is not a wash;
- a missing seal, more than one seal, or a seal that is not the last stroke;
- a solid ink-filled shape over 3.5 % of the sheet (or over 10 % in total) — the "black blob" failure;
- 4 or more very thick outlines (width 3.2+) making up 20 % of all outlines;
- only one colour, or fewer than 3 accent-colour strokes;
- a subject smaller than 25 × 20 units or pinned to the edge;
- strokes dropped for a bad kind/colour, two or more clamped values, or truncated strokes.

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
  what the validator clamps and drops, timing weights, the fixed palette, **all three painter system
  prompts** and a four-step guide to adding your own painter.
- [`community/prompt-cards.json`](community/prompt-cards.json) — the studio's 12 prompt cards
  (`id`, `text`, `mood`). The app's deck (`src/data/promptCards.ts`) must stay identical; a unit test
  checks this.
- [`src/data/specimens.ts`](src/data/specimens.ts) — three hand-written specimen scripts that are
  open to remix and make no network calls.

If you add a painter, a prompt card or a specimen, open a PR or fork the format for your own canvas.
The three few-shot example scripts live in `src/data/painterExamples.ts` and are rendered by the
build-only gallery in `scripts/render-gallery.ts`.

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

The render gallery (`scripts/render-gallery.ts`) paints the three specimens and the three few-shot
examples with the real renderer at their final frame:

```bash
npx vite build --config scripts/vite.gallery.config.ts   # -> ../tools/gallery-dist
# serve that folder and screenshot each canvas; previews are in docs/screenshots/examples/
```

## Tests

`npm test` runs 78 unit tests in six files, plus one live probe test that is skipped unless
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
- `src/engine/gallery.test.ts` — studio wall round-trip, newest first, six-entry cap, de-duplication,
  corrupt storage and blocked storage handling.
- `src/data/specimens.test.ts` — painter prompts (including rules and worked example), prompt cards
  matching the open JSON, specimen validity and one specimen per painter; `requestPainting` primary
  model request, feedback repair round, fallback to nano, immediate stop on 401, fenced JSON, error copy.
- `src/engine/probe.test.ts` — skipped by default; live model comparison against the cottage prompt.

The browser smoke test (`e2e/smoke.mjs`, 51 checks) covers:

1. Signed-out desktop: the Vera specimen paints itself to the end, the canvas holds real paint
   (1024×1024, many colour buckets, ink and warm samples), the stroke panel lists 24 strokes by kind,
   the wall is empty, zero console errors. **Save animation** shows a progress bar, disables itself
   while recording, downloads `slow-brush-<title>.webm` with EBML magic bytes `1a 45 df a3` and a
   reasonable size, then enables itself again and confirms the save.
2. Sign-in gate and OAuth URL: pressing Paint signed-out opens the gate with the Pollinations Pay
   explanation and makes no request; the sign-in button lands on `enter.pollinations.ai/authorize`
   with code + PKCE S256, `scope=profile usage`, `models=text`, `budget=3`, `expiry=7`, a state token,
   the right `redirect_uri`, and no secret or fragment.
3. Signed-in (stubbed chat endpoint): the request carries the tab token as a Bearer header, uses
   `openai/gpt-6.2-sol`, JSON object mode, Pip Poster's system prompt (with the hard rules and the
   worked example) and the prompt text; the stub script (the Pip few-shot example, which passes the
   audit) is validated, painted, titled, counted (46 strokes), shown as a live sitting and hung on the
   wall; scrubbing the timeline pauses, resuming finishes without duplicating the wall entry; zero
   console errors.
4. Mobile 390×844: the Moss specimen paints 41 strokes to the end, no horizontal overflow, every
   button (including **Save animation**) is at least 32 px high, the canvas holds real paint,
   **Save animation** downloads a valid WebM, zero console errors.
5. An anonymous probe records today's answer from the free endpoint (401).

Screenshots in `docs/screenshots/`: `desktop.jpg`, `desktop-live.jpg` (stubbed live sitting),
`mobile.jpg`, `mobile-studio.jpg`. The gallery (`scripts/render-gallery.ts`) renders the three
specimens and the three few-shot examples (Vera's is the cottage composition from the quest
feedback).

## Development status

Checked in this workspace on 2026-12-23:

- `npm run typecheck`, `npm test` (78/78, live probe skipped), `npm run build` and the browser smoke
  test (51/51) pass. The downloaded WebM was opened in Chromium: 720×720, about 4 s, with the frame
  filling up over time (few dark samples early, many at the end).
- The renderer, validator, studio audit, feedback-repair and fallback flow, timeline, studio wall,
  prompt cards and OAuth URL were exercised in real Chromium desktop and mobile viewports with zero
  console errors. The renderer was also run over the three specimens and three few-shot examples in
  a real Chromium canvas (previews in `docs/screenshots/examples/`).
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
  engine/script.ts         schema, validator, timing, deterministic sequence
  engine/audit.ts          studio audit: stroke budgets and composition rules, feedback issues
  engine/models.ts         primary and fallback text model names
  engine/render.ts         palette, tapered brush ribbons, washes, hatching, brush tip, renderer
  engine/animate.ts        animation export: frame plan, WebM/MP4 recording from an off-screen canvas
  engine/paint.ts          requestPainting: model chain, studio feedback round, fallback
  engine/gallery.ts        studio wall storage
  engine/probe.test.ts     opt-in live model probe (PROBE_MODELS=1)
  data/painters.ts         schema guide + hard composition rules and the three painter prompts
  data/painterExamples.ts  one worked few-shot script per painter (tested by validator + audit)
  data/specimens.ts        three hand-written specimen scripts
  data/promptCards.ts      prompt cards (mirrors community/prompt-cards.json)
scripts/                   render gallery (specimens + few-shot examples) for visual checks
community/                 open drawing-script guide and prompt-card deck
e2e/smoke.mjs              Playwright browser smoke test (+ report.json)
docs/screenshots/          JPEG screenshots from the smoke test and examples/ gallery
docs/model-probe.json      latest live model probe result (all 401 without a key)
```
