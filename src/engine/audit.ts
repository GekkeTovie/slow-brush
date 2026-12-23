import {
  getPainter,
  strokeCounts,
  type DrawingScript,
  type PainterId,
  type Stroke,
} from './script';

/** Soft stroke budgets the studio audit enforces before a script may go on the easel. */
export const PAINTER_STROKE_LIMIT: Record<PainterId, number> = { vera: 64, pip: 64, moss: 96, hana: 56, aldric: 80, cinder: 72, otto: 64 };
export const MIN_STUDIO_STROKES = 12;

export interface AuditMeta {
  dropped?: number;
  clamped?: number;
  truncated?: number;
}

export interface ScriptAudit {
  ok: boolean;
  issues: string[];
}

interface Box {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function outerBox(strokes: Stroke[], skip: (s: Stroke) => boolean): Box | null {
  let box: Box | null = null;
  const add = (x: number, y: number) => {
    if (!box) box = { minX: x, minY: y, maxX: x, maxY: y };
    else {
      box.minX = Math.min(box.minX, x);
      box.minY = Math.min(box.minY, y);
      box.maxX = Math.max(box.maxX, x);
      box.maxY = Math.max(box.maxY, y);
    }
  };
  for (const s of strokes) {
    if (skip(s)) continue;
    switch (s.kind) {
      case 'line':
        add(s.x1, s.y1);
        add(s.x2, s.y2);
        break;
      case 'curve':
      case 'polygon':
        for (const p of s.points) add(p[0], p[1]);
        break;
      case 'ellipse':
        add(s.cx - s.rx, s.cy - s.ry);
        add(s.cx + s.rx, s.cy + s.ry);
        break;
      case 'hatch':
      case 'wash':
        add(s.x, s.y);
        add(s.x + s.w, s.y + s.h);
        break;
      case 'dot':
        add(s.x - s.r, s.y - s.r);
        add(s.x + s.r, s.y + s.r);
        break;
      case 'seal':
        add(s.x, s.y);
        break;
    }
  }
  return box;
}

function shapeArea(s: Stroke): number {
  if (s.kind === 'ellipse' && s.fill) return Math.PI * s.rx * s.ry;
  if (s.kind === 'polygon' && s.fill) {
    let sum = 0;
    for (let i = 0; i < s.points.length; i += 1) {
      const a = s.points[i];
      const b = s.points[(i + 1) % s.points.length];
      sum += a[0] * b[1] - b[0] * a[1];
    }
    return Math.abs(sum) / 2;
  }
  return 0;
}

/**
 * Check a validated script against the studio's composition rules. Returns plain, actionable
 * issues (empty when the script is good). A script with issues is sent back to the model once
 * with this feedback before the studio gives up or falls back to the next model.
 */
export function auditScript(script: DrawingScript, painterId: PainterId, meta: AuditMeta = {}): ScriptAudit {
  const issues: string[] = [];
  const strokes = script.strokes;
  const painter = getPainter(painterId);
  const limit = PAINTER_STROKE_LIMIT[painterId] ?? PAINTER_STROKE_LIMIT.vera;
  const counts = strokeCounts(script);

  if (meta.dropped && meta.dropped > 0) {
    issues.push(`${meta.dropped} stroke(s) were dropped because the kind or colour is not allowed for ${painter.name}. Use only the allowed kinds and colours.`);
  }
  if (meta.clamped && meta.clamped >= 2) {
    issues.push(`${meta.clamped} values were outside the sheet or the allowed ranges and had to be pulled back. Keep every coordinate inside 3..97 and every width inside the allowed range.`);
  }
  if (meta.truncated && meta.truncated > 0) {
    issues.push(`${meta.truncated} strokes were cut off by the hard cap. Send fewer strokes.`);
  }

  if (strokes.length < MIN_STUDIO_STROKES) {
    issues.push(`The script has only ${strokes.length} strokes. Build the picture properly with at least ${MIN_STUDIO_STROKES} strokes (aim for ${Math.min(limit, 40)}..${limit}).`);
  }
  if (strokes.length > limit) {
    issues.push(`You used ${strokes.length} strokes; the limit is ${limit}. Cut the weakest marks and send ${limit} strokes or fewer.`);
  }

  if (counts.wash < 3) {
    issues.push(`Only ${counts.wash} wash stroke(s). Start with at least 3 washes: sky, ground plane, and one soft shadow or glow.`);
  }
  if (strokes.length > 0 && strokes[0].kind !== 'wash') {
    issues.push('The first strokes must be washes (sky, ground, glow). Wash the paper before you draw any outline.');
  }

  const sky = strokes.some((s) => s.kind === 'wash' && s.y <= 25 && s.w >= 55 && s.h >= 12);
  if (!sky) {
    issues.push('No broad sky wash found. Add a wash across the top of the sheet (for example x:0, y:0, w:100, h:30..45) before the subject.');
  }
  const groundWash = strokes.some((s) => s.kind === 'wash' && s.y >= 45 && s.w * s.h >= 600);
  const groundHatch = strokes.some((s) => s.kind === 'hatch' && s.y >= 55 && s.h >= 6);
  if (!groundWash && !groundHatch) {
    issues.push('No ground plane found. Add a wide ground wash below the horizon (y around 55..70, w 80..100, h 15..30) or a broad ground hatch.');
  }

  if (counts.seal === 0) {
    issues.push(`Missing seal. End the script with one seal stroke near a bottom corner, label "${painter.name.slice(0, 1)}${painter.id === 'vera' ? 'V' : painter.id === 'pip' ? 'P' : ''}".`);
  } else if (counts.seal > 1) {
    issues.push(`Found ${counts.seal} seals. Use exactly one seal, as the very last stroke.`);
  } else if (strokes[strokes.length - 1].kind !== 'seal') {
    issues.push('The seal must be the last stroke. Move it to the end of the list.');
  }

  // Large solid ink fills are the classic "black blob" failure. Coloured fills are fine.
  let inkFillTotal = 0;
  let bigInkFill = 0;
  for (const s of strokes) {
    if (s.color !== 'ink') continue;
    const area = shapeArea(s);
    inkFillTotal += area;
    bigInkFill = Math.max(bigInkFill, area);
  }
  if (bigInkFill > 380) {
    issues.push(`One solid ink-filled shape covers ${(bigInkFill / 100).toFixed(1)}% of the sheet. Do not fill buildings or big shapes with solid ink: draw a contour, add a wash, and use small accents (keep solid ink fills under 3.5%).`);
  } else if (inkFillTotal > 1000) {
    issues.push(`Solid ink fills cover ${(inkFillTotal / 100).toFixed(1)}% of the sheet. Replace them with contours, washes and small accents.`);
  }

  // Heavy uniform strokes make the picture look like a scribble.
  const outlines = strokes.filter(
    (s): s is Extract<Stroke, { kind: 'line' | 'curve' | 'polygon' | 'ellipse' }> =>
      s.kind === 'line' || s.kind === 'curve' || ((s.kind === 'polygon' || s.kind === 'ellipse') && !s.fill),
  );
  const heavy = outlines.filter((s) => s.width >= 3.2).length;
  if (heavy >= 4 && heavy >= outlines.length * 0.2) {
    issues.push(`${heavy} of ${outlines.length} outline strokes are very thick (width 3.2 or more). Keep contours at width 0.6..2.0 and use thick strokes only for one or two trunks or accents.`);
  }

  // Every painter needs an accent colour, not a single-colour picture.
  const distinct = new Set(strokes.map((s) => s.color));
  if (distinct.size < 2) {
    issues.push("The whole script uses one colour. Keep the main drawing in ink but add the painter's accent colour for the focal point and repeats.");
  }
  const neutral = new Set(['ink', 'navy']);
  const accentCount = strokes.filter((s) => !neutral.has(s.color)).length;
  if (accentCount < 3) {
    issues.push(`Only ${accentCount} stroke(s) use an accent colour. Add at least 3 accent strokes (window light, moon glow, flowers, stars) including the seal.`);
  }

  // The subject must fill a readable part of the sheet, not hide in a corner.
  const subject = outerBox(strokes, (s) => s.kind === 'wash' || s.kind === 'seal');
  if (!subject) {
    issues.push('No subject strokes found outside the washes. Draw the main subject after the washes.');
  } else {
    const width = subject.maxX - subject.minX;
    const height = subject.maxY - subject.minY;
    if (width < 25 || height < 20) {
      issues.push(`The main subject is tiny (${Math.round(width)} x ${Math.round(height)} units). Make the subject read clearly: about one third of the sheet (25..55 units across or tall).`);
    }
    const cx = (subject.minX + subject.maxX) / 2;
    const cy = (subject.minY + subject.maxY) / 2;
    if (cx < 15 || cx > 85 || cy < 15 || cy > 85) {
      issues.push('The subject is pinned to the edge. Place the main subject near the centre third of the sheet with breathing room around it.');
    }
  }

  return { ok: issues.length === 0, issues: issues.slice(0, 6) };
}
