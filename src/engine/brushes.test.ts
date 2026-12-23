import { describe, expect, it } from 'vitest';
import {
  BRUSHES,
  BRUSH_GUIDE,
  BRUSH_IDS,
  BRUSH_PARAM_KEYS,
  BRUSH_PARAM_RANGES,
  brushHalfWidth,
  defaultBrushParams,
  drawBrushStroke,
  getBrush,
  readBrushParams,
  resolveBrush,
  type BrushId,
} from './brushes';
import { painterSystemPrompt } from '../data/painters';
import { getPainter } from './script';

describe('brush pack', () => {
  it('has twelve named brushes with a name, description, guide and defaults', () => {
    expect(BRUSHES).toHaveLength(12);
    expect(new Set(BRUSHES.map((b) => b.id))).toEqual(new Set(BRUSH_IDS));
    for (const brush of BRUSHES) {
      expect(brush.name.trim().length).toBeGreaterThan(3);
      expect(brush.description.trim().length).toBeGreaterThan(20);
      expect(BRUSH_GUIDE).toContain(`- ${brush.id} (`);
      for (const key of BRUSH_PARAM_KEYS) {
        const value = brush.defaults[key];
        const [min, max] = BRUSH_PARAM_RANGES[key];
        expect(value, `${brush.id}.${key}`).toBeGreaterThanOrEqual(min);
        expect(value, `${brush.id}.${key}`).toBeLessThanOrEqual(max);
      }
    }
  });

  it('gives each brush a different character (defaults differ)', () => {
    const signatures = new Set(BRUSHES.map((b) => `${b.defaults.taper}|${b.defaults.grain}|${b.defaults.opacity}|${b.defaults.wetness}|${b.defaults.bristles}|${b.defaults.ragged}`));
    expect(signatures.size).toBe(BRUSHES.length);
  });

  it('lists one prompt guide line per brush', () => {
    const lines = BRUSH_GUIDE.split('\n');
    expect(lines).toHaveLength(BRUSHES.length);
    for (const brush of BRUSHES) expect(BRUSH_GUIDE).toContain(`- ${brush.id} (`);
    expect(painterSystemPrompt('hana')).toContain(BRUSH_GUIDE);
  });
});

describe('brush selection and parameters', () => {
  it('accepts a brush from the style pack and falls back for unknown or off-style names', () => {
    expect(resolveBrush('ink', ['ink', 'nib'], 'ink')).toEqual({ brush: 'ink', fellBack: false });
    expect(resolveBrush('IMPASTO', ['impasto'], 'impasto')).toEqual({ brush: 'impasto', fellBack: false });
    expect(resolveBrush('glitter', ['ink', 'nib'], 'ink')).toEqual({ brush: 'ink', fellBack: true });
    expect(resolveBrush('impasto', ['ink', 'nib'], 'ink')).toEqual({ brush: 'ink', fellBack: true });
    expect(resolveBrush(undefined, ['ink', 'nib'], 'ink')).toEqual({ brush: 'ink', fellBack: false });
    expect(resolveBrush('round', ['ink', 'nib'], 'ink')).toEqual({ brush: 'ink', fellBack: false });
  });

  it('clamps out-of-range parameters and counts the clamps', () => {
    const counter = { clamped: 0 };
    const p = readBrushParams({ taper: 5, pressure: -1, grain: 0.5, wetness: 9, bristles: 99, ragged: 'x' }, defaultBrushParams('impasto'), counter);
    expect(p.taper).toBe(1);
    expect(p.pressure).toBe(0.3);
    expect(p.grain).toBe(0.5);
    expect(p.wetness).toBe(1);
    expect(p.bristles).toBe(24);
    expect(p.ragged).toBe(getBrush('impasto').defaults.ragged);
    expect(counter.clamped).toBe(4);
    // Nested `params` object works too and bristles are rounded to whole numbers.
    const nested = readBrushParams({ params: { bristles: 7.6, opacity: 0.4 } }, defaultBrushParams('drybrush'), { clamped: 0 });
    expect(nested.bristles).toBe(8);
    expect(nested.opacity).toBe(0.4);
  });

  it('tapers and swells the ribbon by taper and pressure', () => {
    const base = { ...defaultBrushParams('ink'), taper: 0.1, ragged: 0 };
    const sharp = { ...base, pressure: 0.5 };
    const full = { ...base, pressure: 2 };
    expect(brushHalfWidth(0, 40, base)).toBeCloseTo(2, 5);
    expect(brushHalfWidth(0.5, 40, base)).toBeCloseTo(20, 5);
    expect(brushHalfWidth(0, 40, base)).toBeCloseTo(brushHalfWidth(1, 40, base), 5);
    // More pressure fills out the shoulder of the stroke; less pressure makes it pinched.
    expect(brushHalfWidth(0.15, 40, full)).toBeGreaterThan(brushHalfWidth(0.15, 40, sharp));
    expect(brushHalfWidth(0.5, 40, full)).toBeCloseTo(20, 5);
  });
});

