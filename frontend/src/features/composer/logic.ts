import type { Account, Media, Platform, PostOptions, ScheduleMode, Target } from '@/lib/api'
import { fromWibInput, toWibInput } from '@/lib/format'

// options: set once the owner touches them; until then each account's defaults apply
export type Override = { caption?: string; title?: string; options?: PostOptions }
export type Overrides = Partial<Record<Platform, Override>>
export type Row = {
  mediaId: string
  caption: string
  time: string
  captionTouched: boolean
  overrides?: Overrides // per-platform text; empty fields fall back to `caption`
}

export const IG_MAX_HASHTAGS = 30
export const YT_TITLE_MAX = 100

export const hashtagCount = (text: string) => (text.match(/(?<!\w)#\w+/gu) ?? []).length

/** The caption a platform will get: its own override, else the shared caption. */
export function captionFor(row: Row, platform: Platform): string {
  return row.overrides?.[platform]?.caption?.trim() || row.caption
}

/** Default YouTube title (same rule as the backend): first non-empty caption line. */
export function defaultTitle(row: Row): string {
  const line = captionFor(row, 'youtube')
    .split('\n')
    .map((l) => l.trim())
    .find(Boolean)
  return (line ?? 'Video baru').slice(0, YT_TITLE_MAX)
}

/** Overrides as sent to the API: only non-empty text, plus options the owner set. */
export function apiOverrides(row: Row): Record<string, Override> {
  const out: Record<string, Override> = {}
  for (const [platform, o] of Object.entries(row.overrides ?? {})) {
    const clean: Override = {}
    if (o?.caption?.trim()) clean.caption = o.caption.trim()
    if (o?.title?.trim()) clean.title = o.title.trim()
    if (o?.options) clean.options = o.options
    if (Object.keys(clean).length) out[platform] = clean
  }
  return out
}
/** 'now' is the composer's own mode: sent as exact times a couple of minutes from now. */
export type Mode = ScheduleMode | 'now'
export type ComposerValues = { rows: Row[]; accountIds: string[]; mode: Mode }

const NOW_LEAD_MS = 2 * 60_000 // Buffer needs a due time slightly ahead

/** "Sekarang": due in 2 minutes, one minute apart so the order is kept. */
export function nowTimes(count: number, now: Date): string[] {
  return Array.from({ length: count }, (_, i) =>
    new Date(now.getTime() + NOW_LEAD_MS + i * 60_000).toISOString(),
  )
}

const HOUR = 3600_000
const TIKTOK_HOSTS = new Set([
  'tiktok.com',
  'www.tiktok.com',
  'm.tiktok.com',
  'vm.tiktok.com',
  'vt.tiktok.com',
])

/** Splits pasted text into links; returns the ones that aren't TikTok URLs separately. */
export function parseLinks(text: string): { valid: string[]; invalid: string[] } {
  const lines = [...new Set(text.split(/\s+/).map((l) => l.trim()))].filter(Boolean)
  const valid: string[] = []
  const invalid: string[] = []
  for (const line of lines) {
    let ok: boolean
    try {
      const url = new URL(line)
      ok = /^https?:$/.test(url.protocol) && TIKTOK_HOSTS.has(url.hostname)
    } catch {
      ok = false
    }
    ;(ok ? valid : invalid).push(line)
  }
  return { valid, invalid }
}

/** Next `count` default times: one hour apart, starting an hour after `after`
 * (the last row's time) or at the first full hour at least an hour from now. */
export function nextTimes(count: number, now: Date, after?: string): string[] {
  const start = after
    ? new Date(fromWibInput(after)).getTime() + HOUR
    : Math.ceil((now.getTime() + HOUR) / HOUR) * HOUR
  return Array.from({ length: count }, (_, i) => toWibInput(new Date(start + i * HOUR)))
}

/** Blocking problems shown on submit only (inline hints are rendered elsewhere). */
export function submitError(
  values: ComposerValues,
  media: Map<string, Media>,
  now: Date,
): string | null {
  if (values.rows.length === 0) return 'Tambahkan minimal satu video.'
  if (values.accountIds.length === 0) return 'Pilih minimal satu akun.'
  if (values.rows.some((r) => media.get(r.mediaId)?.status === 'failed'))
    return 'Ada video yang gagal diproses. Hapus dari daftar dulu.'
  if (values.rows.some((r) => hashtagCount(captionFor(r, 'ig')) > IG_MAX_HASHTAGS))
    return `Caption Instagram maksimal ${IG_MAX_HASHTAGS} hashtag.`
  if (values.mode !== 'exact') return null // 'slot': the server picks; 'now': in 2 minutes
  if (values.rows.some((r) => !r.time)) return 'Isi waktu tayang untuk setiap video.'
  if (values.rows.some((r) => new Date(fromWibInput(r.time)) < now))
    return 'Ada waktu tayang yang sudah lewat. Pilih waktu yang akan datang.'
  return null
}

/** "IG #1: Video horizontal akan tampil…" for each selected account with a warning. */
export function accountWarnings(accounts: Account[], selected: string[], media: Media[]): string[] {
  const out = new Set<string>()
  for (const account of accounts.filter((a) => selected.includes(a.id))) {
    for (const m of media) {
      for (const w of m.warnings?.[account.platform as Platform] ?? []) {
        out.add(`${account.label}: ${w}`)
      }
    }
  }
  return [...out]
}

/** Mirrors YT_BUFFER_PER_DAY in backend/app/services/slots.py (Buffer's undocumented cap). */
export const YT_BUFFER_PER_DAY = 2
const dayLabel = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  timeZone: 'Asia/Jakarta',
})

/** YouTube-via-Buffer accounts whose WIB day would get more than 2 posts with `planned`. */
export function youtubeDayWarnings(
  accounts: Account[],
  selected: string[],
  existing: Pick<Target, 'scheduled_at' | 'account'>[],
  planned: string[],
): string[] {
  const day = (iso: string) => toWibInput(new Date(iso)).slice(0, 10)
  const plannedDays = new Set(planned.map(day))
  const out: string[] = []
  for (const a of accounts) {
    if (!selected.includes(a.id) || a.platform !== 'youtube' || a.route !== 'buffer') continue
    const perDay = new Map<string, number>()
    for (const iso of [
      ...existing.filter((t) => t.account.id === a.id).map((t) => t.scheduled_at),
      ...planned,
    ])
      perDay.set(day(iso), (perDay.get(day(iso)) ?? 0) + 1)
    for (const [d, n] of [...perDay].sort()) {
      if (n <= YT_BUFFER_PER_DAY || !plannedDays.has(d)) continue
      const label = dayLabel.format(new Date(`${d}T12:00:00+07:00`))
      out.push(
        `${a.label}: ${label} jadi ${n} post. Buffer cuma terima ${YT_BUFFER_PER_DAY} post YouTube per hari, sisanya gagal. Pilih hari lain atau pakai "Slot berikutnya".`,
      )
    }
  }
  return out
}
