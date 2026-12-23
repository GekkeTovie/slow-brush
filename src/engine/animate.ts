import { drawPainting } from './render';
import type { DrawingScript, Sequence } from './script';

/**
 * Animation export for Slow Brush.
 *
 * Primary format: WebM (VP9, VP8 as fallback) recorded in the browser with MediaRecorder from an
 * off-screen 720x720 canvas. It needs no server, no library and keeps the paper grain small.
 * Alternative: MP4 (H.264) with the same recorder, for browsers that record MP4 but not WebM
 * (Safari). GIF and APNG would need a hand-written encoder, and a 256-colour GIF turns the soft
 * washes and grain into banding and bloats far past a few MB.
 *
 * The export is always the whole sitting, from empty paper to the seal, at a fixed speed and frame
 * rate. It ignores the studio speed and pause controls.
 */

export const EXPORT_SIZE = 720;
export const EXPORT_FPS = 24;
/** Timeline milliseconds painted per real millisecond of animation (2x the 1x studio speed). */
export const EXPORT_SPEED = 2;
/** Longest moving part of the export. Very long scripts are sped up to fit. */
export const EXPORT_MAX_MS = 15000;
/** Shortest moving part, so a tiny script still reads as a painting. */
export const EXPORT_MIN_MS = 1200;
/** How long the finished painting rests on screen at the end. */
export const EXPORT_HOLD_MS = 700;
export const EXPORT_BITRATE = 1_600_000;

export const EXPORT_MIME_CANDIDATES = [
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm',
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4',
];

export interface FramePlan {
  fps: number;
  /** Real time the painting part of the animation takes, in ms. */
  realDurationMs: number;
  /** Real time of the hold on the finished painting, in ms. */
  holdMs: number;
  /** How many frames the hold adds at the end. */
  holdFrames: number;
  /** For every output frame: the timeline position (ms) to draw. The last frames repeat totalMs. */
  frames: number[];
  /** Total real time the recording takes, in ms. */
  durationMs: number;
}

export interface FramePlanOptions {
  fps?: number;
  speed?: number;
  maxMs?: number;
  minMs?: number;
  holdMs?: number;
}

/** Plan the frames of an export: one entry per output frame, in timeline milliseconds. */
export function buildFramePlan(totalMs: number, opts: FramePlanOptions = {}): FramePlan {
  const fps = Math.max(1, opts.fps ?? EXPORT_FPS);
  const speed = Math.max(0.25, opts.speed ?? EXPORT_SPEED);
  const maxMs = Math.max(1, opts.maxMs ?? EXPORT_MAX_MS);
  const minMs = opts.minMs ?? EXPORT_MIN_MS;
  const holdMs = Math.max(0, opts.holdMs ?? EXPORT_HOLD_MS);
  const span = Math.max(0, Math.round(totalMs));
  const wanted = span / speed;
  const realDurationMs = Math.min(maxMs, Math.max(wanted, Math.min(minMs, Math.max(span, minMs))));
  const interval = 1000 / fps;
  const rampFrames = Math.max(1, Math.ceil(realDurationMs / interval - 1e-9));
  const frames: number[] = [];
  for (let i = 0; i <= rampFrames; i += 1) {
    const real = Math.min(realDurationMs, i * interval);
    frames.push(span === 0 ? 0 : Math.round((real / realDurationMs) * span));
  }
  const holdFrames = Math.max(1, Math.round(holdMs / interval));
  for (let i = 0; i < holdFrames; i += 1) frames.push(span);
  const durationMs = Math.round(frames.length * interval);
  return { fps, realDurationMs: Math.round(realDurationMs), holdMs, holdFrames, frames, durationMs };
}

/** Pick the first MIME type the browser can record, or null when it can record none of them. */
export function pickMime(supported: (type: string) => boolean, candidates: string[] = EXPORT_MIME_CANDIDATES): string | null {
  for (const type of candidates) {
    if (supported(type)) return type;
  }
  return null;
}

export function extensionFor(mime: string): 'webm' | 'mp4' {
  return mime.toLowerCase().includes('mp4') ? 'mp4' : 'webm';
}

export function animationFileName(slug: string, extension: string): string {
  return `slow-brush-${slug || 'painting'}.${extension}`;
}

export interface AnimationResult {
  blob: Blob;
  mime: string;
  extension: 'webm' | 'mp4';
  frames: number;
  /** Real length of the animation, in ms. */
  durationMs: number;
  size: number;
}

export interface AnimationOptions {
  onProgress?: (fraction: number) => void;
  fps?: number;
  size?: number;
  bitrate?: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Record the whole sitting from empty paper to the seal and return the blob.
 * Throws a readable Error when the browser has no MediaRecorder or canvas capture.
 */
export async function recordAnimation(
  script: DrawingScript,
  sequence: Sequence,
  options: AnimationOptions = {},
): Promise<AnimationResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('This browser cannot record an animation. Save a PNG instead.');
  }
  const mime = pickMime((type) => {
    try {
      return MediaRecorder.isTypeSupported(type);
    } catch {
      return false;
    }
  });
  if (!mime) {
    throw new Error('This browser cannot record an animation. Save a PNG instead.');
  }
  const size = options.size ?? EXPORT_SIZE;
  const plan = buildFramePlan(sequence.totalMs, { fps: options.fps });
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not open a canvas for the animation.');
  if (typeof canvas.captureStream !== 'function') {
    throw new Error('This browser cannot capture the canvas for an animation. Save a PNG instead.');
  }
  const stream = canvas.captureStream(0);
  const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
  if (!track || typeof track.requestFrame !== 'function') {
    track?.stop();
    throw new Error('This browser cannot capture the canvas for an animation. Save a PNG instead.');
  }

  const chunks: Blob[] = [];
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: options.bitrate ?? EXPORT_BITRATE });
  } catch {
    track.stop();
    throw new Error('This browser refused to record an animation. Save a PNG instead.');
  }
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };
  const stopped = new Promise<void>((resolve, reject) => {
    recorder.onstop = () => resolve();
    recorder.onerror = () => reject(new Error('The browser stopped the recording early. Try again.'));
  });

  const interval = 1000 / plan.fps;
  const totalFrames = plan.frames.length;
  try {
    recorder.start();
    const started = performance.now();
    for (let i = 0; i < totalFrames; i += 1) {
      const wait = i * interval - (performance.now() - started);
      if (wait > 1) await sleep(wait);
      drawPainting(ctx, size, script, sequence, plan.frames[i], true);
      track.requestFrame();
      options.onProgress?.(Math.min(0.97, (i + 1) / totalFrames));
    }
    // Let the last frame reach the encoder before the recorder closes.
    await sleep(Math.max(120, interval));
  } finally {
    if (recorder.state !== 'inactive') recorder.stop();
  }
  await stopped;
  track.stop();
  const blob = new Blob(chunks, { type: mime });
  if (blob.size === 0) throw new Error('The recording came back empty. Try again.');
  options.onProgress?.(1);
  return {
    blob,
    mime,
    extension: extensionFor(mime),
    frames: totalFrames,
    durationMs: plan.durationMs,
    size: blob.size,
  };
}
