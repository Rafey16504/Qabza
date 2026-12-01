import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

// The export is written to the app's cache (never shared storage) and handed to the system share sheet, so the
// player chooses where it goes. The file is deleted afterwards: it holds their raw trails.
export async function shareExport(json: string): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  const file = new File(Paths.cache, `qabza-data-${day}.json`);
  file.create({ overwrite: true });
  try {
    await file.write(json);
    if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available');
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Save your Qabza data',
      UTI: 'public.json',
    });
  } finally {
    if (file.exists) file.delete();
  }
}
