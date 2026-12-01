import type { UploadPoint } from '@qabza/shared';
import { describe, expect, it } from 'vitest';

import { applyMotionHints, motionSpans, type MotionSample } from './motionHints';

const t0 = 1_764_500_000_000;
const s = (sec: number, kind: MotionSample['kind'], confidence = 90): MotionSample => ({
  tMs: t0 + sec * 1000,
  kind,
  confidence,
});
const at = (sec: number) => t0 + sec * 1000;

describe('motionSpans', () => {
  it('lasts until the next reading and merges touching spans of a kind', () => {
    expect(motionSpans([s(0, 'foot'), s(10, 'foot'), s(20, 'vehicle')], at(0), at(40))).toEqual([
      { fromMs: at(0), toMs: at(20), kind: 'foot' },
      { fromMs: at(20), toMs: at(40), kind: 'vehicle' },
    ]);
  });

  it('ignores unsure, still and unknown readings, and caps a lone reading at the TTL', () => {
    expect(
      motionSpans(
        [s(0, 'vehicle', 50), s(5, 'still'), s(10, 'cycling'), s(500, 'unknown')],
        at(0),
        at(600),
      ),
    ).toEqual([{ fromMs: at(10), toMs: at(70), kind: 'cycling' }]);
  });

  it('drops readings outside the activity and never runs past its end', () => {
    expect(motionSpans([s(-30, 'vehicle'), s(5, 'foot')], at(0), at(20))).toEqual([
      { fromMs: at(5), toMs: at(20), kind: 'foot' },
    ]);
  });
});

const points = (fromSec: number, toSec: number, segment: number): UploadPoint[] =>
  Array.from({ length: toSec - fromSec + 1 }, (_, i) => ({
    tsMs: at(fromSec + i),
    lat: 31.5,
    lng: 74.3 + (fromSec + i) * 0.0001,
    accuracyM: 5,
    speedMps: 1,
    mocked: false,
    segment,
  }));

describe('applyMotionHints', () => {
  it('splits a sustained vehicle stretch into its own segment and renumbers from 0', () => {
    const trail = [...points(0, 199, 3), ...points(300, 320, 4)];
    const spans = [
      { fromMs: at(0), toMs: at(49), kind: 'foot' as const },
      { fromMs: at(50), toMs: at(149), kind: 'vehicle' as const },
      { fromMs: at(150), toMs: at(320), kind: 'cycling' as const },
    ];
    const { points: out, motion } = applyMotionHints(trail, spans);
    expect(motion).toEqual([
      { segment: 0, kind: 'foot' },
      { segment: 1, kind: 'vehicle' },
      { segment: 2, kind: 'cycling' },
      { segment: 3, kind: 'cycling' },
    ]);
    expect(out.filter((p) => p.segment === 1)).toHaveLength(100);
    expect(out).toHaveLength(trail.length);
    expect(out.map((p) => p.tsMs)).toEqual(trail.map((p) => p.tsMs));
  });

  it('leaves a short vehicle blip inside the walk (no split, the walk keeps its hint)', () => {
    const { motion, points: out } = applyMotionHints(points(0, 120, 0), [
      { fromMs: at(0), toMs: at(60), kind: 'foot' },
      { fromMs: at(60), toMs: at(90), kind: 'vehicle' },
      { fromMs: at(90), toMs: at(120), kind: 'foot' },
    ]);
    expect(motion).toEqual([{ segment: 0, kind: 'foot' }]);
    expect(new Set(out.map((p) => p.segment))).toEqual(new Set([0]));
  });

  it('sends no hints without readings', () => {
    const trail = [...points(0, 10, 0), ...points(20, 30, 1)];
    const { motion, points: out } = applyMotionHints(trail, []);
    expect(motion).toEqual([]);
    expect(out.map((p) => p.segment)).toEqual(trail.map((p) => p.segment));
  });
});
