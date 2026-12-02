import type { Target } from '@/lib/api'
import { cn } from '@/lib/utils'

import { lastSevenDays } from './logic'

const BAR_MAX_PX = 72

/** Seven-day summary: three big numbers and published/failed bars per day. */
export function WeekCard({
  recent,
  upcoming,
  now,
}: {
  recent: Target[]
  upcoming: number
  now: Date
}) {
  const days = lastSevenDays(recent, now)
  const published = days.reduce((n, d) => n + d.published, 0)
  const failed = days.reduce((n, d) => n + d.failed, 0)
  const top = Math.max(1, ...days.map((d) => d.published + d.failed))
  const stats = [
    { label: 'tayang', value: published, tone: '' },
    { label: 'terjadwal', value: upcoming, tone: '' },
    { label: 'gagal', value: failed, tone: failed ? 'text-status-failed' : '' },
  ]
  return (
    <section className="bg-card shadow-card flex flex-col gap-4 rounded-3xl border p-5">
      <div>
        <h2 className="font-display text-lg font-bold tracking-tight">7 hari terakhir</h2>
        <p className="text-muted-foreground text-[12px]">Tayang dan gagal per hari</p>
      </div>
      <dl className="grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <div key={s.label}>
            <dd className={cn('font-display text-3xl font-extrabold tabular-nums', s.tone)}>
              {s.value}
            </dd>
            <dt className="text-muted-foreground text-[12px]">{s.label}</dt>
          </div>
        ))}
      </dl>
      <div
        role="img"
        aria-label={days
          .map((d) => `${d.label}: ${d.published} tayang, ${d.failed} gagal`)
          .join('; ')}
        className="mt-auto flex items-end gap-2 border-t border-dashed pt-3"
      >
        {days.map((d, i) => (
          <div key={d.key} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex w-full flex-col justify-end" style={{ height: BAR_MAX_PX }}>
              {d.failed > 0 && (
                <span
                  className="bg-status-failed w-full rounded-t-md"
                  style={{ height: (d.failed / top) * BAR_MAX_PX }}
                />
              )}
              <span
                className={cn('bg-sunset w-full', d.failed ? '' : 'rounded-t-md', 'rounded-b-sm')}
                style={{ height: Math.max(3, (d.published / top) * BAR_MAX_PX) }}
              />
            </div>
            <span
              className={cn(
                'text-muted-foreground text-[11px]',
                i === 6 && 'text-foreground font-semibold',
              )}
            >
              {d.label}
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}
