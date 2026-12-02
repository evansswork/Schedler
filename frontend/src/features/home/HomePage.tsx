import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import { Skeleton } from '@/components/ui/skeleton'
import { fetchTargets } from '@/features/queue/tabs'
import { api, type Account, type Target, type TargetStatus } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'
import { useNow } from '@/lib/useNow'

import { greeting, wibDate, wibMidnight } from './logic'
import { NextUp } from './NextUp'
import { PasteBar } from './PasteBar'
import { Tonight } from './Tonight'
import { WeekCard } from './WeekCard'

const UPCOMING: TargetStatus[] = ['waiting_media', 'queued_local', 'sent_to_buffer']
const today = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

/** Beranda: what goes out next, how today's slots look, and how the week went. */
export function HomePage() {
  const now = useNow(60_000)
  const [range] = useState(() => ({
    start: wibMidnight(new Date(), -6),
    end: wibMidnight(new Date(), 1),
  }))
  const upcoming = useQuery({
    queryKey: queryKeys.targets(UPCOMING),
    queryFn: () => fetchTargets(UPCOMING),
    refetchInterval: 60_000,
  })
  const recent = useQuery({
    queryKey: queryKeys.targetsRange(range.start, range.end),
    queryFn: () => api<Target[]>(`/targets?${new URLSearchParams(range)}`),
    refetchInterval: 60_000,
  })
  const accounts = useQuery({
    queryKey: queryKeys.accounts,
    queryFn: () => api<Account[]>('/accounts'),
  })
  const todays = (recent.data ?? []).filter(
    (t) => wibDate(new Date(t.scheduled_at)) === wibDate(now),
  )
  const goingOut = todays.filter((t) => UPCOMING.includes(t.status)).length

  return (
    <div className="max-w-6xl space-y-5">
      <div className="space-y-1">
        <h2 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          <span className="text-sunset">{greeting(now)}</span>
        </h2>
        <p className="text-muted-foreground">
          {today.format(now)}
          {goingOut > 0 && ` · ${goingOut} video masih akan tayang hari ini`}
        </p>
      </div>
      <PasteBar />
      {upcoming.isPending || recent.isPending || accounts.isPending ? (
        <div aria-busy className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
          <Skeleton className="h-64 rounded-3xl" />
          <Skeleton className="h-64 rounded-3xl" />
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <NextUp upcoming={upcoming.data ?? []} />
            <WeekCard recent={recent.data ?? []} upcoming={upcoming.data?.length ?? 0} now={now} />
          </div>
          <Tonight accounts={accounts.data ?? []} today={todays} now={now} />
        </>
      )}
      {(upcoming.isError || recent.isError) && (
        <p className="text-destructive text-[13px]">{(upcoming.error ?? recent.error)?.message}</p>
      )}
    </div>
  )
}
