/**
 * Slow Brush brush pack. Every brush is a small recipe on top of one tapered ribbon:
 * the ribbon gives the outline (taper, pressure, ragged edges), the recipe adds the
 * character (wet bleed, bristle streaks, grain, spray dots, nib angle).
 *
 * This module is pure canvas code. It does not import the script schema, so the
 * schema and the renderer can both depend on it without a cycle.
 */
import type { Point } from './types';

export type BrushId =
  | 'ink'
  | 'quill'
  | 'charcoal'
  | 'impasto'
  | 'watercolour'
  | 'drybrush'
  | 'nib'
  | 'chalk'
  | 'gouache'
  | 'woodcut'
  | 'stipple'
  | 'pencil';

export const BRUSH_IDS: BrushId[] = [
  'ink',
  'quill',
  'charcoal',
  'impasto',
  'watercolour',
  'drybrush',
  'nib',
  'chalk',
  'gouache',
  'woodcut',
  'stipple',
  'pencil',
];

/** Parameters every brush accepts. Values are validated and clamped by the studio. */
export interface BrushParams {
  /** Share of the full width left at the tips (0.05..1). Low = sharp tips. */
  taper: number;
  /** Pressure curve (0.3..2). High = narrow tips and a full belly; low = even width. */
  pressure: number;
  /** Texture grain (0..1): tooth, flecks and dry breaks. */
  grain: number;
  /** Opacity per stroke (0.15..1). */
  opacity: number;
  /** Wetness (0..1): bleed, halo and soft edges. */
  wetness: number;
  /** Bristle count (0..24, whole number): streaks for impasto and dry brush. */
  bristles: number;
  /** Edge raggedness (0..1): how uneven the two edges of the ribbon are. */
  ragged: number;
}

export const BRUSH_PARAM_RANGES: Record<keyof BrushParams, [number, number]> = {
  taper: [0.05, 1],
  pressure: [0.3, 2],
  grain: [0, 1],
  opacity: [0.15, 1],
  wetness: [0, 1],
  bristles: [0, 24],
  ragged: [0, 1],
};

export const BRUSH_PARAM_KEYS: Array<keyof BrushParams> = ['taper', 'pressure', 'grain', 'opacity', 'wetness', 'bristles', 'ragged'];

export interface BrushSpec {
  id: BrushId;
  name: string;
  /** One-line description for the app cards. */
  description: string;
  /** One-line prompt guide: what it is for, when to choose it, which parameters matter. */
  guide: string;
  defaults: BrushParams;
}

function params(partial: Partial<BrushParams>): BrushParams {
  return { taper: 0.5, pressure: 1, grain: 0.2, opacity: 1, wetness: 0.2, bristles: 4, ragged: 0.25, ...partial };
}

