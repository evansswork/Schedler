import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState } from 'react'

import { QUEUE_SEARCH_ID } from '@/app/shortcuts'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { queryKeys } from '@/lib/queryKeys'

import { groupByDay } from './logic'
import { QueueStats } from './QueueStats'
import { fetchTargets, TABS, type Tab, type TabSpec } from './tabs'
import { TargetRow } from './TargetRow'

export function QueuePage({ onCreate }: { onCreate: () => void }) {
  const [tab, setTab] = useState<Tab>('scheduled')
  const [search, setSearch] = useState('')
  // Poll only while something is still being processed.
  const processing = useQuery({
    queryKey: queryKeys.targets(TABS.processing.statuses),
    queryFn: () => fetchTargets(TABS.processing.statuses),
    refetchInterval: (q) => (q.state.data?.length ? 4000 : false),
  })
  const busy = Boolean(processing.data?.length)
  const current = useQuery({
    queryKey: queryKeys.targets(TABS[tab].statuses),
    queryFn: () => fetchTargets(TABS[tab].statuses),
    refetchInterval: busy ? 4000 : false,
  })

  const spec: TabSpec = TABS[tab]
  const needle = search.trim().toLowerCase()
  const kept = (current.data ?? [])
    .filter(spec.keep ?? (() => true))
    .filter(
      (t) =>
        !needle ||
        t.caption.toLowerCase().includes(needle) ||
        t.account.label.toLowerCase().includes(needle),
    )
  const rows = tab === 'published' ? kept.toReversed() : kept

  return (
    <div className="max-w-4xl space-y-4">
      <QueueStats tab={tab} onPick={setTab} />
      <label className="relative block max-w-sm">
        <span className="sr-only">Cari caption atau akun</span>
        <Search
          aria-hidden
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
        />
        <Input
          id={QUEUE_SEARCH_ID}
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari caption atau akun  ( / )"
          className="h-9 pl-8"
        />
      </label>
      <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
        <TabsList className="h-9 max-w-full justify-start overflow-x-auto">
          {(Object.keys(TABS) as Tab[]).map((key) => (
            <TabsTrigger key={key} value={key} className="px-3">
              {TABS[key].label}
              {key === 'processing' && busy && (
                <span className="text-muted-foreground tabular-nums">
                  {processing.data?.length}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {current.isPending ? (
        <ul aria-busy className="bg-card divide-y rounded-xl border">
          {[0, 1, 2].map((i) => (
            <li key={i} className="flex gap-3 px-4 py-3">
              <Skeleton className="h-20 w-[45px] rounded-lg" />
              <div className="flex-1 space-y-2 pt-1">
                <Skeleton className="h-5 w-40" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            </li>
          ))}
        </ul>
      ) : current.isError ? (
        <div className="bg-card flex items-center justify-between gap-3 rounded-xl border px-4 py-6">
          <p className="text-destructive">{current.error.message}</p>
          <Button variant="outline" size="lg" onClick={() => void current.refetch()}>
            Coba lagi
          </Button>
        </div>
      ) : rows.length === 0 ? (
        <div className="bg-card flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed px-4 py-8">
          <p className="text-muted-foreground">
            {needle ? `Nggak ada post yang cocok dengan "${search.trim()}".` : spec.empty}
          </p>
          {!needle && tab === 'scheduled' && (
            <Button variant="outline" size="lg" onClick={onCreate}>
              Buat post
            </Button>
          )}
        </div>
      ) : (
        groupByDay(rows).map((day) => (
          <section key={day.key} aria-labelledby={`day-${day.key}`} className="space-y-2">
            <h2 id={`day-${day.key}`} className="flex items-baseline gap-2 px-1 text-[13px]">
              <span className="font-semibold">{day.near ?? day.date}</span>
              {day.near && <span className="text-muted-foreground">{day.date}</span>}
              <span className="text-muted-foreground ml-auto tabular-nums">
                {day.items.length} post
              </span>
            </h2>
            <ul className="bg-card divide-y overflow-hidden rounded-xl border">
              {day.items.map((t) => (
                <TargetRow key={t.id} t={t} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}
