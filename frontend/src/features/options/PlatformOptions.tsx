import { Baby, Eye, Film, Globe, Link2, Lock, MessageCircle, Sparkles, Users } from 'lucide-react'
import { useId, useRef, type ReactNode } from 'react'

import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { Account, Platform, PostOptions } from '@/lib/api'
import { cn } from '@/lib/utils'

import { YouTubeApiOptions } from './YouTubeApiOptions'

type Props = {
  platform: Platform
  value: PostOptions
  onChange: (next: PostOptions) => void
  /** Video to pick a cover frame from; omitted for account defaults. */
  video?: { url: string; durationS: number } | null
  /** YouTube channels the post goes to, for the YouTube API options (playlists). */
  ytAccounts?: Account[]
}

type Choice<T> = { value: T; label: string; icon?: ReactNode }

/** Big pill buttons; nothing is selected until the owner picks (no hidden defaults). */
function Segmented<T extends string | boolean>({
  label,
  hint,
  choices,
  value,
  onChange,
}: {
  label: string
  hint?: string
  choices: Choice<T>[]
  value: T | null | undefined
  onChange: (v: T) => void
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-[13px] font-medium">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {choices.map((c) => {
          const on = value === c.value
          return (
            <button
              key={String(c.value)}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(c.value)}
              className={cn(
                'flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-all [&_svg]:size-3.5',
                on
                  ? 'bg-sunset shadow-glow border-transparent text-white'
                  : 'bg-card hover:border-primary/50 text-muted-foreground hover:text-foreground',
              )}
            >
              {c.icon}
              {c.label}
            </button>
          )
        })}
      </div>
      {hint && <p className="text-muted-foreground text-[12px]">{hint}</p>}
    </fieldset>
  )
}

