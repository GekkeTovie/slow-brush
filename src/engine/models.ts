/**
 * Text model chain for live sittings, checked against GET https://gen.pollinations.ai/models
 * on 2026-12-23. Both models are Quest-credit models (paid_only: false).
 *
 * - Primary: stronger model for composition and instruction-following, supports response_format
 *   and reasoning_effort, 99.93 % success over 1,497 requests on the live list.
 * - Fallback: the previous cheap model, used once when the primary is unavailable or still fails
 *   the studio audit.
 */
export const TEXT_MODEL_PRIMARY = 'openai/gpt-6.2-sol';
export const TEXT_MODEL_FALLBACK = 'openai/gpt-5.4-nano';
export const TEXT_MODELS = [TEXT_MODEL_PRIMARY, TEXT_MODEL_FALLBACK] as const;