describe('every style ships with usable brushes', () => {
  it('names only real brushes and includes them in its prompt', () => {
    for (const id of ['vera', 'pip', 'moss', 'hana', 'aldric', 'cinder', 'otto'] as const) {
      const painter = getPainter(id);
      expect(painter.brushes.length, id).toBeGreaterThanOrEqual(3);
      expect(painter.brushes, id).toContain(painter.defaultBrush);
      for (const b of painter.brushes) expect(BRUSH_IDS, `${id}:${b}`).toContain(b);
    }
  });
});

type Call = [string, ...unknown[]];

function fakeCtx() {
  const calls: Call[] = [];
  const handler: ProxyHandler<Record<string, unknown>> = {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      if (prop === 'filter') return '';
      return (...args: unknown[]) => {
        calls.push([prop, ...args]);
      };
    },
    set(target, prop: string, value) {
      target[prop] = value;
      calls.push([`set:${prop}`, value]);
      return true;
    },
  };
  const base: Record<string, unknown> = {};
  return { ctx: new Proxy(base, handler) as unknown as CanvasRenderingContext2D, calls, base };
}

describe('drawBrushStroke', () => {
  const points: Array<[number, number]> = [[10, 50], [25, 44], [45, 40], [65, 44], [85, 52]];
  const size = 512;

  it('draws every brush without errors and each brush leaves its own mark', () => {
    const signatures = new Map<string, string>();
    for (const brush of BRUSH_IDS) {
      const { ctx, calls } = fakeCtx();
      drawBrushStroke(ctx, size, { points, width: 2, fill: '#1d1a17', brush, params: defaultBrushParams(brush), seed: 12345 });
      expect(calls.length, brush).toBeGreaterThan(3);
      for (const call of calls) {
        for (const arg of call.slice(1)) {
          if (typeof arg === 'number') expect(Number.isFinite(arg), `${brush}:${call[0]}`).toBe(true);
        }
      }
      signatures.set(brush, calls.map((c) => c[0]).join(','));
    }
    // At least eight distinct call patterns: the brushes do not share one generic stroke.
    expect(new Set(signatures.values()).size).toBeGreaterThanOrEqual(8);
    expect(signatures.get('stipple')).toContain('arc');
    expect(signatures.get('impasto')).toContain('clip');
    expect(signatures.get('watercolour')).toContain('set:filter');
    expect(signatures.get('pencil')).not.toBe(signatures.get('quill'));
  });

  it('is deterministic for the same seed and handles a single point safely', () => {
    const a = fakeCtx();
    const b = fakeCtx();
    const input = { points, width: 2, fill: '#1d1a17', brush: 'charcoal' as BrushId, params: defaultBrushParams('charcoal'), seed: 42 };
    drawBrushStroke(a.ctx, size, input);
    drawBrushStroke(b.ctx, size, input);
    expect(a.calls).toEqual(b.calls);
    const short = fakeCtx();
    drawBrushStroke(short.ctx, size, { ...input, points: [[5, 5]] });
    expect(short.calls).toHaveLength(0);
  });
});
