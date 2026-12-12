import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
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
import { queryKeys } from '@/lib/queryKeys'

import { AccountPicker } from './AccountPicker'
import {
  accountWarnings,
  apiOverrides,
  nextTimes,
  nowTimes,
  submitError,
  type ComposerValues,
} from './logic'
import type { ComposerPreset } from './context'
import { SchedulePicker } from './SchedulePicker'
import { SourceInput } from './SourceInput'
import { VideoRow } from './VideoRow'

const DRAFT_KEY = 'schedler.composer.draft'
const ACCOUNTS_KEY = 'schedler.composer.accounts'
const IN_PROGRESS = new Set(['pending', 'downloading', 'processing'])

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
  open: boolean
  onOpenChange: (open: boolean) => void
  accounts: Account[]
  preset: ComposerPreset | null
}

export function ComposerPanel({ open, onOpenChange, accounts, preset }: Props) {
  const queryClient = useQueryClient()
  const form = useForm<ComposerValues>({
    defaultValues: savedValues(),
  })
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'rows' })
  const rows = useWatch({ control: form.control, name: 'rows' })
  const accountIds = useWatch({ control: form.control, name: 'accountIds' })
  const mode = useWatch({ control: form.control, name: 'mode' })
  const [submitMessage, setSubmitMessage] = useState<string | null>(null)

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

  const presetTime = preset?.at ? toWibInput(new Date(preset.at)) : null
  const handled = useRef<ComposerPreset | null>(null) // StrictMode runs effects twice
  useEffect(() => {
    if (!open || !preset || handled.current === preset) return
    handled.current = preset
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
  }, [open, preset, form, append])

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
      localStorage.removeItem(DRAFT_KEY)
      void queryClient.invalidateQueries({ queryKey: queryKeys.allTargets })
      onOpenChange(false)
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
  const warnings = accountWarnings(accounts, accountIds, readyMedia)
  const summary =
    rows.length && accountIds.length
      ? `${rows.length} video siap dijadwalkan ke ${accountIds.length} akun`
      : 'Tambahkan video dan pilih akun tujuan.'

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-[480px]"
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            submit()
          }
        }}
      >
        <SheetHeader className="relative border-b px-4 py-4">
          <span aria-hidden className="bg-sunset absolute inset-x-0 top-0 h-1" />
          <SheetTitle className="font-display text-xl font-bold tracking-tight">
            Buat post
          </SheetTitle>
          <SheetDescription className="text-[13px]">
            {preset?.media
              ? 'Duplikat post: ubah caption, akun atau jadwalnya, lalu Jadwalkan.'
              : preset?.at
                ? `Isi slot ${formatWIB(preset.at)}. Tempel link TikTok atau upload MP4.`
                : 'Tempel link TikTok atau upload MP4, pilih akun dan waktunya.'}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-6 overflow-y-auto p-4">
          <SourceInput onAdded={addMedia} startWith={preset?.upload ? 'upload' : 'link'} />

          {fields.length > 0 && (
            <section aria-labelledby="videos-title" className="space-y-3">
              <h3 id="videos-title" className="text-muted-foreground text-[13px] font-medium">
                Video <span className="text-muted-foreground tabular-nums">({fields.length})</span>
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

        <SheetFooter className="border-t px-4 py-3">
          {submitMessage && (
            <p role="alert" className="text-destructive text-[13px]">
              {submitMessage}
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <p className="text-muted-foreground text-[13px]">{summary}</p>
            <Button size="lg" onClick={submit} disabled={schedule.isPending}>
              {schedule.isPending ? 'Mengirim…' : mode === 'now' ? 'Posting sekarang' : 'Jadwalkan'}
            </Button>
          </div>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
