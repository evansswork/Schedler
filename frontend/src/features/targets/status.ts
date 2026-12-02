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
