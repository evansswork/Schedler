import { useQuery } from '@tanstack/react-query'

import { api } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'

/** Empty slot times (UTC ISO) per account from now until `end` (the server caps it at 31 days). */
export function useFreeSlots(accountIds: string[], end: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.slotsFree(accountIds, end),
    queryFn: () =>
      api<Record<string, string[]>>(
        `/slots/free?${new URLSearchParams([...accountIds.map((id) => ['account_ids', id]), ['end', end]])}`,
      ),
    enabled: enabled && accountIds.length > 0 && Boolean(end),
    staleTime: 60_000,
  })
}

/** A stable "now + days" rounded to the hour, so the query key does not change every render. */
export function hoursAhead(days: number, now = new Date()): string {
  const hour = 3_600_000
  return new Date(Math.ceil((now.getTime() + days * 24 * hour) / hour) * hour).toISOString()
}
