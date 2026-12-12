import { useQuery } from '@tanstack/react-query'

import { Skeleton } from '@/components/ui/skeleton'
import { timeWIB } from '@/lib/format'
import { queryKeys } from '@/lib/queryKeys'
import { useNow } from '@/lib/useNow'
import { cn } from '@/lib/utils'

import { isTodayWIB } from './logic'
import { fetchTargets, heldForBuffer, TABS, type Tab } from './tabs'

function useTab(tab: Tab) {
  const { statuses } = TABS[tab]
  return useQuery({ queryKey: queryKeys.targets(statuses), queryFn: () => fetchTargets(statuses) })
}

type StatProps = {
  label: string
  value: number | undefined
  tone: string
  active: boolean
  onClick: () => void
}

function Stat({ label, value, tone, active, onClick }: StatProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'hover:bg-accent/60 flex min-w-0 flex-col items-start rounded-2xl px-3 py-2 text-left transition-colors',
        active && 'bg-accent',
      )}
    >
      {value === undefined ? (
        <Skeleton className="my-1 h-9 w-10" />
      ) : (
        <span
          className={cn(
            'font-display text-4xl leading-none font-extrabold tracking-tight tabular-nums sm:text-[44px]',
            tone,
          )}
        >
          {value}
        </span>
      )}
      <span className="text-muted-foreground mt-1.5 truncate text-[12px]">{label}</span>
    </button>
  )
}

function countdown(iso: string, now: Date): string {
  const min = Math.round((Date.parse(iso) - now.getTime()) / 60_000)
  if (min <= 0) return 'sebentar lagi'
  if (min < 60) return `${min} menit lagi`
  if (min < 24 * 60) return `${Math.floor(min / 60)} jam ${min % 60} menit lagi`
  return `${Math.floor(min / (24 * 60))} hari lagi`
}

/** The four numbers above Antrian; each one opens its tab. */
type Props = { tab: Tab; onPick: (tab: Tab) => void; accountId: string | null }

export function QueueStats({ tab, onPick, accountId }: Props) {
  const now = useNow()
  const mine = <T extends { account: { id: string } }>(list?: T[]) =>
    accountId ? list?.filter((t) => t.account.id === accountId) : list
  const scheduled = mine(useTab('scheduled').data)
  const published = mine(useTab('published').data)
  const failed = mine(useTab('failed').data)
  const waiting = scheduled?.filter(heldForBuffer).length
  const next = scheduled?.find((t) => !heldForBuffer(t))
  const today = published?.filter((t) => isTodayWIB(t.scheduled_at)).length

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <p className="text-muted-foreground text-[14px]">
        {next ? (
          <>
            Berikutnya:{' '}
            <span className="text-foreground font-semibold">
              {next.account.label} · {timeWIB(next.scheduled_at)} WIB
            </span>
            , {countdown(next.scheduled_at, now)}
          </>
        ) : (
          'Belum ada post terjadwal.'
        )}
      </p>
      <div className="-mx-3 grid grid-cols-4 sm:mx-0 sm:flex sm:gap-2">
        <Stat
          label="terjadwal"
          value={scheduled && waiting !== undefined ? scheduled.length - waiting : undefined}
          tone="text-sunset"
          active={tab === 'scheduled'}
          onClick={() => onPick('scheduled')}
        />
        <Stat
          label="menunggu slot"
          value={waiting}
          tone={waiting ? 'text-status-waiting' : ''}
          active={tab === 'waiting'}
          onClick={() => onPick('waiting')}
        />
        <Stat
          label="tayang hari ini"
          value={today}
          tone={today ? 'text-status-published' : ''}
          active={tab === 'published'}
          onClick={() => onPick('published')}
        />
        <Stat
          label="gagal"
          value={failed?.length}
          tone={failed?.length ? 'text-status-failed' : ''}
          active={tab === 'failed'}
          onClick={() => onPick('failed')}
        />
      </div>
    </div>
  )
}
