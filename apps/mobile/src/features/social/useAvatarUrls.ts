import { useEffect, useState } from 'react';

import { avatarUrls } from '@/features/progress/avatarApi';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';

/** Signed URLs for a list's pictures (path → URL), fetched in one request when the set of paths changes. */
export function useAvatarUrls(paths: readonly (string | null)[]): Record<string, string> {
  const key = [...new Set(paths.filter((path): path is string => path !== null))].sort().join('\n');
  const [urls, setUrls] = useState<{ key: string; urls: Record<string, string> }>({
    key: '',
    urls: {},
  });

  useEffect(() => {
    if (key === '') return;
    let current = true;
    avatarUrls(supabase, key.split('\n')).then(
      (next) => {
        if (current) setUrls({ key, urls: next });
      },
      (error: unknown) => {
        logCode('Avatar URLs failed', error);
      },
    );
    return () => {
      current = false;
    };
  }, [key]);

  // Paths that dropped out of the list keep their URLs until the next fetch; rows only look up their own path.
  return urls.urls;
}
