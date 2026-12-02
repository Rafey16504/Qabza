import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  discardRejectedUpload,
  listWaitingUploads,
  retryUploadsNow,
  subscribeUploads,
} from '@/features/activity/uploadQueue';
import type { WaitingUpload } from '@/features/activity/uploadStore';
import { getActivityDb } from '@/features/activity/activityDb';
import {
  dismissSkippedImports,
  listSkippedImports,
  type SkippedImport,
} from '@/features/sync/importStore';
import { subscribeWorkoutSync } from '@/features/sync/workoutSync';
import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';

import { dismissInbox, fetchInbox, type InboxItem } from './inboxApi';

export type InboxActionError = 'dismissFailed' | 'removeFailed';

export interface Inbox {
  /** Activities on the server that earned nothing, not dismissed. */
  items: InboxItem[];
  /** Activities still on this phone: waiting to upload or refused. */
  waiting: WaitingUpload[];
  /** Watch workouts that couldn't be added (on this phone only). */
  imports: SkippedImport[];
  /** Everything listed (the segment's badge). */
  count: number;
  /** Nothing loaded yet. */
  loading: boolean;
  refreshing: boolean;
  /** The last server load failed; what was loaded stays shown. */
  failed: boolean;
  actionError: InboxActionError | null;
  refresh: (pulled?: boolean) => void;
  dismiss: (id: string) => void;
  dismissAll: () => void;
  dismissImports: (recordIds: string[]) => void;
  removeFromPhone: (id: string) => void;
  uploadNow: () => void;
}

/**
 * The "needs attention" inbox: server activities that earned nothing, the phone's waiting uploads, and watch workouts
 * that couldn't be added.
 */
export function useInbox(): Inbox {
  const [items, setItems] = useState<InboxItem[]>([]);
  const [waiting, setWaiting] = useState<WaitingUpload[]>([]);
  const [imports, setImports] = useState<SkippedImport[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [actionError, setActionError] = useState<InboxActionError | null>(null);
  const requestRef = useRef(0);
  // Ids dismissed while a load was in flight, so a stale response doesn't bring them back.
  const dismissedRef = useRef(new Set<string>());

  const loadWaiting = useCallback(() => {
    listWaitingUploads().then(setWaiting, (error: unknown) => {
      console.warn('Waiting uploads read failed', error);
    });
  }, []);

  const loadImports = useCallback(() => {
    getActivityDb()
      .then(listSkippedImports)
      .then(setImports, (error: unknown) => {
        console.warn('Skipped imports read failed', error);
      });
  }, []);

  // Quiet reload (on focus); a pull-to-refresh shows the indicator first.
  const reload = useCallback(() => {
    const request = ++requestRef.current;
    loadWaiting();
    loadImports();
    fetchInbox(supabase).then(
      (rows) => {
        if (request !== requestRef.current) return;
        setItems(rows.filter((row) => !dismissedRef.current.has(row.id)));
        setFailed(false);
        setLoaded(true);
        setRefreshing(false);
      },
      (error: unknown) => {
        if (request !== requestRef.current) return;
        logCode('Inbox fetch failed', error);
        setFailed(true);
        setLoaded(true);
        setRefreshing(false);
      },
    );
  }, [loadWaiting, loadImports]);

  const refresh = useCallback(
    (pulled = false) => {
      if (pulled) setRefreshing(true);
      reload();
    },
    [reload],
  );

  useFocusEffect(reload);
  // An upload finishing (or failing) changes what waits on the phone.
  useEffect(() => subscribeUploads(loadWaiting), [loadWaiting]);
  useEffect(() => subscribeWorkoutSync(loadImports), [loadImports]);

  // "Dismiss all" sends the ids on screen, never "everything": a row the player hasn't seen yet stays.
  const dismissIds = useCallback(
    (gone: string[]) => {
      if (gone.length === 0) return;
      for (const id of gone) dismissedRef.current.add(id);
      const before = items;
      setItems((current) => current.filter((item) => !gone.includes(item.id)));
      setActionError(null);
      dismissInbox(supabase, gone).catch((error: unknown) => {
        logCode('Inbox dismiss failed', error);
        for (const id of gone) dismissedRef.current.delete(id);
        setItems(before);
        setActionError('dismissFailed');
      });
    },
    [items],
  );

  const dismissImports = useCallback(
    (recordIds: string[]) => {
      setActionError(null);
      setImports((current) => current.filter((row) => !recordIds.includes(row.recordId)));
      getActivityDb()
        .then((db) => dismissSkippedImports(db, recordIds))
        .catch((error: unknown) => {
          console.warn('Dismissing skipped imports failed', error);
          setActionError('dismissFailed');
          loadImports();
        });
    },
    [loadImports],
  );

  const removeFromPhone = useCallback(
    (id: string) => {
      setActionError(null);
      discardRejectedUpload(id).then(loadWaiting, (error: unknown) => {
        console.warn('Removing a refused upload failed', error);
        setActionError('removeFailed');
      });
    },
    [loadWaiting],
  );

  return {
    items,
    waiting,
    imports,
    count: items.length + waiting.length + imports.length,
    loading: !loaded,
    refreshing: refreshing && loaded,
    failed,
    actionError,
    refresh,
    dismiss: useCallback(
      (id: string) => {
        dismissIds([id]);
      },
      [dismissIds],
    ),
    dismissAll: useCallback(() => {
      dismissIds(items.map((item) => item.id));
    }, [dismissIds, items]),
    dismissImports,
    removeFromPhone,
    uploadNow: useCallback(() => {
      void retryUploadsNow();
    }, []),
  };
}
