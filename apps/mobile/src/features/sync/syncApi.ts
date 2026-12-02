import type { QabzaClient } from '@/lib/supabase';

import type { SourceId } from './workoutSource';

export interface ImportApp {
  source: SourceId;
  appId: string;
  name: string;
}

/** The apps whose workouts may be imported from a source: the server's list (it checks every import again). */
export async function fetchImportApps(client: QabzaClient, source: SourceId): Promise<ImportApp[]> {
  const { data, error } = await client.rpc('import_apps');
  if (error) throw error;
  return data.flatMap((row) =>
    row.source === source ? [{ source, appId: row.app_id, name: row.name }] : [],
  );
}
