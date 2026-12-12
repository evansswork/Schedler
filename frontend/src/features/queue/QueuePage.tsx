import { useQuery } from '@tanstack/react-query'
import { LayoutGrid, List, Search } from 'lucide-react'
import { useState } from 'react'

import { QUEUE_SEARCH_ID } from '@/app/shortcuts'
import { AccountFilter, type PageFilter } from '@/components/AccountFilter'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { hoursAhead, useFreeSlots } from '@/features/slots/useFreeSlots'
import { CANCELLABLE } from '@/features/targets/status'
import { EmptyArt } from '@/components/EmptyArt'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { queryKeys } from '@/lib/queryKeys'

import { groupByDay, withSlots } from './logic'
import { QueueStats } from './QueueStats'
import { QuotaStrip } from './QuotaStrip'
import { QueueDay, type QueueView } from './QueueDay'
import { SelectionBar } from './SelectionBar'
import { fetchTargets, heldForBuffer, TABS, type Tab, type TabSpec } from './tabs'

type Props = PageFilter & { onCreate: () => void }

const SLOT_DAYS = 7
const VIEW_KEY = 'schedler.queue.view'

export function QueuePage({ onCreate, accounts, accountId, onAccount, onFillSlot }: Props) {
  const [tab, setTabState] = useState<Tab>('scheduled')
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const [slotsEnd] = useState(() => hoursAhead(SLOT_DAYS))
  const [view, setViewState] = useState<QueueView>(() => {
    try {
      return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'
    } catch {
      return 'grid'
    }
  })
  const setView = (v: QueueView) => {
    setViewState(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      // remembered for this visit only
    }
  }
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
  // The next post to go out gets the spotlight (posts held for a Buffer slot are not "next").
  const nextId = tab === 'scheduled' ? rows.find((t) => !heldForBuffer(t))?.id : undefined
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
    <div className={view === 'grid' ? 'max-w-6xl space-y-5' : 'max-w-4xl space-y-5'}>
      <AccountFilter accounts={accounts} value={accountId} onChange={onAccount} />
      <QueueStats tab={tab} onPick={setTab} accountId={accountId} />
      <QuotaStrip accounts={accountId ? accounts.filter((a) => a.id === accountId) : accounts} />
      <div className="flex items-center gap-2">
        <label className="relative block min-w-0 flex-1 sm:max-w-sm">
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
        <ToggleGroup
          type="single"
          variant="outline"
          value={view}
          onValueChange={(v) => v && setView(v as QueueView)}
          aria-label="Tampilan antrian"
          className="ml-auto"
        >
          <ToggleGroupItem value="list" aria-label="List" className="h-9 px-3">
            <List aria-hidden /> <span className="hidden sm:inline">List</span>
          </ToggleGroupItem>
          <ToggleGroupItem value="grid" aria-label="Grid" className="h-9 px-3">
            <LayoutGrid aria-hidden /> <span className="hidden sm:inline">Grid</span>
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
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
        <div className="bg-card shadow-card flex flex-col items-center gap-3 rounded-2xl border px-4 py-10 text-center">
          <EmptyArt />
          <p className="text-muted-foreground max-w-sm">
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
          <QueueDay
            key={day.key}
            day={day}
            view={view}
            nextId={nextId}
            accountId={accountId}
            onFillSlot={onFillSlot}
            picked={picked}
            onPick={toggle}
          />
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
