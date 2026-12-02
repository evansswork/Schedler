const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }) // "2026-12-02"
const dayName = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'long',
  day: 'numeric',
  month: 'short',
})
const DAY = 86_400_000

export type DayGroup<T> = { key: string; near: string | null; date: string; items: T[] }

export function isTodayWIB(iso: string, now = new Date()): boolean {
  return dayKey.format(new Date(iso)) === dayKey.format(now)
}

/** Splits a list (already in display order) into WIB days: "Hari ini", "Besok", "Kemarin" or a date. */
export function groupByDay<T extends { scheduled_at: string }>(
  items: readonly T[],
  now = new Date(),
): DayGroup<T>[] {
  const near: Record<string, string> = {
    [dayKey.format(new Date(now.getTime() - DAY))]: 'Kemarin',
    [dayKey.format(now)]: 'Hari ini',
    [dayKey.format(new Date(now.getTime() + DAY))]: 'Besok',
  }
  const groups = new Map<string, DayGroup<T>>()
  for (const item of items) {
    const at = new Date(item.scheduled_at)
    const key = dayKey.format(at)
    let group = groups.get(key)
    if (!group) {
      group = { key, near: near[key] ?? null, date: dayName.format(at), items: [] }
      groups.set(key, group)
    }
    group.items.push(item)
  }
  return [...groups.values()]
}
