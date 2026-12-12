import { useCallback, useEffect, useRef, useState } from 'react';

import { useAuth } from '@/features/auth/authContext';
import { logCode } from '@/lib/logCode';
import { onReconnect } from '@/lib/network';
import { supabase } from '@/lib/supabase';

import { avatarUrl, removeAvatar, uploadAvatar } from './avatarApi';
import { pickAvatar } from './pickAvatar';
import { cacheProgress, readCachedProgress } from './progressCache';
import { fetchProgress, fetchRivals, type Progress, type Rival } from './progressApi';

export type AvatarError = 'uploadFailed' | 'removeFailed';

export interface ProgressState {
  /** Null until the first load succeeds. */
  progress: Progress | null;
  rivals: Rival[];
  /** A short-lived URL of the player's picture, or null when they have none (or it hasn't loaded). */
  avatarUri: string | null;
  /** The last load failed; what was loaded stays shown. */
  failed: boolean;
  refresh: () => void;
  avatarBusy: boolean;
  avatarError: AvatarError | null;
  chooseAvatar: () => void;
  deleteAvatar: () => void;
}

/** The Progress segment's data and the profile picture, all from the server. */
export function useProgress(): ProgressState {
  const { profile } = useAuth();
  const userId = profile?.id ?? null;
  const [progress, setProgress] = useState<Progress | null>(null);
  const [rivals, setRivals] = useState<Rival[]>([]);
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const answeredRef = useRef(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<AvatarError | null>(null);
  const requestRef = useRef(0);

  const refresh = useCallback(() => {
    if (!userId) return;
    const request = ++requestRef.current;
    const load = async () => {
      const [nextProgress, nextRivals] = await Promise.all([
        fetchProgress(supabase),
        fetchRivals(supabase),
      ]);
      const uri = nextProgress.challenges.profilePicture
        ? await avatarUrl(supabase, userId).catch((error: unknown) => {
            logCode('Avatar URL failed', error);
            return null;
          })
        : null;
      return { nextProgress, nextRivals, uri };
    };
    load().then(
      ({ nextProgress, nextRivals, uri }) => {
        if (request !== requestRef.current) return;
        answeredRef.current = true;
        setProgress(nextProgress);
        void cacheProgress(userId, nextProgress);
        setRivals(nextRivals);
        setAvatarUri(uri);
        setFailed(false);
      },
      (error: unknown) => {
        if (request !== requestRef.current) return;
        logCode('Progress fetch failed', error);
        setFailed(true);
      },
    );
  }, [userId]);

  // The phone's copy until the server answers (offline launch); back online, load again.
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void readCachedProgress(userId).then((saved) => {
      if (cancelled || !saved || answeredRef.current) return;
      setProgress(saved);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => onReconnect(refresh), [refresh]);

  const runAvatar = useCallback(
    (action: () => Promise<boolean>, failure: AvatarError) => {
      setAvatarBusy(true);
      setAvatarError(null);
      action().then(
        (changed) => {
          setAvatarBusy(false);
          if (changed) refresh();
        },
        (error: unknown) => {
          logCode('Avatar change failed', error);
          setAvatarBusy(false);
          setAvatarError(failure);
        },
      );
    },
    [refresh],
  );

  const chooseAvatar = useCallback(() => {
    if (!userId) return;
    runAvatar(async () => {
      const fileUri = await pickAvatar();
      if (!fileUri) return false;
      const jpeg = await (await fetch(fileUri)).arrayBuffer();
      await uploadAvatar(supabase, userId, jpeg);
      return true;
    }, 'uploadFailed');
  }, [runAvatar, userId]);

  const deleteAvatar = useCallback(() => {
    if (!userId) return;
    runAvatar(async () => {
      await removeAvatar(supabase, userId);
      setAvatarUri(null);
      return true;
    }, 'removeFailed');
  }, [runAvatar, userId]);

  return {
    progress,
    rivals,
    avatarUri,
    failed,
    refresh,
    avatarBusy,
    avatarError,
    chooseAvatar,
    deleteAvatar,
  };
}
