import type { Database, TrailUpload } from '@qabza/shared';

import type { AppBuild } from '@/features/app-update/updateCheck';
import type { QabzaClient } from '@/lib/supabase';

// Plain functions that take the client, so the integration test runs them against the local stack.

export interface UploadedActivity {
  id: string;
  status: Database['public']['Enums']['activity_status'];
  distanceM: number;
}

/**
 * Uploads a finished trail (with its motion hints, step total, name, note and import source when set). Idempotent per clientId:
 * a retry returns the activity the server already stored. `build` is this phone's app build: the server refuses
 * builds under its minimum with QB426 (step 56), which the queue retries after the update instead of dropping.
 */
export async function uploadTrail(
  client: QabzaClient,
  upload: TrailUpload,
  build?: AppBuild | null,
): Promise<UploadedActivity> {
  const { data, error } = await client
    .rpc('upload_activity', {
      client_id: upload.clientId,
      activity_type: upload.type,
      started_at_ms: upload.startedAtMs,
      ended_at_ms: upload.endedAtMs,
      points: upload.points,
      ...(upload.motion && { motion: upload.motion }),
      ...(upload.steps !== undefined && { steps: upload.steps }),
      ...(upload.name !== undefined && { name: upload.name }),
      ...(upload.note !== undefined && { note: upload.note }),
      ...(upload.source && { source: upload.source.kind, source_app: upload.source.app }),
      ...(build && { app_platform: build.platform, app_version: build.version }),
    })
    .single();
  if (error) throw error;
  return { id: data.id, status: data.status, distanceM: data.distance_m };
}
