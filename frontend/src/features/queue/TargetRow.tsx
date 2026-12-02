import { CalendarClock, ExternalLink, Film, Play } from 'lucide-react'
import { useState } from 'react'

import { AccountAvatar } from '@/components/AccountAvatar'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { RetryButton } from '@/features/targets/actions'
import { RescheduleDialog } from '@/features/targets/RescheduleDialog'
import { RESCHEDULABLE } from '@/features/targets/status'
import { TargetMenu } from '@/features/targets/TargetMenu'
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

type Props = { t: Target; selected?: boolean; onSelect?: (selected: boolean) => void }

/** One post in Antrian, inside its day group: time first, then account, status and caption. */
export function TargetRow({ t, selected = false, onSelect }: Props) {
  const [moving, setMoving] = useState(false)
  return (
    <li
      className={`hover:bg-accent/50 flex gap-3 px-3 py-3 transition-colors sm:px-4 ${selected ? 'bg-primary/5' : ''}`}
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
            <AccountAvatar account={t.account} className="size-6" />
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
        {RESCHEDULABLE.includes(t.status) && (
          <>
            <Button
              variant="ghost"
              size="lg"
              className="size-9 px-0 md:w-auto md:px-2.5"
              aria-label={`Ubah jadwal post di ${t.account.label}`}
              title="Ubah jadwal"
              onClick={() => setMoving(true)}
            >
              <CalendarClock aria-hidden />
              <span className="hidden md:inline">Ubah jadwal</span>
            </Button>
            <RescheduleDialog targets={[t]} open={moving} onOpenChange={setMoving} />
          </>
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
    </li>
  )
}
