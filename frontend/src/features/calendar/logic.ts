import { COUNTED } from '@/features/targets/useTodayCounts'
import type { Orientation, Platform, Target, TargetStatus } from '@/lib/api'
import { fromWibInput, toWibInput } from '@/lib/format'

/** One calendar chip = one post at one time, across all of its accounts. */
export type Chip = {
  key: string
  start: string // WIB wall time "YYYY-MM-DDTHH:mm"; the calendar runs in UTC to show it as is
  ids: string[]
  platforms: Platform[]
  labels: string[]
  caption: string
  orientation: Orientation | null
  status: TargetStatus
  movable: boolean
  inBuffer: boolean // moving it also edits the post in Buffer
  waitingSlot: boolean // held locally until its Buffer channel has room
  thumb: string | null
}

const MOVABLE: readonly TargetStatus[] = ['waiting_media', 'queued_local', 'sent_to_buffer']
// The chip shows its most urgent status.
const URGENCY: readonly TargetStatus[] = [
  'failed',
  'manual_required',
  'publishing',
  'waiting_media',
  'queued_local',
  'sent_to_buffer',
  'draft',
  'published',
]

export function toChips(targets: Target[]): Chip[] {
  const groups = new Map<string, Target[]>()
  for (const t of targets) {
    if (t.status === 'cancelled') continue
    const key = `${t.post_id}|${t.scheduled_at}`
    groups.set(key, [...(groups.get(key) ?? []), t])
  }
  return [...groups].map(([key, group]) => {
    const first = group[0]
    return {
      key,
      start: toWibInput(new Date(first.scheduled_at)),
      ids: group.map((t) => t.id),
      platforms: [...new Set(group.map((t) => t.account.platform))],
      labels: group.map((t) => t.account.label),
      caption: first.caption,
      orientation: first.media.orientation ?? null,
      status: URGENCY.find((s) => group.some((t) => t.status === s)) ?? first.status,
      movable: group.every((t) => MOVABLE.includes(t.status)),
      inBuffer: group.some((t) => t.status === 'sent_to_buffer'),
      waitingSlot: group.some((t) => t.status === 'queued_local' && t.account.route === 'buffer'),
      thumb: first.media.public_url ?? null,
    }
  })
}

/** Calendar dates are WIB wall time on a UTC calendar; this gives the real UTC ISO string. */
export function wallToUtcIso(d: Date): string {
  return fromWibInput(d.toISOString().slice(0, 16))
}

/** Empty slots of several accounts merged per time: one "+" per time in the calendar. */
export function slotGroups(free: Record<string, string[]>): { at: string; accountIds: string[] }[] {
  const byTime = new Map<string, string[]>()
  for (const [accountId, times] of Object.entries(free))
    for (const at of times) byTime.set(at, [...(byTime.get(at) ?? []), accountId])
  return [...byTime].map(([at, accountIds]) => ({ at, accountIds }))
}

/** WIB date "YYYY-MM-DD" of an instant. */
export const wibDay = (iso: string) => toWibInput(new Date(iso)).slice(0, 10)

/** Per WIB day: posts of each YouTube-via-Buffer account (Buffer takes 2 a day). */
export function youtubeDays(targets: Target[]): Map<string, { label: string; n: number }[]> {
  const counts = new Map<string, Map<string, number>>()
  for (const t of targets) {
    if (t.account.platform !== 'youtube' || t.account.route !== 'buffer') continue
    if (!COUNTED.includes(t.status)) continue
    const day = counts.get(wibDay(t.scheduled_at)) ?? new Map<string, number>()
    day.set(t.account.label, (day.get(t.account.label) ?? 0) + 1)
    counts.set(wibDay(t.scheduled_at), day)
  }
  return new Map([...counts].map(([day, m]) => [day, [...m].map(([label, n]) => ({ label, n }))]))
}

/** Empty slots folded to one "+ N slot kosong" per WIB day; a click fills the earliest. */
export function slotDays(
  groups: { at: string; accountIds: string[] }[],
): { first: { at: string; accountIds: string[] }; count: number }[] {
  const days = new Map<string, { first: { at: string; accountIds: string[] }; count: number }>()
  for (const g of [...groups].sort((a, b) => a.at.localeCompare(b.at))) {
    const day = days.get(wibDay(g.at))
    if (day) day.count += g.accountIds.length
    else days.set(wibDay(g.at), { first: g, count: g.accountIds.length })
  }
  return [...days.values()]
}
