import { ExternalLink } from 'lucide-react'

import { AccountAvatar } from '@/components/AccountAvatar'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { Target } from '@/lib/api'
import { formatDuration, formatWIB } from '@/lib/format'

import { youtubeTitle } from './status'

type Props = { target: Target; open: boolean; onOpenChange: (open: boolean) => void }

/** Watch the video and read everything about one post without leaving Antrian. */
export function PreviewDialog({ target: t, open, onOpenChange }: Props) {
  const youtube = t.account.platform === 'youtube'
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <div className="grid gap-5 sm:grid-cols-[minmax(0,240px)_1fr]">
          {t.media.public_url ? (
            <video
              src={t.media.public_url}
              controls
              playsInline
              preload="metadata"
              className="mx-auto aspect-[9/16] max-h-[60svh] w-full max-w-[240px] rounded-xl bg-black object-contain"
            />
          ) : (
            <div className="bg-muted text-muted-foreground flex aspect-[9/16] max-w-[240px] items-center justify-center rounded-xl p-4 text-center text-[13px]">
              File videonya sudah dihapus otomatis.
            </div>
          )}
          <div className="min-w-0 space-y-4">
            <DialogHeader className="space-y-2 text-left">
              <div className="flex flex-wrap items-center gap-2">
                <AccountAvatar account={t.account} />
                <span className="font-medium">{t.account.label}</span>
                <StatusBadge status={t.status} route={t.account.route} />
              </div>
              <DialogTitle className="text-base">
                {youtube ? youtubeTitle(t) : formatWIB(t.scheduled_at)}
              </DialogTitle>
              <DialogDescription>
                {youtube && `${formatWIB(t.scheduled_at)} · `}
                {t.yt_kind === 'short' ? 'YouTube Shorts · ' : t.yt_kind ? 'Video YouTube · ' : ''}
                {t.media.duration_s ? `Durasi ${formatDuration(t.media.duration_s)}` : ''}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1">
              <p className="text-muted-foreground text-[11px] tracking-wide uppercase">
                {youtube ? 'Deskripsi' : 'Caption'}
              </p>
              <p className="text-[13px] leading-5 break-words whitespace-pre-wrap">
                {t.caption || <span className="text-muted-foreground">Tanpa caption</span>}
              </p>
            </div>
            {t.last_error_human && (
              <p className="text-destructive text-[13px]">{t.last_error_human}</p>
            )}
            {t.published_url && (
              <Button asChild variant="outline" size="lg">
                <a href={t.published_url} target="_blank" rel="noreferrer">
                  <ExternalLink aria-hidden /> Buka di{' '}
                  {youtube ? 'YouTube' : t.account.platform === 'ig' ? 'Instagram' : 'TikTok'}
                </a>
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
