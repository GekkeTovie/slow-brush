/**
 * Build-only page that paints the three studio specimens and the three few-shot painter
 * examples with the real renderer at their final frame. Used to check the renderer and to
 * make the before/after gallery screenshots; it is never part of the app bundle.
 */
import { SPECIMENS } from '../src/data/specimens';
import { PAINTER_EXAMPLES } from '../src/data/painterExamples';
import { buildSequence, validateScript, type DrawingScript, type PainterId } from '../src/engine/script';
import { drawPainting } from '../src/engine/render';

interface Item {
  id: string;
  title: string;
  painter: PainterId;
  note: string;
  script: DrawingScript;
  seed: number;
}

const items: Item[] = [];

for (const specimen of SPECIMENS) {
  items.push({ id: specimen.id, title: specimen.title, painter: specimen.painter, note: specimen.note, script: specimen.script, seed: specimen.seed });
}

for (const id of Object.keys(PAINTER_EXAMPLES) as PainterId[]) {
  const example = PAINTER_EXAMPLES[id];
  const checked = validateScript(example.raw, id);
  if (!checked.ok || !checked.script) throw new Error(`example ${id} failed validation: ${checked.error}`);
  items.push({
    id: `example-${id}`,
    title: `${example.title} (few-shot example)`,
    painter: id,
    note: `Prompt: “${example.prompt}” — ${checked.script.strokes.length} strokes.`,
    script: checked.script,
    seed: 4711,
  });
}

const grid = document.getElementById('grid');
if (!grid) throw new Error('grid missing');

for (const item of items) {
  const figure = document.createElement('figure');
  figure.dataset.id = item.id;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  canvas.dataset.testid = `gallery-${item.id}`;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no 2d context');
  const sequence = buildSequence(item.script, item.seed);
  drawPainting(ctx, 1024, item.script, sequence, sequence.totalMs, false);
  const caption = document.createElement('figcaption');
  caption.textContent = `${item.title} — ${item.note}`;
  figure.append(canvas, caption);
  grid.append(figure);
}

(window as unknown as { __galleryReady: boolean }).__galleryReady = true;
