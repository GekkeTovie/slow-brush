import { describe, expect, it } from 'vitest';
import { PAINTER_IDS, painterSystemPrompt } from '../data/painters';
import { PAINTER_EXAMPLES } from '../data/painterExamples';
import { SPECIMENS } from '../data/specimens';
import { auditScript, PAINTER_STROKE_LIMIT } from './audit';
import { validateScript, type DrawingScript } from './script';

function exampleScript(painter: 'vera' | 'pip' | 'moss'): DrawingScript {
  const checked = validateScript(PAINTER_EXAMPLES[painter].raw, painter);
  if (!checked.ok || !checked.script) throw new Error(`example failed validation: ${checked.error}`);
  return checked.script;
}

function clone(script: DrawingScript): DrawingScript {
  return JSON.parse(JSON.stringify(script)) as DrawingScript;
}

describe('few-shot painter examples', () => {
  it('every example passes validation and the studio audit', () => {
    for (const id of PAINTER_IDS) {
      const checked = validateScript(PAINTER_EXAMPLES[id].raw, id);
      expect(checked.ok, `${id} validation`).toBe(true);
      expect(checked.dropped).toBe(0);
      expect(checked.clamped).toBe(0);
      const script = checked.script as DrawingScript;
      const audit = auditScript(script, id, checked);
      expect(audit.issues, `${id} audit`).toEqual([]);
      expect(audit.ok).toBe(true);
      expect(script.strokes.length).toBeLessThanOrEqual(PAINTER_STROKE_LIMIT[id]);
      expect(script.strokes[0].kind).toBe('wash');
      expect(script.strokes[script.strokes.length - 1].kind).toBe('seal');
    }
  });

  it('embeds each example in its painter prompt', () => {
    for (const id of PAINTER_IDS) {
      const prompt = painterSystemPrompt(id);
      expect(prompt).toContain(PAINTER_EXAMPLES[id].title);
      expect(prompt).toContain(`at most ${PAINTER_STROKE_LIMIT[id]} strokes`);
      expect(prompt).toMatch(/HARD COMPOSITION RULES/);
      expect(prompt).toMatch(/Horizon and ground first/);
    }
  });

  it('keeps the Vera example on the cottage prompt, with trees as clusters and no solid ink house', () => {
    const script = exampleScript('vera');
    const fills = script.strokes.filter((s) => (s.kind === 'polygon' || s.kind === 'ellipse') && s.fill);
    // Only the small lit window is filled (vermilion); no solid ink mass.
    expect(fills.length).toBeGreaterThan(0);
    expect(fills.every((s) => s.color === 'vermilion')).toBe(true);
    const crownEllipses = script.strokes.filter((s) => s.kind === 'ellipse' && !s.fill && s.rx >= 4 && s.rx <= 11);
    expect(crownEllipses.length).toBeGreaterThanOrEqual(10);
  });
});

describe('studio specimens', () => {
  it('all pass the studio audit', () => {
    for (const specimen of SPECIMENS) {
      const audit = auditScript(specimen.script, specimen.painter);
      expect(audit.issues, specimen.id).toEqual([]);
    }
  });
});

