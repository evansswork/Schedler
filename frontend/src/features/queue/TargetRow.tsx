import { ExternalLink, Film, Play } from 'lucide-react'

import { PlatformDot } from '@/components/PlatformDot'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { CancelButton, RetryButton } from '@/features/targets/actions'
import { RescheduleButton } from '@/features/targets/RescheduleButton'
import { CANCELLABLE, RESCHEDULABLE } from '@/features/targets/status'
import type { Target } from '@/lib/api'
import { formatWIB, timeWIB } from '@/lib/format'

function Thumb({ t }: { t: Target }) {
  const box = 'h-20 w-[45px] shrink-0 rounded-lg'
  if (t.media.public_url)
    return (
      <a
        href={t.media.public_url}
        target="_blank"
        rel="noreferrer"
        aria-label="Putar video"
        className={`${box} bg-muted relative overflow-hidden`}
      >
        <video
          src={t.media.public_url}
          preload="metadata"
          muted
          className="size-full object-cover"
          aria-hidden
        />
        <span className="absolute inset-0 flex items-center justify-center bg-black/15 opacity-90">
          <Play aria-hidden className="size-4 fill-white text-white drop-shadow" />
        </span>
      </a>
    )
  if (t.media.status === 'deleted')
    return (
      <span
        className={`${box} bg-muted text-muted-foreground flex items-center justify-center`}
        title="File videonya sudah dihapus otomatis"
      >
        <Film aria-hidden className="size-4" />
      </span>
    )
  return <Skeleton className={box} />
}

/** One post in Antrian, inside its day group: time first, then account, status and caption. */
export function TargetRow({ t }: { t: Target }) {
  return (
    <li className="hover:bg-accent/50 flex gap-3 px-3 py-3 transition-colors sm:px-4">
      <Thumb t={t} />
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
            <PlatformDot platform={t.account.platform} />
            {t.account.label}
          </span>
          <StatusBadge status={t.status} route={t.account.route} />
        </div>
        <p className="line-clamp-2 text-[13px] leading-5" title={t.caption}>
          {t.caption || <span className="text-muted-foreground">Tanpa caption</span>}
        </p>
        {t.last_error_human && <p className="text-destructive text-[13px]">{t.last_error_human}</p>}
      </div>
      <div className="flex shrink-0 items-start gap-0.5">
        {RESCHEDULABLE.includes(t.status) && <RescheduleButton target={t} />}
        {t.status === 'failed' && <RetryButton target={t} compact />}
        {t.published_url && (
          <Button asChild variant="ghost" size="icon-lg">
            <a href={t.published_url} target="_blank" rel="noreferrer" aria-label="Buka post">
              <ExternalLink aria-hidden />
            </a>
          </Button>
        )}
        {CANCELLABLE.includes(t.status) && <CancelButton target={t} />}
      </div>
    </li>
  )
}
