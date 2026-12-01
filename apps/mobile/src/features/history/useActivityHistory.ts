import { useCallback, useEffect, useRef, useState } from 'react';

import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';

import {
  fetchActivityPage,
  noActivityFilter,
  type ActivityFilter,
  type ActivitySummaryRow,
  type PageCursor,
} from './historyApi';
import { mergeFirstPage } from './historyPaging';

export interface ActivityHistory {
  activities: ActivitySummaryRow[];
  /** When the list last loaded from the top: "Today" / "Yesterday" are relative to this, not to each render. */
  loadedAtMs: number;
  /** Nothing loaded yet. */
  loading: boolean;
  /** A pull-to-refresh is running (quiet reloads, e.g. on focus, don't show it). */
  refreshing: boolean;
  loadingMore: boolean;
  /** Every activity is loaded. */
  done: boolean;
  /** The last request failed; whatever was loaded before stays shown. */
  failed: boolean;
  /** Reload from the newest activity; `pulled` shows the refresh indicator. */
  refresh: (pulled?: boolean) => void;
  /** The next page, if there is one and nothing is loading. */
  loadMore: () => void;
}

/**
 * The player's activities, newest first, a page at a time. A refresh reloads the first page over the loaded rows.
 * `filter` must be memoised: a new filter clears the list and loads its first page.
 */
export function useActivityHistory(filter: ActivityFilter = noActivityFilter): ActivityHistory {
  const [activities, setActivities] = useState<ActivitySummaryRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadedAtMs, setLoadedAtMs] = useState(() => Date.now());
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const cursorRef = useRef<PageCursor | null>(null);
  // The rows on screen, for merging a reloaded first page without a stale closure.
  const listRef = useRef<ActivitySummaryRow[]>([]);
  // Each refresh starts a new generation; a page that arrives for an older one is ignored.
  const generationRef = useRef(0);
  const busyRef = useRef(false);
  const filterRef = useRef(filter);

  const refresh = useCallback((pulled = false) => {
    const generation = ++generationRef.current;
    busyRef.current = true;
    setRefreshing(pulled);
    fetchActivityPage(supabase, null, { filter: filterRef.current }).then(
      (page) => {
        if (generation !== generationRef.current) return;
        const merged = mergeFirstPage(listRef.current, page.activities, page.done);
        // Rows kept past the page mean the old cursor and "done" still describe the list's end.
        if (merged.length === page.activities.length) {
          cursorRef.current = page.cursor;
          setDone(page.done);
        }
        listRef.current = merged;
        setLoadedAtMs(Date.now());
        setActivities(merged);
        setFailed(false);
        setLoaded(true);
        setRefreshing(false);
        busyRef.current = false;
      },
      (error: unknown) => {
        if (generation !== generationRef.current) return;
        logCode('Activity history fetch failed', error);
        setFailed(true);
        setLoaded(true);
        setRefreshing(false);
        busyRef.current = false;
      },
    );
  }, []);

  const loadMore = useCallback(() => {
    if (busyRef.current || done || !loaded || cursorRef.current === null) return;
    const generation = generationRef.current;
    busyRef.current = true;
    setLoadingMore(true);
    fetchActivityPage(supabase, cursorRef.current, { filter: filterRef.current }).then(
      (page) => {
        if (generation !== generationRef.current) return;
        cursorRef.current = page.cursor;
        listRef.current = [...listRef.current, ...page.activities];
        setActivities(listRef.current);
        setDone(page.done);
        setFailed(false);
        setLoadingMore(false);
        busyRef.current = false;
      },
      (error: unknown) => {
        if (generation !== generationRef.current) return;
        logCode('Activity history page failed', error);
        setFailed(true);
        setLoadingMore(false);
        busyRef.current = false;
      },
    );
  }, [done, loaded]);

  // A different filter is a different list: drop the rows (a merge would mix the two) and load from the top.
  useEffect(() => {
    if (filterRef.current === filter) return;
    filterRef.current = filter;
    listRef.current = [];
    cursorRef.current = null;
    setActivities([]);
    setDone(false);
    setLoaded(false);
    refresh();
  }, [filter, refresh]);

  return {
    activities,
    loadedAtMs,
    loading: !loaded,
    refreshing: refreshing && loaded,
    loadingMore,
    done,
    failed,
    refresh,
    loadMore,
  };
}
