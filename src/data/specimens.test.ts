import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildScriptMessages, PAINTER_IDS, painterSystemPrompt } from './painters';
import { PAINTER_EXAMPLES } from './painterExamples';
import { PROMPT_CARDS } from './promptCards';
import { SPECIMENS } from './specimens';
import { getPainter } from '../engine/script';
import { PAINT_COST_NOTE, requestPainting, paintErrorMessage } from '../engine/paint';
import { PollinationsError } from '../engine/api';
import { TEXT_MODEL_FALLBACK, TEXT_MODEL_PRIMARY } from '../engine/models';
import { chatJson } from '../engine/api';

describe('painters', () => {
  it('gives every painter its own allowed colours and a seal', () => {
    for (const id of PAINTER_IDS) {
      const prompt = painterSystemPrompt(id);
      expect(prompt).toMatch(/Allowed colours for you/);
      expect(prompt).toMatch(/seal/);
      expect(prompt).toContain('JSON');
    }
    expect(painterSystemPrompt('vera')).toContain('"vermilion"');
    expect(painterSystemPrompt('vera')).not.toContain('"tomato"');
    expect(painterSystemPrompt('pip')).toContain('"mustard"');
    expect(painterSystemPrompt('moss')).toContain('"sage"');
  });

  it('builds a user message with the trimmed prompt and the seed', () => {
    const messages = buildScriptMessages('pip', '  the last tram  ', 77);
    expect(messages).toHaveLength(2);
    expect(messages[0].role).toBe('system');
    expect(messages[1].content).toContain('"the last tram"');
    expect(messages[1].content).toContain('77');
  });
});

describe('prompt cards', () => {
  it('has a non-empty deck with unique ids', () => {
    expect(PROMPT_CARDS.length).toBeGreaterThanOrEqual(8);
    const ids = new Set(PROMPT_CARDS.map((c) => c.id));
    expect(ids.size).toBe(PROMPT_CARDS.length);
    for (const card of PROMPT_CARDS) {
      expect(card.text.trim().length).toBeGreaterThan(3);
      expect(card.mood.trim().length).toBeGreaterThan(2);
    }
  });

  it('matches the open community JSON file', () => {
    const raw = readFileSync(resolve(process.cwd(), 'community/prompt-cards.json'), 'utf8');
    expect(JSON.parse(raw)).toEqual(PROMPT_CARDS);
  });
});

