import type { DatesSetArg, EventClickArg, EventDropArg } from '@fullcalendar/core'
import idLocale from '@fullcalendar/core/locales/id'
import dayGridPlugin from '@fullcalendar/daygrid'
import interactionPlugin from '@fullcalendar/interaction'
import FullCalendar from '@fullcalendar/react'
import timeGridPlugin from '@fullcalendar/timegrid'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'

import { AccountFilter, type PageFilter } from '@/components/AccountFilter'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { api, type Target } from '@/lib/api'
import { formatWIB, toWibInput } from '@/lib/format'
import { queryKeys } from '@/lib/queryKeys'
import { useFreeSlots } from '@/features/slots/useFreeSlots'
import { PostEditDialog } from '@/features/targets/PostEditDialog'
import { PreviewDialog } from '@/features/targets/PreviewDialog'
import { useMediaQuery } from '@/lib/useMediaQuery'

import { ChipContent, type SlotGroup } from './ChipContent'
import { YT_BUFFER_PER_DAY } from '@/features/composer/logic'
import { cn } from '@/lib/utils'

import { slotDays, slotGroups, toChips, wallToUtcIso, youtubeDays, type Chip } from './logic'
import { MoveConfirm } from './MoveConfirm'

type View = 'week' | 'month'
const HOUR = 60 * 60_000
const BUSY = new Set(['waiting_media', 'publishing'])

/** Chips span two 30-minute rows (room for a thumbnail); works on WIB wall-time strings. */
const plusHour = (wall: string) =>
  new Date(Date.parse(`${wall}:00Z`) + HOUR).toISOString().slice(0, 16)

