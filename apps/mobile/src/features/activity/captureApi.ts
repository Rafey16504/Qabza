import { REALTIME_SUBSCRIBE_STATES } from '@supabase/supabase-js';
import { z } from 'zod';

import type { QabzaClient } from '@/lib/supabase';

import { activityFlagsSchema, type ActivityFlag } from './activityFlags';

// What the server's capture worker gave one uploaded activity (public.capture_results). Plain functions that take
// the client, so the integration test runs them against the local stack.

export interface CaptureResult {
  status: 'done' | 'failed';
  /** Everything the activity covered (corridor + loops), m². */
  coveredM2: number;
  /** The part that was unclaimed and is now the player's. */
  newM2: number;
  /** The part won from other players: this activity is the most recent claim. */
  takenM2: number;
  /** Other players' area claimed more recently than this activity ended (a late upload); still theirs. */
  tooLateM2: number;
  loopAreaM2: number;
  /** Anti-cheat reasons some fixes earned nothing (shown to the player). */
  flags: ActivityFlag[];
}

// Realtime payloads arrive untyped, so rows are parsed at the boundary.
const captureRowSchema = z.object({
  status: z.string(),
  covered_m2: z.number(),
  new_m2: z.number(),
  taken_m2: z.number(),
  too_late_m2: z.number(),
  loop_area_m2: z.number(),
  flags: activityFlagsSchema,
});

/** The parsed result, or null while the row is missing or not final. */
export function parseCaptureRow(row: unknown): CaptureResult | null {
  const parsed = captureRowSchema.safeParse(row);
  if (!parsed.success) return null;
  const { status } = parsed.data;
  if (status !== 'done' && status !== 'failed') return null;
  return {
    status,
    coveredM2: parsed.data.covered_m2,
    newM2: parsed.data.new_m2,
    takenM2: parsed.data.taken_m2,
    tooLateM2: parsed.data.too_late_m2,
    loopAreaM2: parsed.data.loop_area_m2,
    flags: parsed.data.flags,
  };
}

const columns = 'status, covered_m2, new_m2, taken_m2, too_late_m2, loop_area_m2, flags';

/** The capture result for a server activity id, or null if the worker hasn't finished it yet. */
export async function fetchCaptureResult(
  client: QabzaClient,
  activityId: string,
): Promise<CaptureResult | null> {
  const { data, error } = await client
    .from('capture_results')
    .select(columns)
    .eq('activity_id', activityId)
    .maybeSingle();
  if (error) throw error;
  return parseCaptureRow(data);
}

/**
 * Calls onResult once the activity's capture is final: from Realtime, or from a fetch made once the channel is
 * subscribed (so a result that landed before subscribing isn't missed). Returns the unsubscribe function.
 */
export function watchCaptureResult(
  client: QabzaClient,
  activityId: string,
  onResult: (result: CaptureResult) => void,
  onError: (error: unknown) => void,
): () => void {
  let done = false;
  const deliver = (result: CaptureResult | null): void => {
    if (done || result === null) return;
    done = true;
    onResult(result);
  };
  const channel = client
    .channel(`capture-result:${activityId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'capture_results',
        filter: `activity_id=eq.${activityId}`,
      },
      (payload) => {
        deliver(parseCaptureRow(payload.new));
      },
    )
    .subscribe((status, error) => {
      if (status === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) {
        fetchCaptureResult(client, activityId).then(deliver, onError);
      } else if (
        status === REALTIME_SUBSCRIBE_STATES.CHANNEL_ERROR ||
        status === REALTIME_SUBSCRIBE_STATES.TIMED_OUT
      ) {
        onError(error ?? new Error(status));
      }
    });
  return () => {
    done = true;
    void client.removeChannel(channel);
  };
}
