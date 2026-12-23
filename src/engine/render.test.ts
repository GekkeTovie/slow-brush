import { describe, expect, it } from 'vitest';
import { brushTip, halfWidthAt, hatchLines, partialPolyline, ribbonPolygon, sampleCurve, strokeCentre, toPx, wobblePolyline } from './render';
import type { Stroke } from './script';

describe('coordinate helpers', () => {
  it('maps 0..100 to pixels', () => {
    expect(toPx(0, 900)).toBe(0);
    expect(toPx(50, 900)).toBe(450);
    expect(toPx(100, 900)).toBe(900);
  });
});

describe('sampleCurve', () => {
  it('returns a dense polyline from the first to the last point', () => {
    const pts = sampleCurve([[0, 0], [50, 20], [100, 0]]);
    expect(pts.length).toBeGreaterThan(10);
    expect(pts[0]).toEqual([0, 0]);
    expect(pts[pts.length - 1]).toEqual([100, 0]);
  });

  it('keeps a two-point curve as a straight segment', () => {
    expect(sampleCurve([[0, 0], [10, 10]])).toEqual([[0, 0], [10, 10]]);
  });
});

describe('partialPolyline', () => {
  it('truncates by length', () => {
    const pts: Array<[number, number]> = [[0, 0], [10, 0], [10, 10]];
    expect(partialPolyline(pts, 0)).toEqual([[0, 0]]);
    const half = partialPolyline(pts, 0.5);
    expect(half[half.length - 1][0]).toBeCloseTo(10, 5);
    expect(half[half.length - 1][1]).toBeCloseTo(0, 5);
    const quarter = partialPolyline(pts, 0.25);
    expect(quarter[quarter.length - 1][0]).toBeCloseTo(5, 5);
    expect(partialPolyline(pts, 1)).toHaveLength(3);
  });

  it('handles zero-length lines safely', () => {
    const pts: Array<[number, number]> = [[5, 5], [5, 5]];
    expect(partialPolyline(pts, 0.5)).toEqual([[5, 5]]);
  });
});

describe('hatchLines', () => {
  it('produces parallel lines spaced by the gap', () => {
    const lines = hatchLines(20, 20, 20, 20, 0, 2);
    expect(lines.length).toBeGreaterThan(8);
    for (const [a, b] of lines) {
      expect(a[1]).toBeCloseTo(b[1], 6);
    }
    const ys = lines.map(([a]) => a[1]).sort((p, q) => p - q);
    expect(ys[1] - ys[0]).toBeCloseTo(2, 5);
  });

  it('rotates the lines with the angle', () => {
    const lines = hatchLines(10, 10, 30, 30, 90, 3);
    for (const [a, b] of lines) expect(a[0]).toBeCloseTo(b[0], 5);
  });
});

describe('wobblePolyline', () => {
  const line: Array<[number, number]> = [[0, 50], [25, 50], [50, 50], [75, 50], [100, 50]];

  it('is deterministic and leaves both endpoints exactly in place', () => {
    const a = wobblePolyline(line, 0.3, 99);
    const b = wobblePolyline(line, 0.3, 99);
    expect(a).toEqual(b);
    expect(a[0]).toEqual([0, 50]);
    expect(a[a.length - 1]).toEqual([100, 50]);
    expect(wobblePolyline(line, 0.3, 100)).not.toEqual(a);
  });

  it('never moves a point farther than the amplitude from the path', () => {
    const amplitude = 0.3;
    const wobbled = wobblePolyline(line, amplitude, 7);
    for (const p of wobbled) expect(Math.abs(p[1] - 50)).toBeLessThanOrEqual(amplitude + 1e-9);
    expect(wobbled.some((p) => Math.abs(p[1] - 50) > 0.05)).toBe(true);
  });

  it('returns a copy for zero amplitude or a single point', () => {
    const copy = wobblePolyline(line, 0, 3);
    expect(copy).toEqual(line);
    expect(copy).not.toBe(line);
    expect(wobblePolyline([[5, 5]], 0.4, 3)).toEqual([[5, 5]]);
  });
});

