import { CalendarClock, ExternalLink, Film, Play } from 'lucide-react'
import { useState } from 'react'

import { AccountAvatar } from '@/components/AccountAvatar'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { RetryButton } from '@/features/targets/actions'
import { PostEditDialog } from '@/features/targets/PostEditDialog'
import { PreviewDialog } from '@/features/targets/PreviewDialog'
import { RescheduleDialog } from '@/features/targets/RescheduleDialog'
import { RESCHEDULABLE, youtubeTitle } from '@/features/targets/status'
import { TargetMenu } from '@/features/targets/TargetMenu'
import type { Target } from '@/lib/api'
import { formatWIB, timeWIB } from '@/lib/format'
import { cn } from '@/lib/utils'

const BOX = 'h-20 w-[45px] shrink-0 rounded-lg'

function Thumb({ t, onPlay }: { t: Target; onPlay: () => void }) {
  if (t.media.public_url)
    return (
      <button
        type="button"
        onClick={onPlay}
        aria-label={`Lihat video post di ${t.account.label}`}
        className={cn(BOX, 'bg-muted group relative overflow-hidden')}
      >
        <video
          src={t.media.public_url}
          preload="metadata"
          muted
          className="size-full object-cover transition-transform group-hover:scale-105"
          aria-hidden
        />
        <span className="absolute inset-0 flex items-center justify-center bg-black/15">
          <Play aria-hidden className="size-4 fill-white text-white drop-shadow" />
        </span>
      </button>
    )
  if (t.media.status === 'deleted')
    return (
      <button
        type="button"
        onClick={onPlay}
        className={cn(BOX, 'bg-muted text-muted-foreground flex items-center justify-center')}
        title="File videonya sudah dihapus otomatis"
        aria-label={`Lihat detail post di ${t.account.label}`}
      >
        <Film aria-hidden className="size-4" />
      </button>
    )
  return <Skeleton className={BOX} />
}

type Props = { t: Target; selected?: boolean; onSelect?: (selected: boolean) => void }
type Open = 'move' | 'edit' | 'preview' | null

/** One post in Antrian, inside its day group: time first, then account, status and text. */
export function TargetRow({ t, selected = false, onSelect }: Props) {
  const [open, setOpen] = useState<Open>(null)
  const close = (o: boolean) => !o && setOpen(null)
  const editable = RESCHEDULABLE.includes(t.status)
  const movable = editable || t.status === 'failed' // moving a failed post queues it again
  const youtube = t.account.platform === 'youtube'
  // An automatic YouTube title is the first caption line; do not show that line twice.
  const text = youtube && !t.title ? t.caption.split('\n').slice(1).join('\n').trim() : t.caption
  return (
    <li
      className={cn(
        'hover:bg-accent/50 flex gap-3 px-3 py-3 transition-colors sm:px-4',
        selected && 'bg-primary/5',
      )}
    >
      {onSelect && (
        <input
          type="checkbox"
          checked={selected}
          onChange={(e) => onSelect(e.target.checked)}
          aria-label={`Pilih post ${timeWIB(t.scheduled_at)} di ${t.account.label}`}
          className="accent-primary mt-2.5 size-4 shrink-0 cursor-pointer"
        />
      )}
      <Thumb t={t} onPlay={() => setOpen('preview')} />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <time
            dateTime={t.scheduled_at}
            title={formatWIB(t.scheduled_at)}
            className="text-[17px] leading-6 font-semibold tracking-tight tabular-nums"
          >
            {timeWIB(t.scheduled_at)}
          </time>
          <span className="inline-flex items-center gap-1.5 text-[13px] font-medium">
            <AccountAvatar account={t.account} className="size-6" />
            {t.account.label}
          </span>
          <StatusBadge status={t.status} route={t.account.route} />
          {t.yt_kind && (
            <span className="text-muted-foreground text-[12px]">
              {t.yt_kind === 'short' ? 'Shorts' : 'Video'}
            </span>
          )}
        </div>
        {/* Clicking the text edits it (Buffer-style); posts that went out open the preview. */}
        <button
          type="button"
          onClick={() => setOpen(editable ? 'edit' : 'preview')}
          title={editable ? 'Klik untuk edit' : undefined}
          className="hover:bg-accent -mx-1.5 block w-[calc(100%+0.75rem)] rounded-md px-1.5 py-0.5 text-left transition-colors"
        >
          {youtube && (
            <span className="block truncate text-[13px] font-medium">{youtubeTitle(t)}</span>
          )}
          {(text || !youtube) && (
            <span
              className={cn(
                'line-clamp-2 text-[13px] leading-5',
                youtube && 'text-muted-foreground line-clamp-1',
              )}
            >
              {text || <span className="text-muted-foreground">Tanpa caption</span>}
            </span>
          )}
        </button>
        {t.last_error_human && <p className="text-destructive text-[13px]">{t.last_error_human}</p>}
      </div>
      <div className="flex shrink-0 items-start gap-0.5">
        {movable && (
          <Button
            variant="ghost"
            size="lg"
            className="size-9 px-0 md:w-auto md:px-2.5"
            aria-label={`Ubah jadwal post di ${t.account.label}`}
            title="Ubah jadwal"
            onClick={() => setOpen('move')}
          >
            <CalendarClock aria-hidden />
            <span className="hidden md:inline">Ubah jadwal</span>
          </Button>
        )}
        {t.status === 'failed' && <RetryButton target={t} compact />}
        {t.published_url && (
          <Button asChild variant="ghost" size="icon-lg">
            <a href={t.published_url} target="_blank" rel="noreferrer" aria-label="Buka post">
              <ExternalLink aria-hidden />
            </a>
          </Button>
        )}
        <TargetMenu target={t} />
      </div>
      <RescheduleDialog targets={[t]} open={open === 'move'} onOpenChange={close} />
      {editable && <PostEditDialog target={t} open={open === 'edit'} onOpenChange={close} />}
      <PreviewDialog target={t} open={open === 'preview'} onOpenChange={close} />
    </li>
  )
}
