import { useEffect, useMemo, useState } from 'react';

import type { ActivityFilterInput } from './ActivityFilters';
import { periodRange } from './activityPeriod';
import type { ActivityFilter } from './historyApi';

/** Typing settles this long before the list reloads, so each key press isn't a request. */
const searchSettleMs = 350;

/** The filter the list loads with: the chips apply at once, the search text once typing pauses. */
export function useActivityFilter(input: ActivityFilterInput): ActivityFilter {
  const [search, setSearch] = useState(input.search.trim());
  // Periods count back from when the list opened, so a refresh later keeps the same days.
  const [openedAtMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(input.search.trim());
    }, searchSettleMs);
    return () => {
      clearTimeout(timer);
    };
  }, [input.search]);

  return useMemo(
    () => ({
      search,
      type: input.type === 'all' ? null : input.type,
      ...periodRange(input.period, openedAtMs),
    }),
    [search, input.type, input.period, openedAtMs],
  );
}
