import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  api,
  type Account,
  type Media,
  type Platform,
  type PostBatch,
  type PostOptions,
  type Target,
} from '@/lib/api'
import { formatWIB, fromWibInput, toWibInput } from '@/lib/format'
import { cn } from '@/lib/utils'
import { queryKeys } from '@/lib/queryKeys'

import { AccountPicker } from './AccountPicker'
import {
  accountWarnings,
  apiOverrides,
  nextTimes,
  nowTimes,
  submitError,
  youtubeDayWarnings,
  type ComposerValues,
} from './logic'
import type { ComposerPreset } from './context'
import { SchedulePicker } from './SchedulePicker'
import { QueueColumn } from './QueueColumn'
import { SourceInput } from './SourceInput'
import { VideoLibrary } from './VideoLibrary'
import { VideoRow } from './VideoRow'

const DRAFT_KEY = 'schedler.composer.draft'
const ACCOUNTS_KEY = 'schedler.composer.accounts'
const IN_PROGRESS = new Set(['pending', 'downloading', 'processing'])
// Posts that use up a day of Buffer's YouTube cap (failed and cancelled ones do not).
const COUNTED = [
  'waiting_media',
  'queued_local',
  'sent_to_buffer',
  'publishing',
  'published',
  'manual_required',
] as const

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback // storage blocked or corrupted draft: start fresh
  }
}

function emptyValues(): ComposerValues {
  return { rows: [], accountIds: readJson<string[]>(ACCOUNTS_KEY, []), mode: 'now' }
}

function savedValues(): ComposerValues {
  // Drafts saved before schedule modes existed have no `mode`.
  return { ...emptyValues(), ...readJson<Partial<ComposerValues>>(DRAFT_KEY, {}) }
}

type Props = {
  accounts: Account[]
  preset: ComposerPreset | null
  onPresetUsed: () => void
}
type Column = 'video' | 'post' | 'antrian'