describe('auditScript', () => {
  it('rejects a script without washes', () => {
    const script = clone(exampleScript('vera'));
    script.strokes = script.strokes.filter((s) => s.kind !== 'wash');
    const audit = auditScript(script, 'vera');
    expect(audit.ok).toBe(false);
    expect(audit.issues.join(' ')).toMatch(/wash/i);
  });

  it('rejects a missing seal and a seal that is not last', () => {
    const script = clone(exampleScript('pip'));
    script.strokes = script.strokes.filter((s) => s.kind !== 'seal');
    expect(auditScript(script, 'pip').issues.join(' ')).toMatch(/Missing seal/i);

    const moved = clone(exampleScript('pip'));
    const seal = moved.strokes.pop();
    moved.strokes.splice(3, 0, seal as (typeof moved.strokes)[number]);
    expect(auditScript(moved, 'pip').issues.join(' ')).toMatch(/last stroke/i);
  });

  it('rejects a solid ink blob filling a building', () => {
    const script = clone(exampleScript('vera'));
    script.strokes.splice(script.strokes.length - 1, 0, {
      kind: 'polygon',
      color: 'ink',
      points: [[30, 30], [70, 30], [70, 70], [30, 70]],
      fill: true,
      width: 1,
    });
    const audit = auditScript(script, 'vera');
    expect(audit.ok).toBe(false);
    expect(audit.issues.join(' ')).toMatch(/ink-filled shape/i);
  });

  it('rejects too many strokes and too few strokes', () => {
    const script = clone(exampleScript('vera'));
    while (script.strokes.length <= PAINTER_STROKE_LIMIT.vera) {
      script.strokes.splice(script.strokes.length - 1, 0, { kind: 'dot', color: 'vermilion', x: 50, y: 50, r: 0.4 });
    }
    // Push one more stroke past the limit.
    script.strokes.splice(script.strokes.length - 1, 0, { kind: 'dot', color: 'vermilion', x: 50, y: 50, r: 0.4 });
    const tooMany = auditScript(script, 'vera');
    expect(tooMany.ok).toBe(false);
    expect(tooMany.issues.join(' ')).toMatch(/limit is 64/i);

    const sparse = clone(exampleScript('vera'));
    sparse.strokes = sparse.strokes.slice(0, 8);
    // Keep the seal last.
    sparse.strokes.push({ kind: 'seal', color: 'vermilion', x: 87, y: 88, size: 6.5, label: 'VV' });
    const tooFew = auditScript(sparse, 'vera');
    expect(tooFew.ok).toBe(false);
    expect(tooFew.issues.join(' ')).toMatch(/at least 12 strokes/i);
  });

  it('rejects too many heavy outlines', () => {
    const script = clone(exampleScript('vera'));
    script.strokes = script.strokes.map((s) => {
      if (s.kind === 'curve') return { ...s, width: 3.6 };
      return s;
    });
    const audit = auditScript(script, 'vera');
    expect(audit.ok).toBe(false);
    expect(audit.issues.join(' ')).toMatch(/very thick/i);
  });

  it('rejects a one-colour script without accents', () => {
    const script = clone(exampleScript('vera'));
    script.strokes = script.strokes.map((s) => ({ ...s, color: 'ink' }));
    const audit = auditScript(script, 'vera');
    expect(audit.ok).toBe(false);
    expect(audit.issues.join(' ')).toMatch(/one colour/i);
  });

  it('rejects a tiny subject hiding in the corner', () => {
    const script: DrawingScript = {
      title: 'Tiny',
      painter: 'vera',
      strokes: [
        { kind: 'wash', color: 'ink', x: 0, y: 0, w: 100, h: 34, opacity: 0.1 },
        { kind: 'wash', color: 'ink', x: 0, y: 62, w: 100, h: 26, opacity: 0.12 },
        { kind: 'wash', color: 'ink', x: 0, y: 30, w: 100, h: 20, opacity: 0.06 },
        ...Array.from({ length: 10 }, (_, i) => ({ kind: 'dot' as const, color: 'vermilion' as const, x: 6 + i, y: 6, r: 0.5 })),
        { kind: 'seal', color: 'vermilion', x: 88, y: 88, size: 6, label: 'VV' },
      ],
    };
    const audit = auditScript(script, 'vera');
    expect(audit.ok).toBe(false);
    expect(audit.issues.join(' ')).toMatch(/tiny|edge/i);
  });

  it('reports validation faults and a missing ground plane', () => {
    const script = clone(exampleScript('vera'));
    script.strokes = script.strokes.filter((s) => !((s.kind === 'wash' && s.y >= 45) || (s.kind === 'hatch' && s.y >= 55)));
    const audit = auditScript(script, 'vera', { dropped: 2, clamped: 3 });
    expect(audit.ok).toBe(false);
    const text = audit.issues.join(' ');
    expect(text).toMatch(/2 stroke\(s\) were dropped/i);
    expect(text).toMatch(/3 values were outside/i);
    expect(text).toMatch(/ground plane/i);
  });
});
