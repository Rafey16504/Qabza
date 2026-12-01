import type { ActivitySummaryRow } from './historyApi';

/** Server order: started_at desc, then id desc (uuid order = lowercase hex order). */
function isAfterInList(a: ActivitySummaryRow, b: ActivitySummaryRow): boolean {
  return a.startedAtMs < b.startedAtMs || (a.startedAtMs === b.startedAtMs && a.id < b.id);
}

/**
 * A reloaded first page over what's already loaded: the page's rows (new and updated ones) first, then the loaded rows
 * that come after the page, so a refresh on returning to the list doesn't cut it back to one page.
 */
export function mergeFirstPage(
  loaded: readonly ActivitySummaryRow[],
  page: readonly ActivitySummaryRow[],
  pageDone: boolean,
): ActivitySummaryRow[] {
  const last = page.at(-1);
  if (pageDone || last === undefined) return [...page];
  const ids = new Set(page.map((a) => a.id));
  return [...page, ...loaded.filter((a) => !ids.has(a.id) && isAfterInList(a, last))];
}