function Check({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  const id = useId()
  return (
    <div className="flex items-start gap-2.5">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-primary mt-0.5 size-4 shrink-0 cursor-pointer"
      />
      <label htmlFor={id} className="cursor-pointer text-[13px] leading-5">
        {label}
        {hint && <span className="text-muted-foreground block text-[12px]">{hint}</span>}
      </label>
    </div>
  )
}

function CoverPicker({
  video,
  offset,
  onChange,
}: {
  video: { url: string; durationS: number }
  offset: number | null | undefined
  onChange: (ms: number) => void
}) {
  const ref = useRef<HTMLVideoElement>(null)
  const ms = offset ?? 0
  const max = Math.max(0, Math.floor(video.durationS * 1000) - 100)
  return (
    <div className="space-y-1.5">
      <p className="text-[13px] font-medium">Cover video</p>
      <div className="flex items-center gap-3">
        <video
          ref={ref}
          src={`${video.url}#t=${ms / 1000}`}
          muted
          playsInline
          preload="metadata"
          className="bg-muted aspect-[9/16] w-16 shrink-0 rounded-lg object-cover ring-2 ring-white/10"
          aria-label="Frame cover"
        />
        <div className="flex-1 space-y-1">
          <input
            type="range"
            min={0}
            max={max}
            step={100}
            value={Math.min(ms, max)}
            onChange={(e) => {
              const next = Number(e.target.value)
              if (ref.current) ref.current.currentTime = next / 1000
              onChange(next)
            }}
            aria-label="Pilih detik untuk cover"
            className="accent-primary w-full"
          />
          <p className="text-muted-foreground text-[12px] tabular-nums">
            Detik {(ms / 1000).toFixed(1)} dari {video.durationS.toFixed(0)}
          </p>
        </div>
      </div>
    </div>
  )
}

/** Per-post platform options (Buffer metadata). Shared by the composer, edit dialog and accounts. */
export function PlatformOptions({ platform, value, onChange, video, ytAccounts = [] }: Props) {
  const set = (patch: PostOptions) => onChange({ ...value, ...patch })
  const cover = video && platform !== 'tiktok' && (
    <CoverPicker
      video={video}
      offset={value.thumbnailOffset}
      onChange={(ms) => set({ thumbnailOffset: ms })}
    />
  )
  const ai = (
    <Check
      label="Konten dibuat atau diubah dengan AI"
      hint="Platform menampilkan label AI di post."
      checked={value.isAiGenerated ?? false}
      onChange={(v) => set({ isAiGenerated: v })}
    />
  )

  if (platform === 'youtube')
    return (
      <div className="space-y-4">
        <Segmented
          label="Visibilitas"
          choices={[
            { value: 'public', label: 'Publik', icon: <Globe aria-hidden /> },
            { value: 'unlisted', label: 'Tidak publik', icon: <Link2 aria-hidden /> },
            { value: 'private', label: 'Pribadi', icon: <Lock aria-hidden /> },
          ]}
          value={value.privacy}
          onChange={(v) => set({ privacy: v })}
          hint={value.privacy ? undefined : 'Belum dipilih: YouTube memakai Publik.'}
        />
        <Segmented
          label="Konten anak (wajib di YouTube)"
          choices={[
            { value: false, label: 'Bukan untuk anak' },
            { value: true, label: 'Dibuat untuk anak', icon: <Baby aria-hidden /> },
          ]}
          value={value.madeForKids}
          onChange={(v) => set({ madeForKids: v })}
          hint={
            value.madeForKids == null
              ? 'Belum dipilih: dikirim sebagai "Bukan untuk anak".'
              : value.madeForKids
                ? 'Komentar, notifikasi dan iklan personal dimatikan YouTube.'
                : undefined
          }
        />
        <Segmented
          label="Lisensi"
          choices={[
            { value: 'youtube', label: 'Lisensi YouTube standar' },
            { value: 'creativeCommon', label: 'Creative Commons' },
          ]}
          value={value.license ?? 'youtube'}
          onChange={(v) => set({ license: v })}
        />
        <div className="space-y-2.5">
          <Check
            label="Kabari subscriber saat tayang"
            checked={value.notifySubscribers ?? true}
            onChange={(v) => set({ notifySubscribers: v })}
          />
          <Check
            label="Izinkan video disematkan di situs lain"
            checked={value.embeddable ?? true}
            onChange={(v) => set({ embeddable: v })}
          />
          {ai}
        </div>
        {cover}
        <YouTubeApiOptions value={value} set={set} accounts={ytAccounts} />
      </div>
    )

  if (platform === 'ig')
    return (
      <div className="space-y-4">
        <label className="block space-y-1.5">
          <span className="flex items-center gap-1.5 text-[13px] font-medium">
            <MessageCircle aria-hidden className="size-3.5" /> Komentar pertama
          </span>
          <Textarea
            value={value.firstComment ?? ''}
            onChange={(e) => set({ firstComment: e.target.value || null })}
            rows={2}
            maxLength={2200}
            placeholder="Misalnya hashtag atau link, diposting sebagai komentar"
          />
        </label>
        <label className="block space-y-1.5">
          <span className="flex items-center gap-1.5 text-[13px] font-medium">
            <Users aria-hidden className="size-3.5" /> Kolaborator (maks. 5)
          </span>
          <Input
            defaultValue={(value.collaborators ?? []).join(' ')}
            onBlur={(e) => {
              const names = e.target.value
                .split(/[\s,]+/)
                .map((n) => n.replace(/^@/, ''))
                .filter(Boolean)
              set({ collaborators: names.length ? names.slice(0, 5) : null })
            }}
            placeholder="@username, pisahkan dengan spasi"
            className="h-9"
          />
        </label>
        <Segmented
          label="Trial Reel"
          choices={[
            { value: 'off', label: 'Biasa' },
            {
              value: 'automatic',
              label: 'Trial, bagikan otomatis',
              icon: <Sparkles aria-hidden />,
            },
            { value: 'manual', label: 'Trial, aku yang putuskan', icon: <Eye aria-hidden /> },
          ]}
          value={value.trialReelGraduationStrategy ?? 'off'}
          onChange={(v) => set({ trialReelGraduationStrategy: v === 'off' ? null : v })}
          hint={
            value.trialReelGraduationStrategy
              ? 'Tayang dulu ke non-follower; follower baru melihat kalau dibagikan.'
              : undefined
          }
        />
        <div className="space-y-2.5">
          <Check
            label="Tampilkan juga di feed profil"
            checked={value.shouldShareToFeed ?? true}
            onChange={(v) => set({ shouldShareToFeed: v })}
          />
          {ai}
        </div>
        {cover}
      </div>
    )

  return (
    <div className="space-y-2.5">
      <Check
        label="Paid partnership"
        hint='TikTok menambah label "Paid partnership".'
        checked={value.isBrandedContent ?? false}
        onChange={(v) => set({ isBrandedContent: v })}
      />
      <Check
        label="Promosi bisnis sendiri"
        hint='TikTok menambah label "Promotional content".'
        checked={value.isBrandOrganic ?? false}
        onChange={(v) => set({ isBrandOrganic: v })}
      />
      {ai}
      <p className="text-muted-foreground flex items-center gap-1.5 text-[12px]">
        <Film aria-hidden className="size-3.5" /> Cover TikTok dipilih otomatis oleh TikTok.
      </p>
    </div>
  )
}
