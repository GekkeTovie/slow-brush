/**
 * The studio's tool definition for the model: one function, `draw_painting`, whose
 * arguments are the drawing script. The generation flow validates every reply against
 * this shape (see `checkPaintToolArgs`), and the same definition is published in
 * `community/paint-tool-schema.json` so other canvases can use it.
 */
import { BRUSH_IDS, BRUSH_PARAM_RANGES, BRUSH_PARAM_KEYS, type BrushId } from './brushes';
import { MAX_STROKES, STROKE_KINDS, validateScript, type PainterId, type ScriptCheck } from './script';

/** Stroke kinds the renderer knows. */
export const TOOL_STROKE_KINDS = [...STROKE_KINDS] as string[];

/** Brush ids the renderer knows. */
export const TOOL_BRUSHES = [...BRUSH_IDS] as BrushId[];

const brushProperties: Record<string, unknown> = {
  brush: {
    type: 'string',
    enum: TOOL_BRUSHES,
    description: 'Brush from the style pack. line, curve and hatch strokes are painted with it; unknown names fall back to the style brush.',
  },
};
for (const key of BRUSH_PARAM_KEYS) {
  brushProperties[key] = {
    type: key === 'bristles' ? 'integer' : 'number',
    minimum: BRUSH_PARAM_RANGES[key][0],
    maximum: BRUSH_PARAM_RANGES[key][1],
    description: `Brush parameter ${key}.`,
  };
}

export const PAINT_TOOL = {
  type: 'function',
  function: {
    name: 'draw_painting',
    description:
      'Draw one picture on the studio easel as a checked drawing script. The model writes the strokes; the studio validates them and paints them one by one on a canvas.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['title', 'strokes'],
      properties: {
        title: { type: 'string', maxLength: 70 },
        strokes: {
          type: 'array',
          minItems: 3,
          maxItems: MAX_STROKES,
          items: {
            type: 'object',
            required: ['kind', 'color'],
            properties: {
              kind: { type: 'string', enum: TOOL_STROKE_KINDS },
              color: { type: 'string', description: "One of the painter's own palette colours." },
              fill: { type: 'boolean' },
              label: { type: 'string', maxLength: 3 },
              x: { type: 'number' },
              y: { type: 'number' },
              w: { type: 'number' },
              h: { type: 'number' },
              x1: { type: 'number' },
              y1: { type: 'number' },
              x2: { type: 'number' },
              y2: { type: 'number' },
              cx: { type: 'number' },
              cy: { type: 'number' },
              rx: { type: 'number' },
              ry: { type: 'number' },
              r: { type: 'number' },
              size: { type: 'number' },
              width: { type: 'number' },
              angle: { type: 'number' },
              gap: { type: 'number' },
              opacity: { type: 'number' },
              points: { type: 'array', items: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 } },
              ...brushProperties,
            },
          },
        },
      },
    },
  },
} as const;

/**
 * Validate a model reply against the `draw_painting` tool arguments.
 * Shape errors, bad brush names and out-of-range brush parameters never throw:
 * unusable strokes are dropped, numbers are clamped, and a bad brush name falls
 * back to the style's own brush so the sitting still finishes.
 */
export function checkPaintToolArgs(raw: unknown, painterId: PainterId): ScriptCheck {
  return validateScript(raw, painterId);
}
