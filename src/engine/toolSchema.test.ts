import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BRUSH_GUIDE, BRUSH_IDS, BRUSH_PARAM_KEYS, BRUSH_PARAM_RANGES } from './brushes';
import { PAINT_TOOL, TOOL_BRUSHES, checkPaintToolArgs } from './toolSchema';
import { painterSystemPrompt, PAINTER_IDS } from '../data/painters';
import { PAINTER_EXAMPLES } from '../data/painterExamples';
import { PAINTERS, validateScript } from './script';
import { requestPainting } from './paint';
import { TEXT_MODEL_PRIMARY } from './models';

describe('draw_painting tool definition', () => {
  it('publishes one function with the stroke kinds, every brush and every brush parameter', () => {
    expect(PAINT_TOOL.type).toBe('function');
    expect(PAINT_TOOL.function.name).toBe('draw_painting');
    const params = PAINT_TOOL.function.parameters;
    expect(params.required).toEqual(['title', 'strokes']);
    expect(params.properties.strokes.maxItems).toBe(160);
    const props = params.properties.strokes.items.properties as Record<string, Record<string, unknown>>;
    expect(props.kind.enum).toEqual(['line', 'curve', 'polygon', 'ellipse', 'hatch', 'wash', 'dot', 'seal']);
    expect(props.brush.enum).toEqual(BRUSH_IDS);
    expect(TOOL_BRUSHES).toEqual(BRUSH_IDS);
    for (const key of BRUSH_PARAM_KEYS) {
      expect(props[key].minimum, key).toBe(BRUSH_PARAM_RANGES[key][0]);
      expect(props[key].maximum, key).toBe(BRUSH_PARAM_RANGES[key][1]);
    }
    expect(props.bristles.type).toBe('integer');
  });

  it('matches the open community JSON schema file', () => {
    const raw = readFileSync(resolve(process.cwd(), 'community/paint-tool-schema.json'), 'utf8');
    expect(JSON.parse(raw)).toEqual(JSON.parse(JSON.stringify(PAINT_TOOL.function)));
  });

  it('accepts every worked example as valid tool arguments with no fallback', () => {
    for (const id of PAINTER_IDS) {
      const checked = checkPaintToolArgs(PAINTER_EXAMPLES[id].raw, id);
      expect(checked.ok, id).toBe(true);
      expect(checked.dropped, id).toBe(0);
      expect(checked.clamped, id).toBe(0);
      expect(checked.fallback, id).toBe(0);
    }
  });
});

describe('prompt guidance for brushes and styles', () => {
  it('gives every painter the brush pack, its style name and its own brushes', () => {
    for (const id of PAINTER_IDS) {
      const painter = PAINTERS.find((p) => p.id === id)!;
      const prompt = painterSystemPrompt(id);
      expect(prompt).toContain(BRUSH_GUIDE);
      expect(prompt).toContain(`You paint in this style: ${painter.style}.`);
      for (const brush of painter.brushes) expect(prompt, `${id}:${brush}`).toContain(brush);
    }
  });

  it('gives the four new styles their own voice and colours', () => {
    expect(painterSystemPrompt('hana')).toMatch(/sumi-e/i);
    expect(painterSystemPrompt('hana')).toContain('"vermilion"');
    expect(painterSystemPrompt('aldric')).toMatch(/illuminator/i);
    expect(painterSystemPrompt('aldric')).toContain('"ultramarine"');
    expect(painterSystemPrompt('cinder')).toMatch(/charcoal/i);
    expect(painterSystemPrompt('otto')).toMatch(/impasto/i);
  });
});

describe('brush safety: bad names and bad parameters fall back without failing the sitting', () => {
  const base = [
    { kind: 'wash', color: 'ink', x: 0, y: 0, w: 100, h: 34, opacity: 0.12 },
    { kind: 'line', color: 'ink', x1: 20, y1: 40, x2: 70, y2: 30, width: 2, brush: 'glitter', taper: 9, grain: -4, bristles: 999, wetness: 12 },
    { kind: 'curve', color: 'ink', points: [[20, 50], [40, 44], [60, 52]], width: 1.5, brush: 'IMPASSO' },
    { kind: 'curve', color: 'vermilion', points: [[30, 60], [50, 64], [70, 58]], width: 1.4, brush: 'nib', pressure: 0.8 },
  ];

  it('turns a bad brush name into the style brush and clamps bad parameters', () => {
    const checked = validateScript({ title: 'Fallback', strokes: base }, 'hana');
    expect(checked.ok).toBe(true);
    const [line, wrongStyle, good] = checked.script!.strokes.slice(1);
    // Unknown brush -> the style's own brush (sumi-e ink).
    expect(line.brush).toBe('ink');
    expect(line.taper).toBe(1);
    expect(line.grain).toBe(0);
    expect(line.bristles).toBe(24);
    expect(line.wetness).toBe(1);
    // Real brush, but not in this style's pack -> falls back too.
    expect(wrongStyle.brush).toBe('ink');
    // A valid brush from the pack is kept and its parameters applied.
    expect(good.brush).toBe('nib');
    expect(good.pressure).toBe(0.8);
    expect(checked.fallback).toBe(2);
    expect(checked.dropped).toBe(0);
  });

  it('keeps a sitting alive when the model reply uses an invented brush and wild values', async () => {
    // A valid sumi-e script, but one stroke names a brush that does not exist and asks
    // for an impossible taper. The audit is happy and the painting still finishes.
    const raw = JSON.parse(JSON.stringify(PAINTER_EXAMPLES.hana.raw)) as { title: string; strokes: Array<Record<string, unknown>> };
    const wildIndex = raw.strokes.findIndex((s) => s.kind === 'curve');
    raw.strokes[wildIndex] = { ...raw.strokes[wildIndex], brush: 'glitter', taper: 9 };
    const reply = JSON.stringify(raw);
    const fetchImpl = vi.fn(async () =>
      new Response(
        JSON.stringify({
          model: TEXT_MODEL_PRIMARY,
          choices: [{ message: { role: 'assistant', content: reply } }],
          usage: { prompt_tokens: 10, completion_tokens: 10 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ) as unknown as typeof fetch;
    const result = await requestPainting('sk_test', 'hana', 'a crane', 5, { fetchImpl });
    expect(result.script.painter).toBe('hana');
    expect(result.script.strokes).toHaveLength(raw.strokes.length);
    expect(result.script.strokes.every((s) => ['ink', 'nib', 'drybrush', 'stipple'].includes(s.brush ?? ''))).toBe(true);
    expect(result.script.strokes[wildIndex].brush).toBe('ink');
    expect(result.script.strokes[wildIndex].taper).toBe(1);
    expect(result.check.fallback).toBe(1);
    expect(result.check.clamped).toBe(1);
    expect(result.check.dropped).toBe(0);
    expect(result.repaired).toBe(false);
    expect(result.modelsTried).toEqual([TEXT_MODEL_PRIMARY]);
  });

  it('never throws on junk tool arguments', () => {
    for (const junk of [null, 'text', 42, { strokes: 'no' }, { strokes: [null, { kind: 'line', color: 'ink' }] }]) {
      const checked = checkPaintToolArgs(junk, 'otto');
      expect(typeof checked.ok).toBe('boolean');
      if (checked.ok) expect(checked.script).not.toBeNull();
    }
  });
});
