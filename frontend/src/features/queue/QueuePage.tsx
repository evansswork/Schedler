import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState } from 'react'

import { QUEUE_SEARCH_ID } from '@/app/shortcuts'
import { AccountFilter, type PageFilter } from '@/components/AccountFilter'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { hoursAhead, useFreeSlots } from '@/features/slots/useFreeSlots'
import { CANCELLABLE } from '@/features/targets/status'
import { queryKeys } from '@/lib/queryKeys'

import { groupByDay, withSlots } from './logic'
import { QueueStats } from './QueueStats'
import { SelectionBar } from './SelectionBar'
import { SlotRow } from './SlotRow'
import { fetchTargets, TABS, type Tab, type TabSpec } from './tabs'
import { TargetRow } from './TargetRow'

type Props = PageFilter & { onCreate: () => void }

const SLOT_DAYS = 7

export function QueuePage({ onCreate, accounts, accountId, onAccount, onFillSlot }: Props) {
  const [tab, setTabState] = useState<Tab>('scheduled')
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const [slotsEnd] = useState(() => hoursAhead(SLOT_DAYS))
  const setTab = (t: Tab) => {
    setTabState(t)
    setPicked(new Set())
  }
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
    .filter((t) => !accountId || t.account.id === accountId)
    .filter(
      (t) =>
        !needle ||
        t.caption.toLowerCase().includes(needle) ||
        t.account.label.toLowerCase().includes(needle),
    )
  const rows = tab === 'published' ? kept.toReversed() : kept

  // Buffer-style empty slots: only for one account, in Terjadwal, when not searching.
  const showSlots = tab === 'scheduled' && Boolean(accountId) && !needle
  const free = useFreeSlots(accountId ? [accountId] : [], slotsEnd, showSlots)
  const slots = showSlots && accountId ? (free.data?.[accountId] ?? []) : []
  const items = withSlots(rows, slots)
  const selectable = rows.filter((t) => CANCELLABLE.includes(t.status))
  const selected = selectable.filter((t) => picked.has(t.id))
  const toggle = (id: string, on: boolean) =>
    setPicked((old) => {
      const next = new Set(old)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  return (
    <div className="max-w-4xl space-y-4">
      <AccountFilter accounts={accounts} value={accountId} onChange={onAccount} />
      <QueueStats tab={tab} onPick={setTab} accountId={accountId} />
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
      ) : items.length === 0 ? (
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
        groupByDay(items).map((day) => (
          <section key={day.key} aria-labelledby={`day-${day.key}`} className="space-y-2">
            <h2 id={`day-${day.key}`} className="flex items-baseline gap-2 px-1 text-[13px]">
              <span className="font-semibold">{day.near ?? day.date}</span>
              {day.near && <span className="text-muted-foreground">{day.date}</span>}
              <span className="text-muted-foreground ml-auto tabular-nums">
                {day.items.filter((i) => i.kind === 'post').length} post
              </span>
            </h2>
            <ul className="bg-card divide-y overflow-hidden rounded-xl border">
              {day.items.map((item) =>
                item.kind === 'slot' ? (
                  <SlotRow
                    key={`slot-${item.scheduled_at}`}
                    at={item.scheduled_at}
                    onFill={() =>
                      accountId && onFillSlot({ accountIds: [accountId], at: item.scheduled_at })
                    }
                  />
                ) : (
                  <TargetRow
                    key={item.target.id}
                    t={item.target}
                    selected={picked.has(item.target.id)}
                    onSelect={
                      CANCELLABLE.includes(item.target.status)
                        ? (on) => toggle(item.target.id, on)
                        : undefined
                    }
                  />
                ),
              )}
            </ul>
          </section>
        ))
      )}
      {tab === 'scheduled' && !accountId && rows.length > 0 && (
        <p className="text-muted-foreground px-1 text-[13px]">
          Pilih satu akun untuk melihat slot kosongnya dan mengisinya langsung.
        </p>
      )}
      {selected.length > 0 && (
        <SelectionBar
          selected={selected}
          total={selectable.length}
          onAll={() => setPicked(new Set(selectable.map((t) => t.id)))}
          onClear={() => setPicked(new Set())}
        />
      )}
    </div>
  )
}
