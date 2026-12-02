import { useQuery } from '@tanstack/react-query'

import { CalendarDays, Sparkles, Zap, type LucideIcon } from 'lucide-react'

import { api, type Account } from '@/lib/api'
import { formatWIB } from '@/lib/format'
import { queryKeys } from '@/lib/queryKeys'
import { cn } from '@/lib/utils'

import type { Mode } from './logic'

const MODES: { value: Mode; label: string; note: string; icon: LucideIcon }[] = [
  { value: 'now', label: 'Sekarang', note: 'Tayang ±2 menit lagi', icon: Zap },
  { value: 'slot', label: 'Slot berikutnya', note: 'Isi jam kosong otomatis', icon: Sparkles },
  { value: 'exact', label: 'Pilih waktu', note: 'Atur jam per video', icon: CalendarDays },
]

type Props = {
  mode: Mode
  onMode: (mode: Mode) => void
  accounts: Account[]
  accountIds: string[]
  count: number
}

export function SchedulePicker({ mode, onMode, accounts, accountIds, count }: Props) {
  const preview = useQuery({
    queryKey: queryKeys.slotsPreview(accountIds, count),
    queryFn: () =>
      api<Record<string, string[]>>(
        `/slots/preview?${new URLSearchParams([
          ...accountIds.map((id) => ['account_ids', id]),
          ['count', String(count)],
        ])}`,
      ),
    enabled: mode === 'slot' && count > 0 && accountIds.length > 0,
    retry: false,
  })
  const label = (id: string) => accounts.find((a) => a.id === id)?.label ?? 'Akun'
  const earliest = Object.values(preview.data ?? {})
    .flat()
    .sort()[0]

  return (
    <section aria-labelledby="schedule-title" className="space-y-3">
      <h3 id="schedule-title" className="font-display flex items-center text-[15px] font-bold">
        <span className="bg-sunset font-display mr-2 inline-flex size-6 items-center justify-center rounded-full text-[12px] font-bold text-white">
          3
        </span>
        Kapan diposting?
      </h3>
      <div role="radiogroup" aria-label="Kapan diposting" className="grid grid-cols-3 gap-2">
        {MODES.map(({ value, label, note, icon: Icon }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => onMode(value)}
            className={cn(
              'flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition-all',
              mode === value
                ? 'bg-sunset shadow-glow border-transparent text-white'
                : 'bg-card hover:border-input hover:bg-accent',
            )}
          >
            <Icon aria-hidden className={cn('size-5', mode !== value && 'text-primary')} />
            <span className="text-[13px] leading-tight font-semibold">{label}</span>
            <span
              className={cn(
                'text-[11px] leading-tight',
                mode === value ? 'opacity-90' : 'text-muted-foreground',
              )}
            >
              {note}
            </span>
          </button>
        ))}
      </div>

      {mode === 'now' ? (
        <p className="text-muted-foreground text-[13px]">
          Video dikirim ke semua akun yang dipilih begitu siap, sekitar 2 menit lagi.
        </p>
      ) : mode === 'exact' ? (
        <p className="text-muted-foreground text-[13px]">Atur waktu tayang di setiap video.</p>
      ) : count === 0 || accountIds.length === 0 ? (
        <p className="text-muted-foreground text-[13px]">
          Tambahkan video dan pilih akun untuk melihat slotnya.
        </p>
      ) : preview.isError ? (
        <p role="alert" className="text-destructive text-[13px]">
          {preview.error.message}
        </p>
      ) : preview.isPending ? (
        <p className="text-muted-foreground text-[13px]">Mencari slot kosong…</p>
      ) : (
        <div className="space-y-2 text-[13px]" aria-live="polite">
          {earliest && (
            <p>
              {count} video akan disebar ke slot kosong mulai {formatWIB(earliest)}.
            </p>
          )}
          <ul className="text-muted-foreground space-y-1">
            {accountIds.map((id) => {
              const times = preview.data[id] ?? []
              return (
                <li key={id} className="tabular-nums">
                  <span className="text-foreground">{label(id)}</span>:{' '}
                  {times.length > 1
                    ? `${formatWIB(times[0])} sampai ${formatWIB(times[times.length - 1])}`
                    : times[0] && formatWIB(times[0])}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </section>
  )
}
