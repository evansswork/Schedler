import { CalendarClock, Plus } from 'lucide-react'
import { useState } from 'react'

import { StatusBadge } from '@/components/StatusBadge'
import { PreviewDialog } from '@/features/targets/PreviewDialog'
import { RescheduleDialog } from '@/features/targets/RescheduleDialog'
import { RESCHEDULABLE, youtubeTitle } from '@/features/targets/status'
import { TargetMenu } from '@/features/targets/TargetMenu'
import type { Target } from '@/lib/api'
import { timeWIB } from '@/lib/format'
import { cn } from '@/lib/utils'

const TIME_CHIP =
  'font-display absolute top-2 left-2.5 text-[22px] leading-tight font-extrabold text-white tabular-nums [text-shadow:0_1px_8px_rgb(0_0_0/0.6)]'
const PILL: Record<Target['account']['platform'], string> = {
  ig: 'bg-platform-ig text-white',
  youtube: 'bg-platform-yt text-white',
  tiktok: 'bg-platform-tt text-black',
}

/** Grid view card: a big vertical thumbnail with time, account and status on top of it. */
export function TargetTile({ t, next = false }: { t: Target; next?: boolean }) {
  const [open, setOpen] = useState<'preview' | 'move' | null>(null)
  const close = (o: boolean) => !o && setOpen(null)
  return (
    <li className="group animate-rise space-y-2">
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpen('preview')}
          aria-label={`Lihat post ${timeWIB(t.scheduled_at)} di ${t.account.label}`}
          className={cn(
            'bg-muted shadow-card group-hover:shadow-glow relative block aspect-[4/5] w-full overflow-hidden rounded-2xl transition-all duration-200 group-hover:-translate-y-1',
            next && 'ring-primary shadow-glow-strong ring-2',
          )}
        >
          {t.media.public_url && (
            <video
              src={t.media.public_url}
              preload="metadata"
              muted
              aria-hidden
              className="size-full object-cover"
            />
          )}
          <span
            aria-hidden
            className="absolute inset-x-0 top-0 h-1/4 bg-gradient-to-b from-black/50"
          />
          <span
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/75"
          />
          <span className={TIME_CHIP}>{timeWIB(t.scheduled_at)}</span>
          {next && (
            <span className="bg-sunset absolute top-2.5 right-2 rounded-full px-2 py-0.5 text-[11px] font-semibold text-white">
              Berikutnya
            </span>
          )}
          <span className="absolute inset-x-2 bottom-2 flex flex-col items-start gap-1.5">
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 text-[12px] font-semibold',
                PILL[t.account.platform],
              )}
            >
              {t.account.label}
            </span>
            <span className="[&>span]:border-white/30 [&>span]:bg-black/45 [&>span]:backdrop-blur">
              <StatusBadge status={t.status} route={t.account.route} />
            </span>
          </span>
        </button>
      </div>
      <div className="flex items-start gap-1">
        <p className="line-clamp-2 min-w-0 flex-1 text-[12px] leading-4">
          {t.account.platform === 'youtube' && (
            <span className="font-semibold">{youtubeTitle(t)} · </span>
          )}
          {t.caption || <span className="text-muted-foreground">Tanpa caption</span>}
        </p>
        {RESCHEDULABLE.includes(t.status) && (
          <button
            type="button"
            onClick={() => setOpen('move')}
            aria-label={`Ubah jadwal post di ${t.account.label}`}
            title="Ubah jadwal"
            className="hover:bg-accent text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-lg"
          >
            <CalendarClock aria-hidden className="size-4" />
          </button>
        )}
        <span className="-my-0.5 shrink-0 [&_button]:size-8">
          <TargetMenu target={t} />
        </span>
      </div>
      <PreviewDialog target={t} open={open === 'preview'} onOpenChange={close} />
      <RescheduleDialog targets={[t]} open={open === 'move'} onOpenChange={close} />
    </li>
  )
}

/** Empty slot in the grid: dashed card that opens the composer on that slot. */
export function SlotTile({ at, onFill }: { at: string; onFill: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onFill}
        className="border-input text-muted-foreground hover:border-primary hover:bg-primary/10 hover:text-primary relative flex aspect-[4/5] w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed transition-colors"
      >
        <span className="font-display absolute top-2 left-2 text-[14px] font-bold tabular-nums">
          {timeWIB(at)}
        </span>
        <Plus aria-hidden className="size-6" />
        <span className="text-[13px] font-semibold">Isi slot</span>
      </button>
    </li>
  )
}
