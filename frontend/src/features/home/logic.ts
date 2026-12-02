import type { Account, Target } from '@/lib/api'
import { fromWibInput, toWibInput } from '@/lib/format'

const DAY = 86_400_000
const weekday = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'short' })

/** "2026-12-02" in WIB. */
export const wibDate = (d: Date) => toWibInput(d).slice(0, 10)

/** UTC ISO of WIB midnight `days` days from the day of `now`. */
export const wibMidnight = (now: Date, days = 0) =>
  fromWibInput(`${wibDate(new Date(now.getTime() + days * DAY))}T00:00`)

export function greeting(now: Date): string {
  const hour = Number(toWibInput(now).slice(11, 13))
  if (hour < 11) return 'Selamat pagi'
  if (hour < 15) return 'Selamat siang'
  if (hour < 18) return 'Selamat sore'
  return 'Selamat malam'
}

/** "2 jam 14 mnt", "14 mnt", "1 hari 3 jam", or "sebentar lagi". */
export function countdown(ms: number): { value: string; unit: string }[] {
  const minutes = Math.max(0, Math.round(ms / 60_000))
  const d = Math.floor(minutes / 1440)
  const h = Math.floor((minutes % 1440) / 60)
  const m = minutes % 60
  if (d)
    return [{ value: String(d), unit: 'hari' }, ...(h ? [{ value: String(h), unit: 'jam' }] : [])]
  if (h)
    return [
      { value: String(h), unit: 'jam' },
      { value: String(m), unit: 'mnt' },
    ]
  return [{ value: String(m), unit: 'mnt' }]
}

export type Day = { key: string; label: string; published: number; failed: number }

/** Published and failed posts per WIB day for the 7 days ending today (oldest first). */
export function lastSevenDays(targets: readonly Target[], now: Date): Day[] {
  const days: Day[] = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getTime() - (6 - i) * DAY)
    return { key: wibDate(d), label: weekday.format(d), published: 0, failed: 0 }
  })
  const byKey = new Map(days.map((d) => [d.key, d]))
  for (const t of targets) {
    const day = byKey.get(wibDate(new Date(t.scheduled_at)))
    if (!day) continue
    if (t.status === 'published') day.published += 1
    if (t.status === 'failed') day.failed += 1
  }
  return days
}

export type Cell = { at: string; target: Target | null; past: boolean }
export type TonightRow = { account: Account; cells: Map<string, Cell> }

/** Today's slot grid: one row per connected account posting today, one column per slot time. */
export function tonight(accounts: readonly Account[], targets: readonly Target[], now: Date) {
  const today = wibDate(now)
  const isoWeekday = ((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7) + 1
  const rows: TonightRow[] = []
  const times = new Set<string>()
  for (const account of accounts) {
    if (!account.connected || !account.weekdays.includes(isoWeekday)) continue
    const cells = new Map<string, Cell>()
    for (const slot of account.slots) {
      const at = fromWibInput(`${today}T${slot}`)
      const target =
        targets.find(
          (t) =>
            t.account.id === account.id &&
            t.status !== 'cancelled' &&
            new Date(t.scheduled_at).getTime() === new Date(at).getTime(),
        ) ?? null
      cells.set(slot, { at, target, past: new Date(at) < now })
      times.add(slot)
    }
    rows.push({ account, cells })
  }
  return { times: [...times].sort(), rows }
}
