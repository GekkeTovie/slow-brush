import { chat, parseJsonLoose, PollinationsError, type ChatMessage, type ChatUsage } from './api';
import { buildFeedbackMessages, buildScriptMessages } from '../data/painters';
import { auditScript } from './audit';
import { TEXT_MODEL_FALLBACK, TEXT_MODEL_PRIMARY } from './models';
import { checkPaintToolArgs } from './toolSchema';
import type { DrawingScript, PainterId, ScriptCheck } from './script';

export interface PaintResult {
  script: DrawingScript;
  usage: ChatUsage;
  model: string;
  check: Pick<ScriptCheck, 'dropped' | 'clamped' | 'truncated' | 'fallback'>;
  /** Models tried, in order. The last entry is the model that delivered the script. */
  modelsTried: string[];
  /** True when the studio sent its quality feedback back to the model for a second round. */
  repaired: boolean;
}

export interface RequestPaintingOptions {
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  /** Ordered model chain. Defaults to the studio chain: strong model first, nano as fallback. */
  models?: string[];
}

const MAX_REPLY_TOKENS = 5200;
const CALL_TIMEOUT_MS = 45_000;

/** Shown before a sitting starts: primary call, one repair round, then one fallback call. */
export const PAINT_COST_NOTE = 'One sitting can take up to three model calls.';

function usageAdd(a: ChatUsage, b: ChatUsage): ChatUsage {
  return { promptTokens: a.promptTokens + b.promptTokens, completionTokens: a.completionTokens + b.completionTokens };
}

function emptyUsage(): ChatUsage {
  return { promptTokens: 0, completionTokens: 0 };
}

/**
 * Ask the model for a drawing script (the arguments of the `draw_painting` tool), validate it
 * against the tool schema, audit it, and return the checked script.
 *
 * Flow (kept short so a sitting stays fast):
 *  - Primary model, attempt 1. If the JSON or the studio audit fails, send the concrete issues
 *    back to the same model for one repair round.
 *  - If that still fails, or the model is unavailable (402/403/404/429/5xx), try the fallback
 *    model once. Auth errors (401) and aborts stop at once.
 */
export async function requestPainting(
  token: string | null | undefined,
  painterId: PainterId,
  prompt: string,
  seed: number,
  { signal, fetchImpl, models }: RequestPaintingOptions = {},
): Promise<PaintResult> {
  const chain = models && models.length > 0 ? models : [TEXT_MODEL_PRIMARY, TEXT_MODEL_FALLBACK];
  const baseMessages = buildScriptMessages(painterId, prompt, seed);
  const modelsTried: string[] = [];
  let usage = emptyUsage();
  let lastError: PollinationsError | null = null;

  for (let m = 0; m < chain.length; m += 1) {
    const model = chain[m];
    modelsTried.push(model);
    const maxAttempts = m === 0 ? 2 : 1;
    let messages: ChatMessage[] = baseMessages;
    let repaired = false;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      let replyText: string;
      try {
        const result = await chat({
          token,
          model,
          messages,
          maxTokens: MAX_REPLY_TOKENS,
          json: true,
          reasoningEffort: 'minimal',
          timeoutMs: CALL_TIMEOUT_MS,
          signal,
          fetchImpl,
        });
        replyText = result.text;
        usage = usageAdd(usage, result.usage);
      } catch (error) {
        if (error instanceof PollinationsError) {
          lastError = error;
          if (error.code === 'unauthorized' || error.code === 'needs_key' || error.code === 'aborted') throw error;
          // Timeout, rate limit, server or model-permission error: try the next model.
          break;
        }
        throw error;
      }

      const parsed = parseJsonLoose<unknown>(replyText);
      const checked: ScriptCheck =
        parsed === null
          ? { ok: false, script: null, error: 'The reply was not valid JSON.', dropped: 0, clamped: 0, truncated: 0, fallback: 0 }
          : checkPaintToolArgs(parsed, painterId);

      if (checked.ok && checked.script) {
        const audit = auditScript(checked.script, painterId, {
          dropped: checked.dropped,
          clamped: checked.clamped,
          truncated: checked.truncated,
        });
        if (audit.ok) {
          return {
            script: checked.script,
            usage,
            model,
            check: { dropped: checked.dropped, clamped: checked.clamped, truncated: checked.truncated, fallback: checked.fallback ?? 0 },
            modelsTried,
            repaired,
          };
        }
        lastError = new PollinationsError('bad_output', `The studio check rejected the script: ${audit.issues[0]}`);
        if (attempt + 1 < maxAttempts) {
          messages = buildFeedbackMessages(painterId, prompt, seed, replyText, audit.issues);
          repaired = true;
          continue;
        }
      } else {
        const reason = checked.error ?? 'The model answer was not in the expected shape.';
        lastError = new PollinationsError('bad_output', reason);
        if (attempt + 1 < maxAttempts) {
          messages = buildFeedbackMessages(painterId, prompt, seed, replyText, [reason]);
          repaired = true;
          continue;
        }
      }
    }
  }

  throw (
    lastError ??
    new PollinationsError('bad_output', 'The painter could not finish a usable drawing script. Try again with a simpler subject.')
  );
}

/** Calm, human error copy for the studio. */
export function paintErrorMessage(error: unknown): string {
  if (error instanceof PollinationsError) {
    switch (error.code) {
      case 'needs_key':
      case 'unauthorized':
        return 'Sign in with Pollinations to let a resident painter take the easel.';
      case 'insufficient':
        return 'This painting was not allowed by your Pollinations key. Check your balance or model permissions in the dashboard.';
      case 'rate_limited':
        return 'The studio is busy right now. Wait a few seconds and press Paint again.';
      case 'timeout':
        return 'The painter took too long. Press Paint to try a new sitting.';
      case 'network':
        return 'Could not reach Pollinations. Check your connection and try again.';
      case 'bad_output':
        return error.message;
      default:
        return 'The studio hit a snag while painting. Try again in a moment.';
    }
  }
  return 'The studio hit a snag while painting. Try again in a moment.';
}