describe('studio specimens', () => {
  it('are valid scripts for their painter', () => {
    expect(SPECIMENS.length).toBe(7);
    for (const specimen of SPECIMENS) {
      expect(specimen.script.strokes.length).toBeGreaterThanOrEqual(15);
      expect(specimen.script.strokes.length).toBeLessThanOrEqual(160);
      expect(specimen.script.painter).toBe(specimen.painter);
    }
  });

  it('include one specimen per painter', () => {
    expect(new Set(SPECIMENS.map((s) => s.painter))).toEqual(new Set(PAINTER_IDS));
  });

  it('notes report the real stroke count', () => {
    for (const specimen of SPECIMENS) {
      expect(specimen.note).toContain(`${specimen.script.strokes.length} strokes`);
      expect(specimen.note).toContain(getPainter(specimen.painter).style);
    }
  });

  it('covers every style, including sumi-e, illumination, charcoal and oil', () => {
    const idOf = (painter: string) => SPECIMENS.find((s) => s.painter === painter)?.id;
    expect(idOf('hana')).toBe('hana-crane');
    expect(idOf('aldric')).toBe('aldric-hare');
    expect(idOf('cinder')).toBe('cinder-boat');
    expect(idOf('otto')).toBe('otto-harbour');
    // Each new specimen really uses several brushes from its own pack.
    for (const id of ['hana-crane', 'aldric-hare', 'cinder-boat', 'otto-harbour']) {
      const specimen = SPECIMENS.find((s) => s.id === id)!;
      const used = new Set(specimen.script.strokes.map((s) => s.brush).filter(Boolean));
      expect(used.size, id).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('requestPainting', () => {
  const goodRaw = PAINTER_EXAMPLES.vera.raw;
  const goodScript = JSON.stringify(goodRaw);
  const badRaw = JSON.stringify({ title: 'Nothing', strokes: [] });

  function response(content: string, model = TEXT_MODEL_PRIMARY) {
    return new Response(
      JSON.stringify({
        model,
        choices: [{ message: { role: 'assistant', content } }],
        usage: { prompt_tokens: 100, completion_tokens: 50 },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }

  function errorResponse(status: number, message = 'nope') {
    return new Response(JSON.stringify({ error: { message } }), { status, headers: { 'Content-Type': 'application/json' } });
  }

  it('returns a checked script and the usage from the primary model', async () => {
    const fetchImpl = vi.fn(async () => response(goodScript)) as unknown as typeof fetch;
    const result = await requestPainting('sk_test', 'vera', 'a cottage', 12, { fetchImpl });
    expect(result.script.title).toBe('Cottage under the harvest moon');
    expect(result.script.strokes).toHaveLength(goodRaw.strokes.length);
    expect(result.usage).toEqual({ promptTokens: 100, completionTokens: 50 });
    expect(result.check).toEqual({ dropped: 0, clamped: 0, truncated: 0, fallback: 0 });
    expect(result.model).toBe(TEXT_MODEL_PRIMARY);
    expect(result.modelsTried).toEqual([TEXT_MODEL_PRIMARY]);
    expect(result.repaired).toBe(false);
    const call = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call[0]).toContain('/v1/chat/completions');
    const body = JSON.parse((call[1] as RequestInit).body as string);
    expect(body.model).toBe(TEXT_MODEL_PRIMARY);
    expect(body.response_format).toEqual({ type: 'json_object' });
    expect(body.messages[0].content).toContain('Cottage under the harvest moon');
    expect((call[1] as RequestInit).headers).toMatchObject({ Authorization: 'Bearer sk_test' });
  });

  it('sends studio feedback once, then accepts the repaired script on the same model', async () => {
    const calls: Array<Record<string, unknown>> = [];
    const fetchImpl = vi.fn(async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      calls.push(body);
      return calls.length === 1 ? response(badRaw) : response(goodScript);
    }) as unknown as typeof fetch;
    const result = await requestPainting('sk_test', 'vera', 'a cottage', 12, { fetchImpl });
    expect(calls).toHaveLength(2);
    expect(calls[0].model).toBe(TEXT_MODEL_PRIMARY);
    expect(calls[1].model).toBe(TEXT_MODEL_PRIMARY);
    const messages = calls[1].messages as Array<{ role: string; content: string }>;
    expect(messages).toHaveLength(4);
    expect(messages[2].role).toBe('assistant');
    expect(messages[3].content).toMatch(/studio check rejected/);
    expect(messages[3].content).toMatch(/too few usable strokes/i);
    expect(result.repaired).toBe(true);
    expect(result.modelsTried).toEqual([TEXT_MODEL_PRIMARY]);
  });

  it('retries once with feedback, then fails cleanly after the fallback', async () => {
    const fetchImpl = vi.fn(async () => response(badRaw, TEXT_MODEL_PRIMARY)) as unknown as typeof fetch;
    await expect(requestPainting('sk_test', 'vera', 'nothing', 1, { fetchImpl })).rejects.toMatchObject({ code: 'bad_output' });
    const calls = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls;
    expect(calls).toHaveLength(3);
    const models = calls.map((c) => JSON.parse((c[1] as RequestInit).body as string).model);
    expect(models).toEqual([TEXT_MODEL_PRIMARY, TEXT_MODEL_PRIMARY, TEXT_MODEL_FALLBACK]);
  });

  it('falls back to nano when the primary model is unavailable', async () => {
    const models: string[] = [];
    const fetchImpl = vi.fn(async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as { model: string };
      models.push(body.model);
      if (body.model === TEXT_MODEL_PRIMARY) return errorResponse(403, 'model not allowed');
      return response(goodScript, TEXT_MODEL_FALLBACK);
    }) as unknown as typeof fetch;
    const result = await requestPainting('sk_test', 'vera', 'a cottage', 12, { fetchImpl });
    expect(models).toEqual([TEXT_MODEL_PRIMARY, TEXT_MODEL_FALLBACK]);
    expect(result.model).toBe(TEXT_MODEL_FALLBACK);
    expect(result.modelsTried).toEqual([TEXT_MODEL_PRIMARY, TEXT_MODEL_FALLBACK]);
    expect(result.repaired).toBe(false);
  });

  it('stops at once on 401 and does not try the fallback', async () => {
    const fetchImpl = vi.fn(async () => errorResponse(401, 'A valid API key is required')) as unknown as typeof fetch;
    await expect(requestPainting('sk_test', 'vera', 'x', 1, { fetchImpl })).rejects.toMatchObject({ code: 'unauthorized' });
    expect((fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(1);
  });

  it('accepts fenced JSON wrapped around a valid script', async () => {
    const fetchImpl = vi.fn(async () => response('```json\n' + goodScript + '\n```')) as unknown as typeof fetch;
    const result = await requestPainting('sk_test', 'vera', 'a cottage', 12, { fetchImpl });
    expect(result.script.title).toBe('Cottage under the harvest moon');
    expect((fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(1);
  });

  it('uses chatJson retry for fenced JSON', async () => {
    const calls: string[] = [];
    const fetchImpl = vi.fn(async () => {
      calls.push('call');
      return response('```json\n' + goodScript + '\n```', TEXT_MODEL_FALLBACK);
    }) as unknown as typeof fetch;
    const result = await chatJson({
      token: 'sk_test',
      messages: [{ role: 'user', content: 'hi' }],
      fetchImpl,
      validate: (v) => (v && typeof v === 'object' ? (v as { title: string }) : null),
    });
    expect(result.data.title).toBe('Cottage under the harvest moon');
    expect(calls).toHaveLength(1);
  });

  it('maps error codes to calm studio copy', () => {
    expect(paintErrorMessage(new PollinationsError('needs_key', 'x'))).toMatch(/Sign in/);
    expect(paintErrorMessage(new PollinationsError('insufficient', 'x'))).toMatch(/balance|model permissions/i);
    expect(paintErrorMessage(new PollinationsError('rate_limited', 'x'))).toMatch(/busy/);
    expect(paintErrorMessage(new PollinationsError('bad_output', 'Script broke'))).toBe('Script broke');
    expect(paintErrorMessage(new Error('boom'))).toMatch(/snag/);
  });
});

describe('paint cost notice', () => {
  it('says one sitting can take up to three model calls', () => {
    expect(PAINT_COST_NOTE).toMatch(/up to three model calls/i);
  });

  it('is shown in the studio before painting and in the sign-in gate', () => {
    const app = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf8');
    const studioNote = app.match(/<p[^>]*data-testid="cost-note"[^>]*>[\s\S]*?<\/p>/)?.[0] ?? '';
    expect(studioNote).toContain('{PAINT_COST_NOTE}');
    const gateList = app.match(/<ul className="gate-list">[\s\S]*?<\/ul>/)?.[0] ?? '';
    expect(gateList).toContain('{PAINT_COST_NOTE}');
  });
});
