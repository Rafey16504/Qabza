import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { logCode } from '@/lib/logCode';
import { supabase } from '@/lib/supabase';

import {
  appendFeedPage,
  fetchFeed,
  nextFeedOffset,
  type FeedEntry,
  type FeedPeriod,
  type FeedScope,
} from './feedApi';

/** Typing settles this long before the feed reloads, so each key press isn't a request. */
const searchSettleMs = 350;

export interface FeedState {
  entries: FeedEntry[];
  /** "Today" / "Yesterday" are relative to when the list last loaded from the top. */
  loadedAtMs: number;
  /** Nothing loaded yet for this scope, period and search. */
  loading: boolean;
  /** A pull-to-refresh is running. */
  refreshing: boolean;
  loadingMore: boolean;
  /** No more pages. */
  done: boolean;
  /** The last request failed; rows loaded before stay shown. */
  failed: boolean;
  /** The search text the list is showing (typing settles first). */
  settledQuery: string;
  /** Reload from the top with the pull-to-refresh indicator. */
  pullToRefresh: () => void;
  loadMore: () => void;
}

/** What one scope + period + search has loaded. Another list's rows are never shown (the key won't match). */
interface Loaded {
  listKey: string;
  entries: FeedEntry[];
  nextOffset: number | null;
  loadedAtMs: number;
}

/** The feed for one scope, period and search, a page at a time; reloads from the top on focus and on any change. */
export function useFeed(scope: FeedScope, period: FeedPeriod, query: string): FeedState {
  const settledQuery = useSettled(query.trim(), searchSettleMs);
  const listKey = `${scope}\n${period}\n${settledQuery}`;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  // Each reload starts a new generation; a page that answers for an older one is ignored.
  const generationRef = useRef(0);
  const busyRef = useRef(false);

  const reload = useCallback(() => {
    const generation = ++generationRef.current;
    busyRef.current = true;
    fetchFeed(supabase, { scope, period, query: settledQuery, offset: 0 }).then(
      (page) => {
        if (generation !== generationRef.current) return;
        setLoaded({
          listKey,
          entries: page,
          nextOffset: nextFeedOffset(0, page.length),
          loadedAtMs: Date.now(),
        });
        setFailed(false);
        setRefreshing(false);
        setLoadingMore(false);
        busyRef.current = false;
      },
      (error: unknown) => {
        if (generation !== generationRef.current) return;
        logCode('Feed fetch failed', error);
        setFailed(true);
        setRefreshing(false);
        setLoadingMore(false);
        busyRef.current = false;
      },
    );
  }, [listKey, scope, period, settledQuery]);

  const current = loaded?.listKey === listKey ? loaded : null;

  const loadMore = useCallback(() => {
    if (busyRef.current || current?.nextOffset == null) return;
    const generation = generationRef.current;
    const offset = current.nextOffset;
    busyRef.current = true;
    setLoadingMore(true);
    fetchFeed(supabase, { scope, period, query: settledQuery, offset }).then(
      (page) => {
        if (generation !== generationRef.current) return;
        setLoaded((before) =>
          before?.listKey === listKey
            ? {
                ...before,
                entries: appendFeedPage(before.entries, page),
                nextOffset: nextFeedOffset(offset, page.length),
              }
            : before,
        );
        setFailed(false);
        setLoadingMore(false);
        busyRef.current = false;
      },
      (error: unknown) => {
        if (generation !== generationRef.current) return;
        logCode('Feed page failed', error);
        setFailed(true);
        setLoadingMore(false);
        busyRef.current = false;
      },
    );
  }, [current, listKey, scope, period, settledQuery]);

  // Runs on focus and again whenever reload changes (a new scope, period or search).
  useFocusEffect(reload);

  return {
    entries: current?.entries ?? [],
    loadedAtMs: current?.loadedAtMs ?? 0,
    loading: current === null && !failed,
    refreshing: refreshing && current !== null,
    loadingMore,
    done: current !== null && current.nextOffset === null,
    failed,
    settledQuery,
    pullToRefresh: () => {
      setRefreshing(true);
      reload();
    },
    loadMore,
  };
}

function useSettled(value: string, delayMs: number): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(value);
    }, delayMs);
    return () => {
      clearTimeout(timer);
    };
  }, [value, delayMs]);
  return settled;
}
