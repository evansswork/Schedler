import type { ComposerPreset } from '@/features/composer/context'
import { CANCELLABLE } from '@/features/targets/status'
import type { Target } from '@/lib/api'

import type { DayGroup, QueueItem } from './logic'
import { SlotRow } from './SlotRow'
import { SlotTile, TargetTile } from './TargetTile'
import { TargetRow } from './TargetRow'

export type QueueView = 'list' | 'grid'

type Props = {
  day: DayGroup<QueueItem<Target>>
  view: QueueView
  nextId?: string
  accountId: string | null
  onFillSlot: (preset: ComposerPreset) => void
  picked: ReadonlySet<string>
  onPick: (id: string, on: boolean) => void
}

/** One day of Antrian, as rows (List) or vertical cards (Grid). */
export function QueueDay({ day, view, nextId, accountId, onFillSlot, picked, onPick }: Props) {
  const fill = (at: string) => () => accountId && onFillSlot({ accountIds: [accountId], at })
  return (
    <section aria-labelledby={`day-${day.key}`} className="space-y-2.5">
      <h2 id={`day-${day.key}`} className="flex items-baseline gap-2 px-1">
        <span className="font-display text-[17px] font-bold tracking-tight">
          {day.near ?? day.date}
        </span>
        {day.near && <span className="text-muted-foreground text-[13px]">{day.date}</span>}
        <span className="text-muted-foreground ml-auto text-[13px] tabular-nums">
          {day.items.filter((i) => i.kind === 'post').length} post
        </span>
      </h2>
      {view === 'grid' ? (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {day.items.map((item) =>
            item.kind === 'slot' ? (
              <SlotTile
                key={`slot-${item.scheduled_at}`}
                at={item.scheduled_at}
                onFill={fill(item.scheduled_at)}
              />
            ) : (
              <TargetTile key={item.target.id} t={item.target} next={item.target.id === nextId} />
            ),
          )}
        </ul>
      ) : (
        <ul className="bg-card shadow-card divide-y overflow-hidden rounded-2xl border">
          {day.items.map((item) =>
            item.kind === 'slot' ? (
              <SlotRow
                key={`slot-${item.scheduled_at}`}
                at={item.scheduled_at}
                onFill={fill(item.scheduled_at)}
              />
            ) : (
              <TargetRow
                key={item.target.id}
                t={item.target}
                selected={picked.has(item.target.id)}
                onSelect={
                  CANCELLABLE.includes(item.target.status)
                    ? (on) => onPick(item.target.id, on)
                    : undefined
                }
              />
            ),
          )}
        </ul>
      )}
    </section>
  )
}
