/**
 * Detects requests that arrived since an admin tab last looked, by CREATION TIME.
 *
 * Counting "new" requests is not enough: if a guest sends a request while a colleague
 * confirms another one, the count stays the same and the arrival would go unnoticed.
 *
 * @param lastSeen  ISO time of the newest arrival this tab has already seen; null on the
 *                  tab's first render ("" = seen nothing yet).
 * @param arrivals  ISO creation times of the most recent "new" requests, newest first.
 * @returns how many of them are newer than `lastSeen`, and the value to store next.
 */
export function detectArrivals(lastSeen: string | null, arrivals: readonly string[]): { arrived: number; lastSeen: string } {
  const newest = arrivals[0] ?? "";
  // First render of this tab: everything already there counts as seen.
  if (lastSeen === null) return { arrived: 0, lastSeen: newest };
  const arrived = arrivals.filter((at) => at > lastSeen).length; // ISO-8601 UTC sorts as text
  return { arrived, lastSeen: newest > lastSeen ? newest : lastSeen };
}
