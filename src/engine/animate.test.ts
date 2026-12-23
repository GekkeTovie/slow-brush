import { describe, expect, it } from 'vitest';
import {
  EXPORT_FPS,
  EXPORT_HOLD_MS,
  EXPORT_MAX_MS,
  animationFileName,
  buildFramePlan,
  extensionFor,
  pickMime,
} from './animate';
import { SPECIMENS } from '../data/specimens';
import { buildSequence } from './script';

describe('buildFramePlan', () => {
  it('runs a normal sitting at the fixed speed, then holds the finished painting', () => {
    // 8000 ms at 2x -> 4000 ms of painting, then 700 ms hold at 24 fps.
    const plan = buildFramePlan(8000);
    expect(plan.fps).toBe(EXPORT_FPS);
    expect(plan.realDurationMs).toBe(4000);
    expect(plan.holdMs).toBe(EXPORT_HOLD_MS);
    expect(plan.holdFrames).toBe(17);
    expect(plan.frames.length).toBe(97 + 17);
    expect(plan.frames[0]).toBe(0);
    expect(plan.frames[96]).toBe(8000);
    expect(plan.frames.slice(97)).toEqual(new Array(17).fill(8000));
    expect(plan.durationMs).toBe(4750);
  });

  it('is monotonic and stays inside the sitting', () => {
    const plan = buildFramePlan(12345);
    expect(plan.frames[0]).toBe(0);
    expect(plan.frames[plan.frames.length - 1]).toBe(12345);
    for (let i = 1; i < plan.frames.length; i += 1) {
      expect(plan.frames[i]).toBeGreaterThanOrEqual(plan.frames[i - 1]);
      expect(plan.frames[i]).toBeLessThanOrEqual(12345);
    }
  });

  it('speeds up very long scripts to fit the cap and still holds the end', () => {
    const plan = buildFramePlan(60000);
    expect(plan.realDurationMs).toBe(EXPORT_MAX_MS);
    expect(plan.frames[0]).toBe(0);
    expect(plan.frames[plan.frames.length - 1]).toBe(60000);
    expect(plan.frames.filter((t) => t === 60000).length).toBe(plan.holdFrames + 1);
    expect(plan.durationMs).toBeLessThanOrEqual(EXPORT_MAX_MS + EXPORT_HOLD_MS + 100);
  });

  it('gives a very short script a readable minimum length', () => {
    const plan = buildFramePlan(400);
    expect(plan.realDurationMs).toBe(1200);
    expect(plan.frames[plan.frames.length - 1]).toBe(400);
  });

  it('scales with the frame rate', () => {
    const fast = buildFramePlan(8000, { fps: 24 });
    const slow = buildFramePlan(8000, { fps: 12 });
    expect(slow.frames.length).toBeLessThan(fast.frames.length);
    expect(slow.frames[slow.frames.length - 1]).toBe(8000);
    expect(slow.durationMs).toBeGreaterThan(fast.realDurationMs);
  });

  it('handles an empty timeline without NaN', () => {
    const plan = buildFramePlan(0);
    expect(plan.frames.every((t) => t === 0)).toBe(true);
    expect(plan.frames.length).toBeGreaterThan(1);
  });

  it('plans every specimen at a pleasant length', () => {
    for (const specimen of SPECIMENS) {
      const sequence = buildSequence(specimen.script, specimen.seed);
      const plan = buildFramePlan(sequence.totalMs);
      expect(plan.realDurationMs).toBeGreaterThanOrEqual(1200);
      expect(plan.realDurationMs).toBeLessThanOrEqual(EXPORT_MAX_MS);
      expect(plan.frames[plan.frames.length - 1]).toBe(sequence.totalMs);
      expect(plan.frames.length).toBeLessThan(400);
    }
  });
});

describe('format choice', () => {
  it('prefers WebM VP9, then VP8, then MP4', () => {
    const all = () => true;
    expect(pickMime(all)).toBe('video/webm;codecs=vp9');
    expect(pickMime((t) => t === 'video/webm;codecs=vp8' || t === 'video/mp4')).toBe('video/webm;codecs=vp8');
    expect(pickMime((t) => t === 'video/mp4;codecs=avc1.42E01E' || t === 'video/mp4')).toBe('video/mp4;codecs=avc1.42E01E');
    expect(pickMime(() => false)).toBeNull();
  });

  it('maps MIME types to file extensions and names', () => {
    expect(extensionFor('video/webm;codecs=vp9')).toBe('webm');
    expect(extensionFor('video/mp4;codecs=avc1.42E01E')).toBe('mp4');
    expect(animationFileName('vera-lighthouse', 'webm')).toBe('slow-brush-vera-lighthouse.webm');
    expect(animationFileName('', 'mp4')).toBe('slow-brush-painting.mp4');
  });
});
