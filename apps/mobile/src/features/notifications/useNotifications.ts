import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { logCode } from '@/lib/logCode';
import { useRemote } from '@/lib/useRemote';
import { supabase } from '@/lib/supabase';

import {
  fetchNotifications,
  fetchUnreadCount,
  markNotificationsRead,
  notificationsPageSize,
  type NotificationItem,
} from './notificationsApi';
import { onPushReceived } from './pushClient';

const logUnreadError = (error: unknown) => {
  logCode('Unread count failed', error);
};

/** The bell's number: loaded on focus and again when a push arrives while the app is open. Null while loading. */
export function useUnreadCount(): number | null {
  const load = useCallback(() => fetchUnreadCount(supabase), []);
  const { data, refresh } = useRemote(load, logUnreadError);
  useEffect(() => onPushReceived(refresh), [refresh]);
  return data;
}

export interface NotificationList {
  /** Null until the first page answers. */
  items: NotificationItem[] | null;
  done: boolean;
  failed: boolean;
  loadingMore: boolean;
  refresh: () => void;
  loadMore: () => void;
}

/** Marks what was just shown as read; the rows keep their unread look until the next visit. */
function markShown(page: NotificationItem[]): void {
  const unread = page.filter((item) => !item.read).map((item) => item.id);
  markNotificationsRead(supabase, unread).catch((error: unknown) => {
    logCode('Mark read failed', error);
  });
}

/** The list behind the bell, newest first, paged by id; opening it marks what's shown as read. */
export function useNotificationList(): NotificationList {
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const requestRef = useRef(0);

  const refresh = useCallback(() => {
    const request = ++requestRef.current;
    fetchNotifications(supabase).then(
      (page) => {
        if (request !== requestRef.current) return;
        setItems(page);
        setDone(page.length < notificationsPageSize);
        setFailed(false);
        markShown(page);
      },
      (error: unknown) => {
        if (request !== requestRef.current) return;
        logCode('Notifications load failed', error);
        setFailed(true);
      },
    );
  }, []);

  useFocusEffect(refresh);

  const lastId = items?.at(-1)?.id ?? null;
  const loadMore = useCallback(() => {
    if (lastId === null || done || loadingMore) return;
    const request = requestRef.current;
    setLoadingMore(true);
    fetchNotifications(supabase, lastId)
      .then(
        (page) => {
          if (request !== requestRef.current) return;
          setItems((current) => [...(current ?? []), ...page]);
          setDone(page.length < notificationsPageSize);
          markShown(page);
        },
        (error: unknown) => {
          logCode('Notifications page failed', error);
          setFailed(true);
        },
      )
      .finally(() => {
        setLoadingMore(false);
      });
  }, [lastId, done, loadingMore]);

  return { items, done, failed, loadingMore, refresh, loadMore };
}
