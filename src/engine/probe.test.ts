import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chat, PollinationsError } from './api';
import { buildScriptMessages } from '../data/painters';
import { auditScript } from './audit';
import { validateScript } from './script';

/**
 * Live model probe — skipped unless PROBE_MODELS=1.
 *
 *   POLLINATIONS_API_KEY=… PROBE_MODELS=1 npx vitest run src/engine/probe.test.ts
 *
 * Sends the same prompt to each candidate text model, a fixed number of repetitions, and records
 * status, latency, JSON validity, audit issues and stroke count to docs/model-probe.json.
 * Without a key every call returns 401 (recorded below), which is why this is not part of the
 * default unit suite.
 */
const PROMPT =
  'a small cottage on the edge of a small mound surrounded by thick leaved oaks, moon shining over the whole view';
const CANDIDATES = [
  'openai/gpt-6.2-sol',
  'openai/gpt-6.3-astra',
  'moonshotai/kimi-k3.1-pro',
  'deepseek/deepseek-v4.1-flash-1017',
  'mistralai/mistral-large-4',
  'openai/gpt-5.4-nano',
];
const REPETITIONS = Number(process.env.PROBE_REPS ?? 3);

interface ProbeRow {
  model: string;
  rep: number;
  status: number | null;
  ms: number;
  jsonOk: boolean;
  auditOk: boolean;
  strokes: number | null;
  issues: string[];
  error?: string;
}

describe.skipIf(!process.env.PROBE_MODELS)('live model probe', () => {
  it(
    'sends the salon prompt to every candidate model and writes docs/model-probe.json',
    async () => {
      const token = process.env.POLLINATIONS_API_KEY ?? null;
      const rows: ProbeRow[] = [];
      const messages = buildScriptMessages('vera', PROMPT, 4711);
      for (const model of CANDIDATES) {
        for (let rep = 1; rep <= REPETITIONS; rep += 1) {
          const started = Date.now();
          try {
            const result = await chat({
              token,
              model,
              messages,
              maxTokens: 5200,
              json: true,
              reasoningEffort: 'minimal',
              timeoutMs: 60_000,
            });
            let jsonOk = false;
            let auditOk = false;
            let strokes: number | null = null;
            let issues: string[] = [];
            try {
              const parsed = JSON.parse(result.text) as unknown;
              jsonOk = true;
              const checked = validateScript(parsed, 'vera');
              if (checked.ok && checked.script) {
                strokes = checked.script.strokes.length;
                const audit = auditScript(checked.script, 'vera', checked);
                auditOk = audit.ok;
                issues = audit.issues;
              } else {
                issues = [checked.error ?? 'validation failed'];
              }
            } catch {
              issues = ['reply was not valid JSON'];
            }
            rows.push({ model, rep, status: 200, ms: Date.now() - started, jsonOk, auditOk, strokes, issues });
          } catch (error) {
            const status = error instanceof PollinationsError ? error.status : null;
            const message = error instanceof Error ? error.message : String(error);
            rows.push({ model, rep, status, ms: Date.now() - started, jsonOk: false, auditOk: false, strokes: null, issues: [], error: message });
            if (status === 401) break; // no key: one probe per model is enough
          }
        }
      }
      const outDir = resolve(process.cwd(), 'docs');
      mkdirSync(outDir, { recursive: true });
      const summary = {
        checkedAt: new Date().toISOString(),
        prompt: PROMPT,
        repetitions: REPETITIONS,
        hadKey: Boolean(token),
        rows,
      };
      writeFileSync(resolve(outDir, 'model-probe.json'), JSON.stringify(summary, null, 2));
      expect(rows.length).toBeGreaterThan(0);
    },
    300_000,
  );
});
