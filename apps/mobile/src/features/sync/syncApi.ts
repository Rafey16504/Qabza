import type { QabzaClient } from '@/lib/supabase';

import type { SourceId } from './workoutSource';

export interface ImportApp {
  source: SourceId;
  appId: string;
  name: string;
}

/** The apps whose workouts may be imported: the server's list (it checks every import against it again). */
export async function fetchImportApps(client: QabzaClient): Promise<ImportApp[]> {
  const { data, error } = await client.rpc('import_apps');
  if (error) throw error;
  return data.flatMap((row) =>
    row.source === 'health_connect'
      ? [{ source: row.source, appId: row.app_id, name: row.name }]
      : [],
  );
}