export const BRUSHES: BrushSpec[] = [
  {
    id: 'ink',
    name: 'Sumi-e ink brush',
    description: 'Loaded ink brush: sharp taper, wet dark start that dries out and bleeds a little.',
    guide: 'Sumi-e ink brush: bold expressive contours, branches, roofs, waves. Choose for Japanese ink wash and any confident line. Accepts taper, pressure, wetness, opacity, grain, ragged. Typical width 0.8..3.0.',
    defaults: params({ taper: 0.3, pressure: 1.2, grain: 0.25, opacity: 0.96, wetness: 0.65, bristles: 5, ragged: 0.3 }),
  },
  {
    id: 'quill',
    name: 'Illumination quill',
    description: 'Fine crisp pen: thin even line, almost no grain, for dark outlines and lettering-style detail.',
    guide: 'Illumination quill: fine dark outlines, vines, faces, folds and small details in medieval manuscript work. Thin and crisp. Accepts taper, pressure, opacity, ragged. Typical width 0.4..0.9.',
    defaults: params({ taper: 0.85, pressure: 0.45, grain: 0.05, opacity: 1, wetness: 0.05, bristles: 1, ragged: 0.08 }),
  },
  {
    id: 'charcoal',
    name: 'Vine charcoal',
    description: 'Dry rough stick: broken dark grain, soft smudge halo and ragged edges.',
    guide: 'Vine charcoal: rough dry contours, dark accents and smudged shadows in charcoal sketches. Dry, grainy, uneven. Accepts taper, pressure, grain, opacity, ragged, wetness. Typical width 0.8..3.2.',
    defaults: params({ taper: 0.45, pressure: 0.9, grain: 0.9, opacity: 0.82, wetness: 0.12, bristles: 5, ragged: 0.85 }),
  },
  {
    id: 'impasto',
    name: 'Impasto oil brush',
    description: 'Thick loaded brush: visible bristle streaks, light ridges and dark grooves.',
    guide: 'Impasto oil brush: thick textured strokes with visible bristles for oil paintings: planes of sky, cloth, fruit, boats. Accepts taper, pressure, bristles, ragged, opacity, grain. Typical width 1.0..3.6.',
    defaults: params({ taper: 0.55, pressure: 1.1, grain: 0.35, opacity: 1, wetness: 0.18, bristles: 12, ragged: 0.4 }),
  },
  {
    id: 'watercolour',
    name: 'Watercolour round',
    description: 'Wet soft brush: multiply-blended wash with feathered bleed and a pooled body.',
    guide: 'Watercolour round: soft wet shapes, petals, leaves, hills and washes of colour in watercolour pieces. Soft edges, translucent, layered. Accepts opacity, wetness, taper, ragged. Typical width 1.0..3.5.',
    defaults: params({ taper: 0.4, pressure: 0.8, grain: 0.2, opacity: 0.5, wetness: 0.95, bristles: 3, ragged: 0.5 }),
  },
  {
    id: 'drybrush',
    name: 'Dry flat brush',
    description: 'Scumbled flat: streaky broken strokes that skip across the paper tooth.',
    guide: 'Dry flat brush: scumbled texture, dry grass, rough walls, wood, spray and distance. Streaky and broken. Accepts bristles, grain, opacity, ragged, taper, pressure. Typical width 1.2..3.6.',
    defaults: params({ taper: 0.6, pressure: 0.75, grain: 0.85, opacity: 0.7, wetness: 0.08, bristles: 12, ragged: 0.9 }),
  },
  {
    id: 'nib',
    name: 'Calligraphy nib',
    description: 'Broad-edged nib: thick on one diagonal, hairline on the other, crisp and even.',
    guide: 'Calligraphy nib: broad-thin strokes, reeds, stems, decorative strokes and strong graphic marks. Width changes with direction. Accepts pressure, opacity, ragged. Typical width 0.8..3.2.',
    defaults: params({ taper: 0.8, pressure: 0.6, grain: 0.05, opacity: 1, wetness: 0.08, bristles: 2, ragged: 0.12 }),
  },
  {
    id: 'chalk',
    name: 'Soft chalk',
    description: 'Powdery pastel: light body, lots of pale tooth flecks and soft edges.',
    guide: 'Soft chalk: highlights, light planes, soft accent strokes on charcoal paper. Powdery and grainy. Accepts grain, opacity, pressure, taper, ragged. Typical width 0.8..2.8.',
    defaults: params({ taper: 0.5, pressure: 0.65, grain: 0.95, opacity: 0.78, wetness: 0.05, bristles: 4, ragged: 0.7 }),
  },
  {
    id: 'gouache',
    name: 'Flat gouache',
    description: 'Opaque flat brush: clean matte body with a slightly ragged edge.',
    guide: 'Flat gouache: poster shapes, flat fills, bodies, banners and clear silhouettes in gouache and illumination. Opaque and clean. Accepts taper, pressure, opacity, ragged, grain. Typical width 0.8..3.4.',
    defaults: params({ taper: 0.55, pressure: 0.85, grain: 0.12, opacity: 0.97, wetness: 0.25, bristles: 4, ragged: 0.2 }),
  },
  {
    id: 'woodcut',
    name: 'Woodcut gouge',
    description: 'Carved line: hard dark mark with nicked ragged edges and small breaks.',
    guide: 'Woodcut gouge: hard carved outlines, fur, wave ridges, hatch accents in woodcut or linocut work. High contrast, ragged edge, small breaks. Accepts ragged, pressure, grain, opacity, taper. Typical width 0.6..2.0.',
    defaults: params({ taper: 0.75, pressure: 0.55, grain: 0.35, opacity: 1, wetness: 0.04, bristles: 2, ragged: 0.65 }),
  },
  {
    id: 'stipple',
    name: 'Stipple spray',
    description: 'Airbrush stipple: clouds of dots, dense along the path and thinner at the edges.',
    guide: 'Stipple spray: stars, dust, foam, gold dust, texture speckle and soft shadow dots. A trail of dots, not a line. Accepts grain, opacity, pressure, taper. Typical width 0.6..2.6.',
    defaults: params({ taper: 0.6, pressure: 0.7, grain: 0.6, opacity: 0.85, wetness: 0.2, bristles: 0, ragged: 0.3 }),
  },
  {
    id: 'pencil',
    name: 'Graphite pencil',
    description: 'Sketchy pencil: several light passes, grainy tooth and a thin soft line.',
    guide: 'Graphite pencil: light sketch lines, construction marks, hatching and soft grey detail in drawings and underpainting. Thin, grainy, light. Accepts grain, opacity, taper, pressure, ragged. Typical width 0.5..1.6.',
    defaults: params({ taper: 0.5, pressure: 0.6, grain: 0.8, opacity: 0.62, wetness: 0.04, bristles: 3, ragged: 0.5 }),
  },
];

