import { useQuery } from '@tanstack/react-query'
import { CalendarCheck2, CircleAlert, Rocket, type LucideIcon } from 'lucide-react'

import { Skeleton } from '@/components/ui/skeleton'
import { formatWIB } from '@/lib/format'
import { queryKeys } from '@/lib/queryKeys'
import { cn } from '@/lib/utils'

import { isTodayWIB } from './logic'
import { fetchTargets, heldForBuffer, TABS, type Tab } from './tabs'

function useTab(tab: Tab) {
  const { statuses } = TABS[tab]
  return useQuery({ queryKey: queryKeys.targets(statuses), queryFn: () => fetchTargets(statuses) })
}

type StatProps = {
  icon: LucideIcon
  tone: string
  label: string
  short?: string
  value: number | undefined
  note: string
  active: boolean
  onClick: () => void
}

function Stat({ icon: Icon, tone, label, short, value, note, active, onClick }: StatProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'bg-card shadow-card hover:border-input flex min-w-0 flex-col gap-2 rounded-2xl border p-3 text-left transition-all hover:-translate-y-0.5 sm:p-4',
        active && 'border-primary/50 hover:border-primary/50 ring-primary/15 ring-3',
      )}
    >
      <span className="text-muted-foreground flex items-center gap-2 text-[13px]">
        <span className={cn('flex size-6 items-center justify-center rounded-md', tone)}>
          <Icon aria-hidden className="size-3.5" />
        </span>
        <span className="truncate">
          {short ? (
            <>
              <span className="sm:hidden">{short}</span>
              <span className="hidden sm:inline">{label}</span>
            </>
          ) : (
            label
          )}
        </span>
      </span>
      {value === undefined ? (
        <Skeleton className="h-7 w-10" />
      ) : (
        <span className="text-2xl leading-7 font-semibold tracking-tight tabular-nums">
          {value}
        </span>
      )}
      <span className="text-muted-foreground hidden truncate text-[12px] sm:block">{note}</span>
    </button>
  )
}

/** Three numbers above Antrian; each one opens its tab. */
type Props = { tab: Tab; onPick: (tab: Tab) => void; accountId: string | null }

export function QueueStats({ tab, onPick, accountId }: Props) {
  const mine = <T extends { account: { id: string } }>(list?: T[]) =>
    accountId ? list?.filter((t) => t.account.id === accountId) : list
  const scheduled = mine(useTab('scheduled').data)
  const published = mine(useTab('published').data)
  const failed = mine(useTab('failed').data)
  const waiting = scheduled?.filter(heldForBuffer).length ?? 0
  const next = scheduled?.[0]
  const today = published?.filter((t) => isTodayWIB(t.scheduled_at)).length

  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      <Stat
        icon={CalendarCheck2}
        tone="bg-status-scheduled/10 text-status-scheduled"
        label="Terjadwal"
        value={scheduled?.length}
        note={
          waiting
            ? `${waiting} menunggu slot Buffer`
            : next
              ? `Berikutnya ${formatWIB(next.scheduled_at)}`
              : 'Belum ada jadwal'
        }
        active={tab === 'scheduled' || tab === 'waiting'}
        onClick={() => onPick('scheduled')}
      />
      <Stat
        icon={Rocket}
        tone="bg-status-published/10 text-status-published"
        label="Tayang hari ini"
        short="Tayang"
        value={today}
        note={`${published?.length ?? 0} tayang sejauh ini`}
        active={tab === 'published'}
        onClick={() => onPick('published')}
      />
      <Stat
        icon={CircleAlert}
        tone="bg-status-failed/10 text-status-failed"
        label="Gagal"
        value={failed?.length}
        note={failed?.length ? 'Coba lagi dari tab Gagal' : 'Semua aman'}
        active={tab === 'failed'}
        onClick={() => onPick('failed')}
      />
    </div>
  )
}
