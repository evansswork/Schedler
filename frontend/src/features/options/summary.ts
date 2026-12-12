import type { Platform, PostOptions } from '@/lib/api'

const PRIVACY = { public: 'Publik', unlisted: 'Tidak publik', private: 'Pribadi' } as const

/** One short line describing the chosen options, for collapsed panels and post cards. */
export function optionSummary(platform: Platform, o: PostOptions): string {
  const parts: string[] = []
  if (platform === 'youtube') {
    parts.push(o.privacy ? PRIVACY[o.privacy] : 'Publik')
    if (o.madeForKids != null) parts.push(o.madeForKids ? 'Untuk anak' : 'Bukan untuk anak')
    if (o.notifySubscribers === false) parts.push('Tanpa notifikasi')
    const lists = Object.values(o.playlists ?? {}).flat().length
    if (lists) parts.push(`${lists} playlist`)
    if (o.tags?.length) parts.push(`${o.tags.length} tag`)
    if (o.thumbnailId) parts.push('Thumbnail')
  }
  if (platform === 'ig') {
    if (o.trialReelGraduationStrategy) parts.push('Trial Reel')
    if (o.collaborators?.length) parts.push(`${o.collaborators.length} kolaborator`)
    if (o.firstComment) parts.push('Komentar pertama')
    if (o.shouldShareToFeed === false) parts.push('Tanpa feed')
  }
  if (platform === 'tiktok') {
    if (o.isBrandedContent) parts.push('Paid partnership')
    if (o.isBrandOrganic) parts.push('Promosi')
  }
  if (o.isAiGenerated) parts.push('Label AI')
  if (o.thumbnailOffset != null && platform !== 'tiktok') parts.push('Cover dipilih')
  return parts.join(' · ') || 'Bawaan'
}
