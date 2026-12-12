import type { EventContentArg } from '@fullcalendar/core'
import { Plus } from 'lucide-react'

import { PlatformDot } from '@/components/PlatformDot'

import type { Chip } from './logic'

export type SlotGroup = { at: string; accountIds: string[] }

const STATUS_TEXT: Partial<Record<Chip['status'], [string, string]>> = {
  published: ['Tayang', 'text-status-published'],
  failed: ['Gagal', 'text-status-failed'],
  manual_required: ['Manual', 'text-status-manual'],
  publishing: ['Diproses', 'text-status-waiting'],
  waiting_media: ['Diproses', 'text-status-waiting'],
  sent_to_buffer: ['Di Buffer', 'text-muted-foreground'],
  queued_local: ['Terjadwal', 'text-muted-foreground'],
}

function statusText(chip: Chip): [string, string] {
  if (chip.waitingSlot && chip.status === 'queued_local')
    return ['Menunggu slot', 'text-status-waiting']
  return STATUS_TEXT[chip.status] ?? ['', '']
}

function SlotContent({ event, timeText, view }: EventContentArg) {
  const slot = event.extendedProps.slot as SlotGroup
  const n = (event.extendedProps.count as number | undefined) ?? slot.accountIds.length
  if (view.type !== 'dayGridMonth' && view.type.startsWith('dayGrid'))
    return (
      <div className="flex h-8 items-center justify-center gap-1 text-[12px] whitespace-nowrap">
        <Plus aria-hidden className="size-3.5 shrink-0" />
        {n} slot<span className="hidden sm:inline"> kosong</span>
      </div>
    )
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
  if (view.type !== 'dayGridMonth' && view.type.startsWith('dayGrid')) {
    const [text, tone] = statusText(chip)
    return (
      <div
        className="flex min-w-0 items-center gap-2 p-1.5 text-[12px] leading-tight"
        title={`${chip.labels.join(', ')} · ${chip.caption || 'Tanpa caption'}`}
      >
        {chip.thumb ? (
          <video
            src={`${chip.thumb}#t=0.5`}
            preload="metadata"
            muted
            aria-hidden
            className="bg-muted hidden aspect-[9/16] h-11 shrink-0 rounded-md object-cover sm:block"
          />
        ) : (
          <span
            aria-hidden
            className="bg-sunset hidden h-11 w-[25px] shrink-0 rounded-md sm:block"
          />
        )}
        <div className="min-w-0 space-y-0.5">
          <p className="flex flex-wrap gap-x-1">
            <span className="font-display font-bold tabular-nums">
              {timeText.replace(':', '.')}
            </span>
            <span className="truncate">{chip.labels.join(', ')}</span>
          </p>
          <p className="text-muted-foreground line-clamp-1 hidden break-all sm:block">
            {chip.caption || 'Tanpa caption'}
          </p>
          {text && <p className={tone}>{text}</p>}
        </div>
      </div>
    )
  }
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
