import { api, type Target, type TargetStatus } from '@/lib/api'

export type TabSpec = {
  label: string
  statuses: TargetStatus[]
  empty: string
  keep?: (t: Target) => boolean
}

export const heldForBuffer = (t: Target) =>
  t.status === 'queued_local' && t.account.route === 'buffer'

export const TABS = {
  scheduled: {
    label: 'Terjadwal',
    statuses: ['queued_local', 'sent_to_buffer'],
    empty: 'Belum ada video terjadwal. Tempel link TikTok untuk mulai.',
    keep: (t) => !heldForBuffer(t),
  },
  waiting: {
    label: 'Menunggu slot',
    statuses: ['queued_local'],
    empty: 'Nggak ada yang menunggu slot Buffer.',
    keep: heldForBuffer,
  },
  processing: {
    label: 'Sedang diproses',
    statuses: ['waiting_media', 'publishing'],
    empty: 'Nggak ada video yang lagi diproses.',
  },
  published: {
    label: 'Tayang',
    statuses: ['published'],
    empty: 'Belum ada yang tayang.',
  },
  failed: {
    label: 'Gagal',
    statuses: ['failed'],
    empty: 'Nggak ada yang gagal. Semua aman.',
  },
  manual: {
    label: 'Manual',
    statuses: ['manual_required'],
    empty: 'Nggak ada yang perlu diupload manual.',
  },
} satisfies Record<string, TabSpec>
export type Tab = keyof typeof TABS

export function fetchTargets(statuses: readonly TargetStatus[]) {
  return api<Target[]>(`/targets?${new URLSearchParams(statuses.map((s) => ['status', s]))}`)
}
