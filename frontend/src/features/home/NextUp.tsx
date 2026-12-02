import { CalendarClock, Eye } from 'lucide-react'
import { useState } from 'react'

import { AccountAvatar } from '@/components/AccountAvatar'
import { EmptyArt } from '@/components/EmptyArt'
import { PreviewDialog } from '@/features/targets/PreviewDialog'
import { RescheduleDialog } from '@/features/targets/RescheduleDialog'
import type { Target } from '@/lib/api'
import { formatWIB } from '@/lib/format'
import { useNow } from '@/lib/useNow'

import { countdown } from './logic'

const MINUTE = 60_000

/** The sunset hero: the next post, a live countdown and its accounts. */
export function NextUp({ upcoming }: { upcoming: Target[] }) {
  const now = useNow()
  const [open, setOpen] = useState<'move' | 'preview' | null>(null)
  const next = upcoming.find((t) => new Date(t.scheduled_at).getTime() >= now.getTime() - MINUTE)
  const group = next
    ? upcoming.filter((t) => t.post_id === next.post_id && t.scheduled_at === next.scheduled_at)
    : []

  if (!next)
    return (
      <section className="bg-card shadow-card flex flex-col items-center justify-center gap-3 rounded-3xl border p-6 text-center">
        <EmptyArt />
        <p className="font-display text-lg font-bold">Belum ada yang terjadwal</p>
        <p className="text-muted-foreground max-w-xs text-[13px]">
          Tempel link TikTok di atas, atau tekan Ctrl/⌘+V di mana saja.
        </p>
      </section>
    )

  const left = countdown(new Date(next.scheduled_at).getTime() - now.getTime())
  return (
    <section
      aria-label="Tayang berikutnya"
      className="bg-sunset-hero shadow-glow-strong animate-rise relative grid grid-cols-[88px_minmax(0,1fr)] gap-4 overflow-hidden rounded-3xl p-4 text-white sm:grid-cols-[128px_minmax(0,1fr)] sm:gap-5 sm:p-5"
    >
      <span
        aria-hidden
        className="absolute -right-16 -bottom-24 size-64 rounded-full bg-white/10"
      />
      <span aria-hidden className="absolute -top-20 right-24 size-40 rounded-full bg-white/5" />
      <button
        type="button"
        onClick={() => setOpen('preview')}
        aria-label="Lihat video berikutnya"
        className="relative aspect-[9/16] max-w-full self-start overflow-hidden rounded-2xl bg-black/30 shadow-xl ring-4 ring-white/25 transition-transform hover:scale-[1.03]"
      >
        {next.media.public_url && (
          <video
            src={next.media.public_url}
            preload="metadata"
            muted
            className="size-full object-cover"
          />
        )}
      </button>
      <div className="relative min-w-0 space-y-3">
        <p className="text-[11px] font-semibold tracking-[0.12em] uppercase opacity-85">
          Tayang berikutnya
        </p>
        <p className="font-display flex flex-wrap items-baseline gap-x-2 leading-none font-extrabold tracking-tight tabular-nums">
          {left.map((part) => (
            <span key={part.unit}>
              <span className="text-5xl sm:text-6xl">{part.value}</span>
              <span className="ml-1 text-lg opacity-80 sm:text-xl">{part.unit}</span>
            </span>
          ))}
        </p>
        <p className="line-clamp-2 text-[14px] opacity-95">
          {formatWIB(next.scheduled_at)} · {next.caption || 'Tanpa caption'}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {group.map((t) => (
            <span
              key={t.id}
              className="inline-flex items-center gap-2.5 rounded-full border border-white/30 bg-white/15 py-1 pr-3 pl-1 text-[12px] font-medium backdrop-blur"
            >
              <AccountAvatar account={t.account} className="size-5" />
              {t.account.label}
              {t.yt_kind === 'short' && ' · Shorts'}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => setOpen('preview')}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3 text-[13px] font-semibold text-neutral-900 transition hover:bg-white/90"
          >
            <Eye aria-hidden className="size-4" /> Lihat
          </button>
          <button
            type="button"
            onClick={() => setOpen('move')}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white/15 px-3 text-[13px] font-semibold transition hover:bg-white/25"
          >
            <CalendarClock aria-hidden className="size-4" /> Ubah jadwal
          </button>
        </div>
      </div>
      <PreviewDialog
        target={next}
        open={open === 'preview'}
        onOpenChange={(o) => !o && setOpen(null)}
      />
      <RescheduleDialog
        targets={group}
        open={open === 'move'}
        onOpenChange={(o) => !o && setOpen(null)}
      />
    </section>
  )
}