/** Buat post: video library | the post being made | what is already queued (DESIGN §5). */
export function ComposePage({ accounts, preset, onPresetUsed }: Props) {
  const queryClient = useQueryClient()
  const form = useForm<ComposerValues>({
    defaultValues: savedValues(),
  })
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'rows' })
  const rows = useWatch({ control: form.control, name: 'rows' })
  const accountIds = useWatch({ control: form.control, name: 'accountIds' })
  const mode = useWatch({ control: form.control, name: 'mode' })
  const [submitMessage, setSubmitMessage] = useState<string | null>(null)
  const [column, setColumn] = useState<Column>('post') // phones show one column at a time

  const mediaIds = rows.map((r) => r.mediaId)
  const mediaQuery = useQuery({
    queryKey: queryKeys.media(mediaIds),
    queryFn: () => api<Media[]>(`/media?${new URLSearchParams(mediaIds.map((id) => ['ids', id]))}`),
    enabled: mediaIds.length > 0,
    refetchInterval: (q) => (q.state.data?.some((m) => IN_PROGRESS.has(m.status)) ? 3000 : false),
  })
  const media = useMemo(
    () => new Map((mediaQuery.data ?? []).map((m) => [m.id, m])),
    [mediaQuery.data],
  )

  // Autosave so closing the panel or reloading never loses work.
  useEffect(() => {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ rows, accountIds, mode }))
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accountIds))
  }, [rows, accountIds, mode])

  // A saved draft can hold ids of accounts that no longer exist (e.g. after moving servers):
  // drop them, or every submit is refused.
  useEffect(() => {
    if (!accounts.length) return
    const known = accountIds.filter((id) => accounts.some((a) => a.id === id))
    if (known.length !== accountIds.length) form.setValue('accountIds', known)
  }, [accounts, accountIds, form])

  // The preset is handed over once; keep it here for the hint and the "Isi slot" time.
  const [active, setActive] = useState<ComposerPreset | null>(null)
  const presetTime = active?.at ? toWibInput(new Date(active.at)) : null
  const handled = useRef<ComposerPreset | null>(null) // StrictMode runs effects twice
  useEffect(() => {
    if (!preset || handled.current === preset) return
    handled.current = preset
    setActive(preset)
    if (preset.accountIds) form.setValue('accountIds', preset.accountIds)
    const at = preset.at ? toWibInput(new Date(preset.at)) : null
    if (at) form.setValue('mode', 'exact')
    else if (preset.media) form.setValue('mode', 'slot')
    const known = new Set(form.getValues('rows').map((r) => r.mediaId))
    const added = (preset.added ?? []).filter((m) => !known.has(m.id))
    const times = nextTimes(added.length, new Date(), form.getValues('rows').at(-1)?.time)
    added.forEach((m, i) =>
      append({
        mediaId: m.id,
        caption: m.source_caption ?? '',
        time: times[i] ?? '',
        captionTouched: false,
      }),
    )
    const current = form.getValues('rows')
    if (preset.media && !current.some((r) => r.mediaId === preset.media?.id)) {
      append({
        mediaId: preset.media.id,
        caption: preset.caption ?? '',
        time: at ?? nextTimes(1, new Date(), current.at(-1)?.time)[0] ?? '',
        captionTouched: true,
        overrides: preset.title ? { youtube: { title: preset.title } } : undefined,
      })
    } else if (at && current.length) form.setValue('rows.0.time', at)
    onPresetUsed()
  }, [preset, form, append, onPresetUsed])

  // Prefill each caption from TikTok once it is known, unless the owner already typed one.
  useEffect(() => {
    rows.forEach((row, i) => {
      const caption = media.get(row.mediaId)?.source_caption
      if (caption && !row.captionTouched && !row.caption) {
        form.setValue(`rows.${i}.caption`, caption)
      }
    })
  }, [media, rows, form])

  function addMedia(added: Media[]) {
    const known = new Set(mediaIds)
    const fresh = added.filter((m) => !known.has(m.id))
    // The first video of an "Isi slot" composer takes that slot; the rest follow hourly.
    const times =
      presetTime && rows.length === 0
        ? [presetTime, ...nextTimes(fresh.length - 1, new Date(), presetTime)]
        : nextTimes(fresh.length, new Date(), rows.at(-1)?.time)
    append(
      fresh.map((m, i) => ({
        mediaId: m.id,
        caption: m.source_caption ?? '',
        time: times[i] ?? '',
        captionTouched: false,
      })),
    )
    setSubmitMessage(null)
    void queryClient.invalidateQueries({ queryKey: queryKeys.mediaLibrary })
  }

  function toggleMedia(m: Media) {
    const i = mediaIds.indexOf(m.id)
    if (i >= 0) remove(i)
    else addMedia([m])
  }

  const schedule = useMutation({
    mutationFn: (batch: PostBatch) => api<Target[]>('/posts', { method: 'POST', json: batch }),
    onSuccess: () => {
      toast.success(
        mode === 'now'
          ? `Beres! ${rows.length} video dikirim dalam beberapa menit.`
          : `Beres! ${rows.length} video terjadwal.`,
      )
      form.reset(emptyValues())
      setActive(null)
      localStorage.removeItem(DRAFT_KEY)
      void queryClient.invalidateQueries({ queryKey: queryKeys.allTargets })
      void queryClient.invalidateQueries({ queryKey: queryKeys.mediaLibrary })
    },
    onError: (err) => setSubmitMessage(err.message),
  })

  function submit() {
    const values = form.getValues()
    const problem = submitError(values, media, new Date())
    setSubmitMessage(problem)
    if (problem || schedule.isPending) return
    const soon = nowTimes(values.rows.length, new Date())
    schedule.mutate({
      account_ids: values.accountIds,
      schedule_mode: values.mode === 'now' ? 'exact' : values.mode,
      items: values.rows.map((r, i) => ({
        media_id: r.mediaId,
        caption: r.caption,
        scheduled_at:
          values.mode === 'exact' ? fromWibInput(r.time) : values.mode === 'now' ? soon[i] : null,
        overrides: apiOverrides(r),
      })),
    })
  }

  const readyMedia = [...media.values()].filter((m) => m.status === 'ready')
  const platforms = [
    ...new Set(accounts.filter((a) => accountIds.includes(a.id)).map((a) => a.platform)),
  ]
  // Per platform, the options of the first selected account show until the owner changes them.
  const defaults: Partial<Record<Platform, PostOptions>> = Object.fromEntries(
    accounts
      .filter((a) => accountIds.includes(a.id))
      .reverse()
      .map((a) => [a.platform, a.post_options]),
  )
  // Playlists are per channel: show every selected channel's default playlists.
  const ytAccounts = accounts.filter((a) => accountIds.includes(a.id) && a.platform === 'youtube')
  if (defaults.youtube)
    defaults.youtube = {
      ...defaults.youtube,
      playlists: Object.assign({}, ...ytAccounts.map((a) => a.post_options.playlists ?? {})),
    }
  const ytBuffer = accounts.some(
    (a) => accountIds.includes(a.id) && a.platform === 'youtube' && a.route === 'buffer',
  )
  const today = fromWibInput(`${toWibInput(new Date()).slice(0, 10)}T00:00`)
  const sameDay = useQuery({
    queryKey: [...queryKeys.allTargets, 'since', today],
    queryFn: () =>
      api<Target[]>(
        `/targets?${new URLSearchParams([...COUNTED.map((s) => ['status', s]), ['start', today]])}`,
      ),
    enabled: ytBuffer && mode !== 'slot', // slot mode: the server already skips full days
  })
  const planned =
    mode === 'exact'
      ? rows.filter((r) => r.time).map((r) => fromWibInput(r.time))
      : mode === 'now'
        ? rows.map(() => new Date().toISOString())
        : []
  const warnings = accountWarnings(accounts, accountIds, readyMedia)
  const dayWarnings = youtubeDayWarnings(accounts, accountIds, sameDay.data ?? [], planned)
  const summary =
    rows.length && accountIds.length
      ? `${rows.length} video siap dijadwalkan ke ${accountIds.length} akun`
      : 'Tambahkan video dan pilih akun tujuan.'

  const columns: [Column, string][] = [
    ['video', 'Video'],
    ['post', `Post${rows.length ? ` (${rows.length})` : ''}`],
    ['antrian', 'Antrian'],
  ]
  const hiddenOnPhone = (c: Column) => cn(column !== c && 'hidden', 'lg:block')

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Kolom" className="bg-muted flex rounded-xl p-1 lg:hidden">
        {columns.map(([c, label]) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={column === c}
            onClick={() => setColumn(c)}
            className={cn(
              'h-9 flex-1 rounded-lg text-[13px] font-medium transition-colors',
              column === c ? 'bg-background shadow-sm' : 'text-muted-foreground',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] min-[87.5rem]:grid-cols-[minmax(0,340px)_minmax(0,1fr)_minmax(0,320px)]">
        <div
          className={cn(
            hiddenOnPhone('video'),
            'lg:sticky lg:top-20 lg:max-h-[calc(100svh-6rem)] lg:overflow-y-auto lg:pr-1',
          )}
        >
          <VideoLibrary
            selected={mediaIds}
            onToggle={toggleMedia}
            onDeleted={(id) => mediaIds.includes(id) && remove(mediaIds.indexOf(id))}
          />
        </div>

        <section
          aria-label="Post baru"
          className={cn(hiddenOnPhone('post'), 'bg-card shadow-card relative rounded-2xl border')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              submit()
            }
          }}
        >
          <span aria-hidden className="bg-sunset absolute inset-x-0 top-0 h-1 rounded-t-2xl" />
          <div className="space-y-6 p-4 sm:p-5">
            <p className="text-muted-foreground text-[13px]">
              {active?.media
                ? 'Duplikat post: ubah caption, akun atau jadwalnya, lalu Jadwalkan.'
                : active?.at
                  ? `Isi slot ${formatWIB(active.at)}: pilih video di kiri.`
                  : 'Pilih video di kiri, atau tempel link TikTok / upload MP4 baru.'}
            </p>
            <SourceInput
              key={active?.upload ? 'upload' : 'link'}
              onAdded={addMedia}
              startWith={active?.upload ? 'upload' : 'link'}
            />

            {fields.length > 0 && (
              <section aria-labelledby="videos-title" className="space-y-3">
                <h3 id="videos-title" className="text-muted-foreground text-[13px] font-medium">
                  Video <span className="tabular-nums">({fields.length})</span>
                </h3>
                <ul className="space-y-3">
                  {fields.map((field, i) => (
                    <VideoRow
                      key={field.id}
                      index={i}
                      media={media.get(field.mediaId)}
                      row={rows[i] ?? field}
                      platforms={platforms}
                      defaults={defaults}
                      ytAccounts={ytAccounts}
                      time={mode === 'exact' ? (rows[i]?.time ?? '') : null}
                      onCaption={(v) => {
                        form.setValue(`rows.${i}.caption`, v)
                        form.setValue(`rows.${i}.captionTouched`, true)
                      }}
                      onOverride={(platform, patch) =>
                        form.setValue(`rows.${i}.overrides`, {
                          ...rows[i]?.overrides,
                          [platform]: { ...rows[i]?.overrides?.[platform], ...patch },
                        })
                      }
                      onTime={(v) => form.setValue(`rows.${i}.time`, v)}
                      onRemove={() => remove(i)}
                    />
                  ))}
                </ul>
              </section>
            )}

            <AccountPicker
              accounts={accounts}
              selected={accountIds}
              onChange={(ids) => form.setValue('accountIds', ids)}
              warnings={warnings}
            />

            <SchedulePicker
              mode={mode}
              onMode={(m) => form.setValue('mode', m)}
              accounts={accounts}
              accountIds={accountIds}
              count={rows.length}
            />
          </div>

          <div className="bg-card/95 sticky bottom-16 space-y-2 rounded-b-2xl border-t px-4 py-3 backdrop-blur sm:px-5 lg:bottom-0">
            {submitMessage && (
              <p role="alert" className="text-destructive text-[13px]">
                {submitMessage}
              </p>
            )}
            {dayWarnings.map((w) => (
              <p key={w} className="text-status-waiting text-[13px]">
                {w}
              </p>
            ))}
            <div className="flex items-center justify-between gap-3">
              <p className="text-muted-foreground text-[13px]">{summary}</p>
              <Button size="lg" onClick={submit} disabled={schedule.isPending}>
                {schedule.isPending
                  ? 'Mengirim…'
                  : mode === 'now'
                    ? dayWarnings.length
                      ? 'Tetap posting sekarang'
                      : 'Posting sekarang'
                    : dayWarnings.length
                      ? 'Tetap jadwalkan'
                      : 'Jadwalkan'}
              </Button>
            </div>
          </div>
        </section>

        <div
          className={cn(
            hiddenOnPhone('antrian'),
            'lg:col-span-2 min-[87.5rem]:sticky min-[87.5rem]:top-20 min-[87.5rem]:col-span-1 min-[87.5rem]:max-h-[calc(100svh-6rem)] min-[87.5rem]:overflow-y-auto',
          )}
        >
          <QueueColumn accounts={accounts} accountIds={accountIds} />
        </div>
      </div>
    </div>
  )
}
