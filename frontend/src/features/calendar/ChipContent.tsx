import type { EventContentArg } from '@fullcalendar/core'
import { Plus } from 'lucide-react'

import { PlatformDot } from '@/components/PlatformDot'

import type { Chip } from './logic'

export type SlotGroup = { at: string; accountIds: string[] }

function SlotContent({ event, timeText }: EventContentArg) {
  const slot = event.extendedProps.slot as SlotGroup
  const n = slot.accountIds.length
  return (
    <div className="flex h-full items-start gap-1 px-1.5 pt-1 text-[12px] leading-none">
      <Plus aria-hidden className="size-3 shrink-0" />
      <span className="tabular-nums">{timeText.replace(':', '.')}</span>
      <span className="truncate">{n > 1 ? `${n} slot kosong` : 'Slot kosong'}</span>
    </div>
  )
}

export function ChipContent(arg: EventContentArg) {
  const { event, timeText, view } = arg
  if (event.extendedProps.slot) return <SlotContent {...arg} />
  const chip = event.extendedProps.chip as Chip
  if (view.type.startsWith('timeGrid'))
    return (
      <div
        className="flex h-full min-w-0 gap-1.5 overflow-hidden p-1 text-[12px] leading-tight"
        title={`${chip.labels.join(', ')} · ${chip.caption || 'Tanpa caption'}`}
      >
        {chip.thumb && (
          <video
            src={chip.thumb}
            preload="metadata"
            muted
            aria-hidden
            className="bg-muted aspect-[9/16] h-full w-auto shrink-0 rounded-[4px] object-cover"
          />
        )}
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1">
            <span className="flex shrink-0 -space-x-0.5">
              {chip.platforms.map((p) => (
                <PlatformDot key={p} platform={p} />
              ))}
            </span>
            <span className="font-medium tabular-nums">{timeText.replace(':', '.')}</span>
          </div>
          <p className="text-muted-foreground line-clamp-2 break-words">
            {chip.caption || 'Tanpa caption'}
          </p>
        </div>
      </div>
    )
  return (
    <div
      className="flex h-full min-w-0 items-center gap-1.5 overflow-hidden px-1.5 text-[12px] leading-none"
      title={`${chip.labels.join(', ')} · ${chip.caption || 'Tanpa caption'}`}
    >
      <span className="flex shrink-0 -space-x-0.5">
        {chip.platforms.map((p) => (
          <PlatformDot key={p} platform={p} />
        ))}
      </span>
      <span className="shrink-0 tabular-nums">{timeText.replace(':', '.')}</span>
      <span className="text-muted-foreground truncate">
        {chip.caption.slice(0, 30) || 'Tanpa caption'}
      </span>
    </div>
  )
}