describe('brush pressure and ribbon', () => {
  it('tapers at the ends and peaks in the middle', () => {
    expect(halfWidthAt(0, 2, 0.5)).toBeCloseTo(0.5, 6);
    expect(halfWidthAt(0.5, 2, 0.5)).toBeCloseTo(1, 6);
    expect(halfWidthAt(1, 2, 0.5)).toBeCloseTo(0.5, 6);
    expect(halfWidthAt(0.25, 2, 0.5)).toBeCloseTo(halfWidthAt(0.75, 2, 0.5), 6);
    expect(halfWidthAt(-2, 2, 0.5)).toBeCloseTo(0.5, 6);
    expect(halfWidthAt(9, 2, 0.5)).toBeCloseTo(0.5, 6);
  });

  it('builds a closed outline around a straight path within the stroke width', () => {
    const pts: Array<[number, number]> = [[10, 50], [30, 50], [50, 50], [70, 50]];
    const ribbon = ribbonPolygon(pts, 2);
    expect(ribbon).toHaveLength(pts.length * 2);
    for (const [x, y] of ribbon) {
      expect(x).toBeGreaterThanOrEqual(10);
      expect(x).toBeLessThanOrEqual(70);
      expect(Math.abs(y - 50)).toBeLessThanOrEqual(1 + 1e-9);
    }
    // Left side runs forward, right side runs back, so the outline closes cleanly.
    expect(ribbon[0][0]).toBeCloseTo(10, 6);
    expect(ribbon[ribbon.length - 1][0]).toBeCloseTo(10, 6);
    expect(ribbonPolygon([[5, 5]], 2)).toEqual([]);
    expect(ribbonPolygon([[5, 5], [5, 5]], 2)).toEqual([]);
  });
});

describe('brush tip', () => {
  it('travels along a line', () => {
    const stroke: Stroke = { kind: 'line', color: 'ink', x1: 10, y1: 20, x2: 90, y2: 60, width: 1 };
    expect(brushTip(stroke, 0)).toEqual([10, 20]);
    expect(brushTip(stroke, 0.5)).toEqual([50, 40]);
    expect(brushTip(stroke, 1)).toEqual([90, 60]);
  });

  it('follows a curve and an ellipse', () => {
    const curve: Stroke = { kind: 'curve', color: 'ink', points: [[0, 0], [50, 30], [100, 0]], width: 1 };
    const start = brushTip(curve, 0);
    const end = brushTip(curve, 1);
    expect(start).toEqual([0, 0]);
    expect(end[0]).toBeCloseTo(100, 5);
    expect(end[1]).toBeCloseTo(0, 5);
    const ellipse: Stroke = { kind: 'ellipse', color: 'ink', cx: 50, cy: 50, rx: 10, ry: 20, fill: false, width: 1 };
    const top = brushTip(ellipse, 0);
    expect(top[0]).toBeCloseTo(50, 6);
    expect(top[1]).toBeCloseTo(30, 6);
  });

  it('gives a starting point for every stroke kind', () => {
    const strokes: Stroke[] = [
      { kind: 'polygon', color: 'ink', points: [[1, 2], [3, 4], [5, 6]], fill: true, width: 1 },
      { kind: 'hatch', color: 'ink', x: 1, y: 2, w: 4, h: 4, angle: 0, gap: 2, width: 1 },
      { kind: 'wash', color: 'ink', x: 3, y: 4, w: 5, h: 5, opacity: 0.2 },
      { kind: 'dot', color: 'ink', x: 7, y: 8, r: 1 },
      { kind: 'seal', color: 'ink', x: 9, y: 9, size: 4, label: 'A' },
    ];
    for (const stroke of strokes) {
      const tip = brushTip(stroke, 0.5);
      expect(Number.isFinite(tip[0])).toBe(true);
      expect(Number.isFinite(tip[1])).toBe(true);
      const centre = strokeCentre(stroke);
      expect(Number.isFinite(centre[0])).toBe(true);
    }
  });
});
