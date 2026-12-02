import type { Database, TrailUpload } from '@qabza/shared';

import type { QabzaClient } from '@/lib/supabase';

// Plain functions that take the client, so the integration test runs them against the local stack.

export interface UploadedActivity {
  id: string;
  status: Database['public']['Enums']['activity_status'];
  distanceM: number;
}

/** Uploads a finished trail (with its motion hints, name, note and import source when set). Idempotent per clientId: a retry returns the activity the server already stored. */
export async function uploadTrail(
  client: QabzaClient,
  upload: TrailUpload,
): Promise<UploadedActivity> {
  const { data, error } = await client
    .rpc('upload_activity', {
      client_id: upload.clientId,
      activity_type: upload.type,
      started_at_ms: upload.startedAtMs,
      ended_at_ms: upload.endedAtMs,
      points: upload.points,
      ...(upload.motion && { motion: upload.motion }),
      ...(upload.name !== undefined && { name: upload.name }),
      ...(upload.note !== undefined && { note: upload.note }),
      ...(upload.source && { source: upload.source.kind, source_app: upload.source.app }),
    })
    .single();
  if (error) throw error;
  return { id: data.id, status: data.status, distanceM: data.distance_m };
}
