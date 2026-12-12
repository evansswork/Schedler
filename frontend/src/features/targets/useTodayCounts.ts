import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { api, type Target, type TargetStatus } from '@/lib/api'
import { fromWibInput, toWibInput } from '@/lib/format'
import { queryKeys } from '@/lib/queryKeys'

// Posts that use up a day (failed and cancelled ones do not).
export const COUNTED: readonly TargetStatus[] = [
  'waiting_media',
  'queued_local',
  'sent_to_buffer',
  'publishing',
  'published',
  'manual_required',
]

/** Posts per account on today's WIB date (for "hari ini" and YouTube's 2-a-day cap). */
export function useTodayCounts(): Map<string, number> {
  const [range] = useState(() => {
    const day = toWibInput(new Date()).slice(0, 10)
    const start = fromWibInput(`${day}T00:00`)
    return { start, end: new Date(Date.parse(start) + 86_400_000).toISOString() }
  })
  const today = useQuery({
    queryKey: [...queryKeys.allTargets, 'today', range.start],
    queryFn: () =>
      api<Target[]>(
        `/targets?${new URLSearchParams([
          ...COUNTED.map((s) => ['status', s]),
          ['start', range.start],
          ['end', range.end],
        ])}`,
      ),
    refetchInterval: 60_000,
  })
  const counts = new Map<string, number>()
  for (const t of today.data ?? []) counts.set(t.account.id, (counts.get(t.account.id) ?? 0) + 1)
  return counts
}