export function CalendarPage({ accounts, accountId, onAccount, onFillSlot }: PageFilter) {
  const queryClient = useQueryClient()
  const calendar = useRef<FullCalendar>(null)
  const phone = useMediaQuery('(max-width: 767px)')
  const [view, setView] = useState<View>('week')
  const [range, setRange] = useState({ start: '', end: '', title: '' })
  const [opened, setOpened] = useState<{ target: Target; edit: boolean } | null>(null)
  // A drop that also changes Buffer waits for the owner's OK.
  const [pending, setPending] = useState<{ chip: Chip; at: string; revert: () => void } | null>(
    null,
  )

  const targets = useQuery({
    queryKey: queryKeys.targetsRange(range.start, range.end),
    queryFn: () =>
      api<Target[]>(`/targets?${new URLSearchParams({ start: range.start, end: range.end })}`),
    enabled: Boolean(range.start),
    placeholderData: (prev) => prev,
    // Publishing happens in the background; refresh faster while something is moving.
    refetchInterval: (q) => (q.state.data?.some((t) => BUSY.has(t.status)) ? 5000 : 60_000),
  })

  const move = useMutation({
    mutationFn: ({ chip, at }: { chip: Chip; at: string; revert: () => void }) =>
      api<Target[]>('/targets/reschedule', {
        method: 'PATCH',
        json: { ids: chip.ids, scheduled_at: at },
      }),
    onSuccess: (_data, { at }) => toast.success(`Jadwal dipindah ke ${formatWIB(at)}.`),
    onError: (err, { revert }) => {
      revert() // the chip already moved on screen; put it back
      toast.error(err.message)
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.allTargets }),
  })

  const cal = () => calendar.current?.getApi()
  const viewName = view === 'month' ? 'dayGridMonth' : phone ? 'dayGridThreeDay' : 'dayGridWeek'
  const agenda = view === 'week'

  function onDatesSet(arg: DatesSetArg) {
    setRange({ start: wallToUtcIso(arg.start), end: wallToUtcIso(arg.end), title: arg.view.title })
  }

  function onDrop(arg: EventDropArg) {
    const chip = arg.event.extendedProps.chip as Chip
    if (!arg.event.start) return arg.revert()
    const drop = { chip, at: wallToUtcIso(arg.event.start), revert: arg.revert }
    if (chip.inBuffer) setPending(drop)
    else move.mutate(drop)
  }

  const shown = (targets.data ?? []).filter((t) => !accountId || t.account.id === accountId)
  const chips = toChips(shown)
  const ytDays = youtubeDays(shown)
  // "+" in empty slots of the week (connected accounts, or only the filtered one).
  const slotAccounts = accountId
    ? [accountId]
    : accounts.filter((a) => a.connected).map((a) => a.id)
  const free = useFreeSlots(slotAccounts, range.end, view === 'week')
  const slots = agenda ? slotDays(slotGroups(free.data ?? {})) : []

  function onEventClick(arg: EventClickArg) {
    const slot = arg.event.extendedProps.slot as SlotGroup | undefined
    if (slot) return onFillSlot(slot)
    const chip = arg.event.extendedProps.chip as Chip
    const target = targets.data?.find((t) => t.id === chip.ids[0])
    if (target) setOpened({ target, edit: chip.movable })
  }

  return (
    <div className="space-y-4">
      <AccountFilter accounts={accounts} value={accountId} onChange={onAccount} />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="lg" onClick={() => cal()?.today()}>
          Hari ini
        </Button>
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label="Sebelumnya"
          onClick={() => cal()?.prev()}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label="Berikutnya"
          onClick={() => cal()?.next()}
        >
          <ChevronRight aria-hidden />
        </Button>
        <h2
          aria-live="polite"
          className="font-display order-first min-w-0 basis-full truncate text-lg font-bold tracking-tight md:order-none md:flex-1 md:basis-auto"
        >
          {range.title}
        </h2>
        <ToggleGroup
          type="single"
          variant="outline"
          className="ml-auto"
          value={view}
          onValueChange={(v) => v && setView(v as View)}
          aria-label="Tampilan kalender"
        >
          <ToggleGroupItem value="week" className="h-9 px-3">
            {phone ? '3 hari' : 'Minggu'}
          </ToggleGroupItem>
          <ToggleGroupItem value="month" className="h-9 px-3">
            Bulan
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      {targets.isError && (
        <div className="flex items-center justify-between gap-3 rounded-xl border px-4 py-3">
          <p className="text-destructive">{targets.error.message}</p>
          <Button variant="outline" size="lg" onClick={() => void targets.refetch()}>
            Coba lagi
          </Button>
        </div>
      )}

      <div
        aria-busy={targets.isFetching}
        className={cn(
          'schedler-calendar',
          agenda
            ? 'schedler-agenda'
            : 'bg-card shadow-card h-[calc(100svh-13rem)] min-h-[480px] overflow-hidden rounded-3xl border lg:h-[calc(100svh-11rem)]',
        )}
      >
        <FullCalendar
          key={viewName} // switching views by key keeps the date range logic in one place
          ref={calendar}
          plugins={[timeGridPlugin, dayGridPlugin, interactionPlugin]}
          locale={idLocale}
          timeZone="UTC"
          now={() => toWibInput(new Date())}
          initialView={viewName}
          initialDate={range.start ? toWibInput(new Date(range.start)) : undefined}
          views={{ dayGridThreeDay: { type: 'dayGrid', duration: { days: 3 } } }}
          headerToolbar={false}
          firstDay={1}
          height={agenda ? 'auto' : '100%'}
          allDaySlot={false}
          slotDuration="00:30:00"
          slotLabelInterval="01:00"
          slotLabelFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
          eventTimeFormat={{ hour: '2-digit', minute: '2-digit', hour12: false }}
          displayEventEnd={false}
          scrollTime="18:00:00"
          nowIndicator
          dayMaxEvents={agenda ? false : 4}
          eventOrder="isSlot,start"
          dayHeaderContent={
            agenda
              ? (arg) => {
                  const yt = ytDays.get(arg.date.toISOString().slice(0, 10)) ?? []
                  return (
                    <div className="flex flex-col items-start gap-1 px-1 py-2 text-left">
                      <span className="text-muted-foreground text-[12px] font-medium">
                        {arg.isToday
                          ? `${arg.date.toLocaleDateString('id-ID', { weekday: 'short', timeZone: 'UTC' })} · hari ini`
                          : arg.date.toLocaleDateString('id-ID', {
                              weekday: 'short',
                              timeZone: 'UTC',
                            })}
                      </span>
                      <span
                        className={cn(
                          'font-display text-[26px] leading-none font-extrabold',
                          arg.isToday && 'text-sunset',
                        )}
                      >
                        {arg.date.getUTCDate()}
                      </span>
                      {yt.map(({ label, n }) => (
                        <span
                          key={label}
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                            n >= YT_BUFFER_PER_DAY
                              ? 'bg-status-waiting/15 text-status-waiting'
                              : 'bg-muted text-muted-foreground',
                          )}
                        >
                          {label} {n}/{YT_BUFFER_PER_DAY}
                        </span>
                      ))}
                    </div>
                  )
                }
              : undefined
          }
          eventDurationEditable={false}
          events={[
            ...chips.map((chip) => ({
              id: chip.key,
              start: chip.start,
              end: plusHour(chip.start),
              startEditable: chip.movable,
              classNames: ['schedler-chip', `tone-${chip.status}`],
              extendedProps: { chip, isSlot: 0 },
            })),
            ...slots.map(({ first, count }) => {
              const start = toWibInput(new Date(first.at))
              return {
                id: `slot-${first.at}`,
                start,
                end: plusHour(start),
                startEditable: false,
                classNames: ['schedler-slot'],
                extendedProps: { slot: first, count, isSlot: 1 },
              }
            }),
          ]}
          eventClick={onEventClick}
          eventInteractive
          eventContent={(arg) => <ChipContent {...arg} />}
          eventDrop={onDrop}
          datesSet={onDatesSet}
        />
      </div>
      {opened?.edit && (
        <PostEditDialog target={opened.target} open onOpenChange={(o) => !o && setOpened(null)} />
      )}
      {opened && !opened.edit && (
        <PreviewDialog target={opened.target} open onOpenChange={(o) => !o && setOpened(null)} />
      )}
      <MoveConfirm
        pending={pending}
        onCancel={() => {
          pending?.revert()
          setPending(null)
        }}
        onConfirm={() => {
          if (pending) move.mutate(pending)
          setPending(null)
        }}
      />
      {targets.isSuccess && chips.length === 0 && (
        <p className="text-muted-foreground text-[13px]">
          Belum ada post di periode ini. Tekan N untuk buat post.
        </p>
      )}
    </div>
  )
}