/** One compact line per brush for the model prompt and the community docs. */
export const BRUSH_GUIDE = BRUSHES.map((b) => `- ${b.id} (${b.name}): ${b.guide.replace(/^[^:]+: /, '')}`).join('\n');

export function isBrushId(value: string): value is BrushId {
  return (BRUSH_IDS as string[]).includes(value);
}

export function getBrush(id: string | null | undefined): BrushSpec {
  return BRUSHES.find((b) => b.id === id) ?? BRUSHES[0];
}

export function defaultBrushParams(id: BrushId): BrushParams {
  return { ...getBrush(id).defaults };
}

/** Pick the brush for a stroke. Unknown or off-style names fall back safely to the style's own brush. */
export function resolveBrush(raw: unknown, allowed: BrushId[], fallback: BrushId): { brush: BrushId; fellBack: boolean } {
  const name = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (name && isBrushId(name) && allowed.includes(name)) return { brush: name, fellBack: false };
  if (name && (isBrushId(name) || name === 'round' || name === 'default')) {
    // 'round' is the old default brush; it maps to the style's fallback without counting as a fault.
    return { brush: fallback, fellBack: name !== 'round' && name !== 'default' };
  }
  return { brush: fallback, fellBack: Boolean(name) };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Read brush parameters from a raw stroke (or its optional `params` object), clamp them and fill defaults. */
export function readBrushParams(raw: Record<string, unknown>, defaults: BrushParams, counter: { clamped: number }): BrushParams {
  const nested = raw.params && typeof raw.params === 'object' ? (raw.params as Record<string, unknown>) : {};
  const out = { ...defaults };
  for (const key of BRUSH_PARAM_KEYS) {
    const value = typeof nested[key] === 'number' ? nested[key] : raw[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) continue;
    let v = clamp(value, BRUSH_PARAM_RANGES[key][0], BRUSH_PARAM_RANGES[key][1]);
    if (key === 'bristles') v = Math.round(v);
    if (v !== value) counter.clamped += 1;
    out[key] = v;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Drawing

function rngFrom(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface BrushInput {
  points: Point[];
  /** Stroke width in sheet units (0..100 sheet). */
  width: number;
  /** Resolved CSS colour for the paint. */
  fill: string;
  brush: BrushId;
  params: BrushParams;
  seed: number;
}

interface Frame {
  x: number;
  y: number;
  nx: number;
  ny: number;
  half: number;
  t: number;
}

/** Half the ribbon width in pixels at position t, including taper, pressure curve and ragged edge. */
export function brushHalfWidth(t: number, widthPx: number, p: BrushParams, edgeNoise = 0): number {
  const u = clamp(t, 0, 1);
  const exp = clamp(0.85 / Math.max(0.1, p.pressure), 0.3, 3);
  const swell = p.taper + (1 - p.taper) * Math.pow(Math.max(0, Math.sin(Math.PI * u)), exp);
  const ragged = 1 + p.ragged * 0.38 * edgeNoise;
  return Math.max(0.35, (widthPx / 2) * swell * ragged);
}

function buildFrames(points: Point[], size: number, input: BrushInput, nib = false): { frames: Frame[]; length: number; bbox: [number, number, number, number] } {
  const pts = points.map((pt) => [(pt[0] / 100) * size, (pt[1] / 100) * size] as Point);
  const lengths = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i += 1) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    lengths.push(total);
  }
  const widthPx = (input.width / 100) * size;
  const p = input.params;
  const rng = rngFrom(input.seed + 313);
  const ph1 = rng() * Math.PI * 2;
  const ph2 = rng() * Math.PI * 2;
  const frames: Frame[] = [];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pts.length; i += 1) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    let tx = next[0] - prev[0];
    let ty = next[1] - prev[1];
    const len = Math.hypot(tx, ty);
    if (len === 0) {
      tx = 1;
      ty = 0;
    } else {
      tx /= len;
      ty /= len;
    }
    const t = total === 0 ? 0.5 : lengths[i] / total;
    const edge = 0.6 * Math.sin(t * 6.8 * Math.PI * 2 + ph1) + 0.4 * Math.sin(t * 15.7 * Math.PI * 2 + ph2);
    let half = brushHalfWidth(t, widthPx, p, edge);
    if (nib) half *= 0.3 + 0.7 * Math.abs(Math.sin(Math.atan2(ty, tx) + 0.65));
    frames.push({ x: pts[i][0], y: pts[i][1], nx: -ty, ny: tx, half, t });
    minX = Math.min(minX, pts[i][0] - half);
    minY = Math.min(minY, pts[i][1] - half);
    maxX = Math.max(maxX, pts[i][0] + half);
    maxY = Math.max(maxY, pts[i][1] + half);
  }
  return { frames, length: total, bbox: [minX, minY, maxX, maxY] };
}

