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

export type QueueItem<T> =
  { kind: 'post'; scheduled_at: string; target: T } | { kind: 'slot'; scheduled_at: string }

/** Posts plus empty slot times, in time order (posts first when they share a minute). */
export function withSlots<T extends { scheduled_at: string }>(
  targets: readonly T[],
  slots: readonly string[],
): QueueItem<T>[] {
  const items: QueueItem<T>[] = [
    ...targets.map((target) => ({
      kind: 'post' as const,
      scheduled_at: target.scheduled_at,
      target,
    })),
    ...slots.map((at) => ({ kind: 'slot' as const, scheduled_at: at })),
  ]
  const time = (iso: string) => new Date(iso).getTime()
  return items.sort(
    (a, b) => time(a.scheduled_at) - time(b.scheduled_at) || (a.kind === 'post' ? -1 : 1),
  )
}
