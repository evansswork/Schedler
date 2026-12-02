import type { Target, TargetStatus } from '@/lib/api'

/** Mirrors CANCELLABLE in backend/app/services/posts.py. */
export const CANCELLABLE: readonly TargetStatus[] = [
  'waiting_media',
  'queued_local',
  'sent_to_buffer',
  'failed',
  'manual_required',
]

/** Mirrors RESCHEDULABLE in backend/app/services/posts.py. */
export const RESCHEDULABLE: readonly TargetStatus[] = [
  'waiting_media',
  'queued_local',
  'sent_to_buffer',
]

/** Plain-language name for a confirm title: "post di IG #1" or "3 post". */
export function postsName(targets: Target[]): string {
  return targets.length === 1 ? `post di ${targets[0]?.account.label}` : `${targets.length} post`
}

/** The YouTube title Buffer will get (same rule as the backend): own title or first caption line. */
export function youtubeTitle(t: Pick<Target, 'title' | 'caption'>): string {
  const line = t.caption
    .split('\n')
    .map((l) => l.trim())
    .find(Boolean)
  return (t.title || line || 'Video baru').slice(0, 100)
}