/** Trace a ribbon around the frames. `scale` widens the whole stroke, `shift` and `widthFrac` carve sub-strokes. */
function traceRibbon(ctx: CanvasRenderingContext2D, frames: Frame[], scale = 1, shift = 0, widthFrac = 1): void {
  ctx.beginPath();
  const n = frames.length;
  for (let i = 0; i < n; i += 1) {
    const f = frames[i];
    const h = Math.max(0.2, f.half * scale * widthFrac);
    const off = shift * f.half * scale;
    const x = f.x + f.nx * (off - h);
    const y = f.y + f.ny * (off - h);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = n - 1; i >= 0; i -= 1) {
    const f = frames[i];
    const h = Math.max(0.2, f.half * scale * widthFrac);
    const off = shift * f.half * scale;
    ctx.lineTo(f.x + f.nx * (off + h), f.y + f.ny * (off + h));
  }
  ctx.closePath();
}

function subFrames(frames: Frame[], from: number, to: number): Frame[] {
  const a = Math.max(0, Math.floor(frames.length * from));
  const b = Math.min(frames.length, Math.max(a + 1, Math.ceil(frames.length * to)));
  return frames.slice(a, b);
}

/** Scatter grain flecks inside the current clip: pale tooth skips and darker paint dabs. */
function scatterGrain(
  ctx: CanvasRenderingContext2D,
  bbox: [number, number, number, number],
  rng: () => number,
  count: number,
  fill: string,
  lightAlpha: number,
  darkAlpha: number,
): void {
  const [minX, minY, maxX, maxY] = bbox;
  const w = maxX - minX;
  const h = maxY - minY;
  if (w <= 0 || h <= 0 || count <= 0) return;
  for (let i = 0; i < count; i += 1) {
    const x = minX + rng() * w;
    const y = minY + rng() * h;
    const s = 0.6 + rng() * 1.8;
    const light = rng() < 0.58;
    const a = light ? rng() * lightAlpha : rng() * darkAlpha;
    if (a <= 0.01) continue;
    ctx.fillStyle = light ? `rgba(248,241,226,${a.toFixed(3)})` : fill;
    ctx.globalAlpha = light ? 1 : a;
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1;
}

function canBlur(ctx: CanvasRenderingContext2D): boolean {
  return typeof ctx.filter === 'string';
}

export function drawBrushStroke(ctx: CanvasRenderingContext2D, size: number, input: BrushInput): void {
  if (input.points.length < 2) return;
  const p = input.params;
  const fill = input.fill;
  const opacity = p.opacity;
  const widthPx = (input.width / 100) * size;
  const nib = input.brush === 'nib';
  const { frames, length, bbox } = buildFrames(input.points, size, input, nib);
  if (frames.length < 2) return;
  const rng = rngFrom(input.seed + 977);
  const grainCount = Math.round(clamp((length * Math.max(2, widthPx)) / 520, 6, 180) * p.grain);
  const area = bbox[2] - bbox[0];
  const tall = bbox[3] - bbox[1];

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (input.brush) {
    case 'watercolour': {
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = fill;
      // Feathered bleed, then a tighter pigment body, both soft like wet paper.
      ctx.globalAlpha = clamp(opacity * (0.35 + p.wetness * 0.35), 0.04, 0.85);
      if (canBlur(ctx)) ctx.filter = `blur(${Math.max(1.4, widthPx * (0.16 + p.wetness * 0.12))}px)`;
      traceRibbon(ctx, frames, 1 + 0.16 * p.wetness);
      ctx.fill();
      ctx.globalAlpha = clamp(opacity * 0.7, 0.04, 0.85);
      if (canBlur(ctx)) ctx.filter = `blur(${Math.max(0.6, widthPx * 0.06)}px)`;
      traceRibbon(ctx, frames, 0.82);
      ctx.fill();
      ctx.filter = 'none';
      ctx.globalCompositeOperation = 'source-over';
      break;
    }
    case 'stipple': {
      ctx.fillStyle = fill;
      const n = Math.round(clamp(length / 2.6, 12, 190));
      for (let i = 0; i < n; i += 1) {
        const f = frames[Math.floor(rng() * frames.length)];
        const spread = (rng() + rng() - 1) * f.half * (1 + p.grain * 0.8);
        const x = f.x + f.nx * spread + f.ny * (rng() - 0.5) * 3;
        const y = f.y + f.ny * spread - f.nx * (rng() - 0.5) * 3;
        const r = Math.max(0.45, f.half * (0.14 + rng() * 0.32) * (1.15 - p.grain * 0.35));
        ctx.globalAlpha = clamp(opacity * (0.2 + rng() * 0.75), 0.03, 1);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'impasto': {
      ctx.globalAlpha = opacity;
      ctx.fillStyle = fill;
      traceRibbon(ctx, frames);
      ctx.fill();
      ctx.save();
      ctx.clip();
      // Dark underside first, then highlight ridges on top: thick paint with visible bristles.
      const n = Math.round(clamp(p.bristles, 2, 24));
      for (let k = 0; k < n; k += 1) {
        const shift = ((k + 0.5) / n) * 2 - 1;
        ctx.beginPath();
        for (let i = 0; i < frames.length; i += 1) {
          const f = frames[i];
          const x = f.x + f.nx * f.half * shift * 0.92;
          const y = f.y + f.ny * f.half * shift * 0.92;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        const r = rng();
        ctx.lineWidth = Math.max(0.7, (widthPx / n) * (0.8 + r * 0.9));
        ctx.strokeStyle = r < 0.45 ? 'rgba(255,246,226,0.30)' : r < 0.78 ? 'rgba(0,0,0,0.20)' : fill;
        ctx.globalAlpha = opacity * (r < 0.45 ? 0.55 + p.grain * 0.35 : 0.45);
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = opacity;
      ctx.strokeStyle = 'rgba(255,246,226,0.20)';
      ctx.lineWidth = Math.max(0.8, widthPx * 0.07);
      traceRibbon(ctx, frames, 0.94);
      ctx.stroke();
      break;
    }
    case 'drybrush': {
      ctx.fillStyle = fill;
      const n = Math.round(clamp(p.bristles, 3, 18));
      // Each bristle carries its own broken streak, so the brush skips over the paper tooth.
      for (let k = 0; k < n; k += 1) {
        const shift = ((k + 0.5) / n) * 1.8 - 0.9;
        const lift = 0.35 + rng() * 0.75;
        ctx.globalAlpha = clamp(opacity * lift * (0.7 + p.grain * 0.3), 0.05, 1);
        traceRibbon(ctx, frames, 1, shift, 1.15 / n);
        ctx.fill();
        if (rng() < p.grain * 0.55) {
          // A dry gap in this bristle.
          ctx.save();
          traceRibbon(ctx, frames, 1, shift, 1.15 / n);
          ctx.clip();
          ctx.fillStyle = 'rgba(245,238,222,0.5)';
          for (let g = 0; g < 3; g += 1) {
            const fx = bbox[0] + (bbox[2] - bbox[0]) * (0.2 + 0.6 * rng());
            const fy = bbox[1] + (bbox[3] - bbox[1]) * rng();
            ctx.fillRect(fx, fy, 2 + rng() * 5, 1.2 + rng() * 2);
          }
          ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'ink': {
      ctx.fillStyle = fill;
      // Wet bleed halo, strongest near the loaded start of the stroke.
      if (p.wetness > 0.12) {
        const wet = subFrames(frames, 0, 0.7);
        ctx.globalAlpha = clamp(opacity * 0.14 * p.wetness, 0.02, 0.4);
        if (canBlur(ctx)) ctx.filter = `blur(${Math.max(1.5, widthPx * 0.28)}px)`;
        traceRibbon(ctx, wet, 1 + 0.26 * p.wetness);
        ctx.fill();
        ctx.filter = 'none';
      }
      ctx.globalAlpha = opacity;
      traceRibbon(ctx, frames);
      ctx.fill();
      // Loaded, wetter start.
      if (p.wetness > 0.12) {
        ctx.globalAlpha = clamp(opacity * 0.28 * p.wetness, 0.02, 0.6);
        traceRibbon(ctx, subFrames(frames, 0, 0.34), 1);
        ctx.fill();
      }
      // Flying white: dry tail flecks.
      if (p.grain > 0.05) {
        ctx.save();
        traceRibbon(ctx, frames);
        ctx.clip();
        ctx.globalAlpha = 1;
        scatterGrain(ctx, bbox, rng, grainCount, fill, 0.34 * p.grain, 0.12 * p.grain);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'charcoal': {
      ctx.fillStyle = fill;
      // Soft smudge under the stroke, then the grainy body.
      if (p.wetness > 0.02 || p.ragged > 0.2) {
        ctx.globalAlpha = clamp(opacity * 0.16, 0.02, 0.4);
        if (canBlur(ctx)) ctx.filter = `blur(${Math.max(1.5, widthPx * 0.22)}px)`;
        traceRibbon(ctx, frames, 1.12, 0.08);
        ctx.fill();
        ctx.filter = 'none';
      }
      ctx.globalAlpha = clamp(opacity * 0.74, 0.05, 1);
      traceRibbon(ctx, frames);
      ctx.fill();
      ctx.save();
      traceRibbon(ctx, frames);
      ctx.clip();
      scatterGrain(ctx, bbox, rng, grainCount, fill, 0.55 * p.grain, 0.5 * p.grain);
      ctx.restore();
      ctx.globalAlpha = 1;
      break;
    }
    case 'chalk': {
      ctx.fillStyle = fill;
      ctx.globalAlpha = clamp(opacity * (0.55 + 0.2 * (1 - p.grain)), 0.05, 1);
      if (canBlur(ctx)) ctx.filter = `blur(${Math.max(0.5, widthPx * 0.04)}px)`;
      traceRibbon(ctx, frames);
      ctx.fill();
      ctx.filter = 'none';
      ctx.save();
      traceRibbon(ctx, frames);
      ctx.clip();
      scatterGrain(ctx, bbox, rng, Math.round(grainCount * 1.4), fill, 0.75 * p.grain, 0.35 * p.grain);
      ctx.restore();
      ctx.globalAlpha = 1;
      break;
    }
    case 'pencil': {
      ctx.fillStyle = fill;
      // Three thin passes with a little scatter give a soft sketchy line.
      for (let k = 0; k < 3; k += 1) {
        ctx.globalAlpha = clamp(opacity * (0.42 + rng() * 0.25), 0.04, 1);
        traceRibbon(ctx, frames, 0.9, (rng() - 0.5) * 0.9, 0.42);
        ctx.fill();
      }
      ctx.save();
      traceRibbon(ctx, frames);
      ctx.clip();
      scatterGrain(ctx, bbox, rng, grainCount, fill, 0.42 * p.grain, 0.3 * p.grain);
      ctx.restore();
      ctx.globalAlpha = 1;
      break;
    }
    case 'woodcut': {
      ctx.fillStyle = fill;
      ctx.globalAlpha = opacity;
      traceRibbon(ctx, frames);
      ctx.fill();
      // Gouge nicks and breaks along the carved edge.
      ctx.save();
      ctx.clip();
      scatterGrain(ctx, bbox, rng, Math.round(grainCount * 0.9), fill, 0.85 * p.ragged, 0.2);
      ctx.restore();
      ctx.globalAlpha = 1;
      break;
    }
    case 'nib': {
      ctx.fillStyle = fill;
      ctx.globalAlpha = opacity;
      traceRibbon(ctx, frames);
      ctx.fill();
      break;
    }
    case 'quill':
    case 'gouache':
    default: {
      ctx.fillStyle = fill;
      ctx.globalAlpha = opacity;
      traceRibbon(ctx, frames);
      ctx.fill();
      if (grainCount > 0) {
        ctx.save();
        traceRibbon(ctx, frames);
        ctx.clip();
        scatterGrain(ctx, bbox, rng, Math.round(grainCount * 0.5), fill, 0.24 * p.grain, 0.16 * p.grain);
        ctx.restore();
      }
      if (input.brush === 'gouache' && p.ragged > 0.1 && area > 0 && tall > 0) {
        ctx.globalAlpha = clamp(opacity * 0.3, 0.05, 0.6);
        ctx.strokeStyle = fill;
        ctx.lineWidth = Math.max(0.6, widthPx * 0.08);
        traceRibbon(ctx, frames, 1.03);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      break;
    }
  }
  ctx.restore();
}
