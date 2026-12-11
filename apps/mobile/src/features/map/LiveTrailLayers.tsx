import { CircleLayer, LineLayer, ShapeSource } from '@rnmapbox/maps';
import { useEffect, useMemo, useState, type ComponentProps, type ReactNode } from 'react';

import { mapConfig } from './mapConfig';
import { asLines, pointsCollection, trailCollection } from './mapShapes';
import { glidePoint, nextGlide, trailUpTo, type TrailGlide } from './trailGlide';
import type { LatLng } from './types';

// Part of QabzaMap (the map SDK stays in these two files): the trail, then `children`, then the recording's dot on
// top. While recording, the dot glides along the newly read fixes and the trail's last stretch (its own small source,
// so the whole trail isn't re-sent 30 times a second) grows with it.

interface LiveTrailLayersProps {
  trail?: LatLng[] | LatLng[][];
  /** The recorded position (the trail's last fix) while recording, else null: no dot. */
  position: LatLng | null;
  /** How long a glide takes; 0 (reduced motion) puts the dot straight on the newest fix. */
  glideMs: number;
  styles: {
    trailCasing: ComponentProps<typeof LineLayer>['style'];
    trailLine: ComponentProps<typeof LineLayer>['style'];
    positionHalo: ComponentProps<typeof CircleLayer>['style'];
    positionDot: ComponentProps<typeof CircleLayer>['style'];
  };
  /** Layers between the trail and the dot. */
  children?: ReactNode;
}

/** Re-sent only when the dot passes a fix, never every frame: the whole trail can be thousands of points. */
function useTrailShape(lines: LatLng[][], reached: number) {
  return useMemo(
    () => trailCollection(reached >= 0 ? trailUpTo(lines, reached) : lines),
    [lines, reached],
  );
}

interface GlideState {
  lines: LatLng[][];
  glide: TrailGlide | null;
  /** How far into `glide` the dot is (the frame loop counts it). */
  elapsedMs: number;
}

export function LiveTrailLayers({
  trail,
  position,
  glideMs,
  styles,
  children,
}: LiveTrailLayersProps) {
  const lines = useMemo(() => asLines(trail), [trail]);
  const gliding = position !== null && glideMs > 0;
  const [state, setState] = useState<GlideState>({ lines, glide: null, elapsedMs: 0 });
  // Worked out while rendering, so a newly read fix is never drawn before the dot gets there.
  const stale = state.lines !== lines || (!gliding && state.glide !== null);
  const glide = stale
    ? gliding
      ? nextGlide(state.glide, state.elapsedMs, lines, glideMs, mapConfig.glideMaxFixes)
      : null
    : state.glide;
  const elapsedMs = stale && glide !== state.glide ? 0 : state.elapsedMs;
  if (stale) setState({ lines, glide, elapsedMs });

  useEffect(() => {
    if (glide === null || glide.durationMs === 0) return;
    const startMs = Date.now();
    let frame = 0;
    let drawnMs = 0;
    const step = () => {
      const nowMs = Date.now();
      const done = nowMs - startMs >= glide.durationMs;
      if (done || nowMs - drawnMs >= mapConfig.glideFrameMs) {
        drawnMs = nowMs;
        setState((prev) => (prev.glide === glide ? { ...prev, elapsedMs: nowMs - startMs } : prev));
      }
      if (!done) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [glide]);

  const point = glide ? glidePoint(glide, elapsedMs) : null;
  const moving = point !== null && !point.done;
  const reached = moving ? point.reached : -1;
  const from = moving ? lines.at(-1)?.[reached] : undefined;
  const trailShape = useTrailShape(lines, reached);
  const tailShape = trailCollection(from && point ? [from, point.at] : []);
  const dot = gliding ? (point?.at ?? position) : position;
  const positionShape = pointsCollection(dot ? [dot] : []);

  return (
    <>
      <ShapeSource id="qabza-trail" shape={trailShape}>
        <LineLayer id="qabza-trail-casing" style={styles.trailCasing} />
        <LineLayer id="qabza-trail-line" style={styles.trailLine} />
      </ShapeSource>
      {/* The stretch the dot is drawing: its casing under the trail's line, so the joint shows no seam. */}
      <ShapeSource id="qabza-trail-tail" shape={tailShape}>
        <LineLayer
          id="qabza-trail-tail-casing"
          belowLayerID="qabza-trail-line"
          style={styles.trailCasing}
        />
        <LineLayer id="qabza-trail-tail-line" style={styles.trailLine} />
      </ShapeSource>
      {children}
      <ShapeSource id="qabza-position" shape={positionShape}>
        <CircleLayer id="qabza-position-halo" style={styles.positionHalo} />
        <CircleLayer id="qabza-position-dot" style={styles.positionDot} />
      </ShapeSource>
    </>
  );
}
