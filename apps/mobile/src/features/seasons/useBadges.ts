import { useCallback, useState } from 'react';

import type { SkinId } from '@/features/map/skins';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';
import { useRemote } from '@/lib/useRemote';

import { fetchBadges, fetchSkins, setTerritorySkin, type Badge, type Skin } from './seasonsApi';

const load = async (): Promise<{ badges: Badge[]; skins: Skin[] }> => {
  const [badges, skins] = await Promise.all([fetchBadges(supabase), fetchSkins(supabase)]);
  return { badges, skins };
};

const logLoadFailed = (error: unknown) => {
  logCode('Badges fetch failed', error);
};

export interface BadgesState {
  badges: Badge[] | null;
  skins: Skin[] | null;
  failed: boolean;
  refresh: () => void;
  /** The skin being saved, if any. */
  choosing: SkinId | null;
  chooseFailed: boolean;
  choose: (skin: SkinId) => void;
}

/** The player's badges and skins, and choosing a skin (the server checks it is unlocked). */
export function useBadges(): BadgesState {
  const { data, failed, refresh } = useRemote(load, logLoadFailed);
  const [choosing, setChoosing] = useState<SkinId | null>(null);
  const [chooseFailed, setChooseFailed] = useState(false);

  const choose = useCallback(
    (skin: SkinId) => {
      setChoosing(skin);
      setChooseFailed(false);
      setTerritorySkin(supabase, skin)
        .then((saved) => {
          // Refused means the list on screen was stale: reload it either way.
          if (!saved) setChooseFailed(true);
          refresh();
        })
        .catch((error: unknown) => {
          logCode('Set territory skin failed', error);
          setChooseFailed(true);
        })
        .finally(() => {
          setChoosing(null);
        });
    },
    [refresh],
  );

  return {
    badges: data?.badges ?? null,
    skins: data?.skins ?? null,
    failed,
    refresh,
    choosing,
    chooseFailed,
    choose,
  };
}
