import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { AccountAvatar } from '@/components/AccountAvatar'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { hashtagCount, IG_MAX_HASHTAGS, YT_TITLE_MAX } from '@/features/composer/logic'
import { PlatformOptions } from '@/features/options/PlatformOptions'
import { optionSummary } from '@/features/options/summary'
import { TemplatePicker } from '@/features/templates/TemplatePicker'
import { appendBlock } from '@/features/templates/useTemplates'
import { api, type PostOptions, type Target } from '@/lib/api'
import { formatWIB } from '@/lib/format'
import { queryKeys } from '@/lib/queryKeys'
import { cn } from '@/lib/utils'

import { RESCHEDULABLE } from './status'

const CAPTION_MAX = 2200
type Text = { caption: string; title: string; options: PostOptions }
const same = (a: PostOptions, b: PostOptions) => JSON.stringify(a) === JSON.stringify(b)
type Props = { target: Target; open: boolean; onOpenChange: (open: boolean) => void }

/** Edit a post's text on every account it goes to: YouTube title + description, IG and TikTok caption. */
export function PostEditDialog({ target, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-xl">
        {open && <EditForm target={target} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function EditForm({ target, onDone }: { target: Target; onDone: () => void }) {
  const siblings = useQuery({
    queryKey: ['targets', 'post', target.post_id],
    queryFn: () => api<Target[]>(`/targets?post_id=${encodeURIComponent(target.post_id)}`),
  })
  const editable = (siblings.data ?? []).filter((t) => RESCHEDULABLE.includes(t.status))
  if (siblings.isPending)
    return (
      <div aria-busy className="space-y-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-32" />
      </div>
    )
  if (!editable.length)
    return (
      <p className="text-muted-foreground">
        Post ini sudah diproses atau tayang, jadi nggak bisa diedit lagi.
      </p>
    )
  const start = editable.find((t) => t.id === target.id) ?? editable[0] ?? target
  return <Editor targets={editable} start={start} onDone={onDone} />
}

type EditorProps = { targets: Target[]; start: Target; onDone: () => void }

function Editor({ targets, start, onDone }: EditorProps) {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState(start.id)
  const [texts, setTexts] = useState<Record<string, Text>>(() =>
    Object.fromEntries(
      targets.map((t) => [t.id, { caption: t.caption, title: t.title ?? '', options: t.options }]),
    ),
  )
  const textOf = (id: string): Text => texts[id] ?? { caption: '', title: '', options: {} }
  const optionsChanged = (t: Target) => !same(textOf(t.id).options, t.options)
  const current = targets.find((t) => t.id === tab) ?? start
  const text = textOf(tab)
  const set = (patch: Partial<Text>) =>
    setTexts((old) => ({ ...old, [tab]: { ...text, ...patch } }))
  const changed = targets.filter(
    (t) =>
      textOf(t.id).caption !== t.caption ||
      textOf(t.id).title !== (t.title ?? '') ||
      optionsChanged(t),
  )
  const tooMany = targets.filter(
    (t) => t.account.platform === 'ig' && hashtagCount(textOf(t.id).caption) > IG_MAX_HASHTAGS,
  )
  const save = useMutation({
    mutationFn: async () => {
      for (const t of changed)
        await api<Target>(`/targets/${t.id}`, {
          method: 'PATCH',
          json: {
            caption: textOf(t.id).caption,
            ...(t.account.platform === 'youtube' && { title: textOf(t.id).title }),
            ...(optionsChanged(t) && { options: textOf(t.id).options }),
          },
        })
    },
    onSuccess: () => {
      toast.success(`Post diperbarui di ${changed.map((t) => t.account.label).join(', ')}.`)
      onDone()
    },
    onError: (err) => toast.error(err.message),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.allTargets }),
  })
  const youtube = current.account.platform === 'youtube'
  const tags = hashtagCount(text.caption)

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (changed.length && !tooMany.length) save.mutate()
      }}
    >
      <DialogHeader>
        <DialogTitle className="font-display text-xl font-bold">Edit post</DialogTitle>
        <DialogDescription>
          Tayang {formatWIB(current.scheduled_at)}. Tiap akun bisa punya teks sendiri.
          {changed.some((t) => t.status === 'sent_to_buffer') &&
            ' Post yang sudah di Buffer ditarik lalu dikirim ulang dengan perubahan ini.'}
        </DialogDescription>
      </DialogHeader>

      <div role="tablist" aria-label="Akun" className="flex flex-wrap gap-2">
        {targets.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === tab}
            onClick={() => setTab(t.id)}
            className={cn(
              'inline-flex h-10 items-center gap-2 rounded-full border pr-3 pl-1 text-[13px] font-medium transition-colors',
              t.id === tab
                ? 'border-primary bg-primary/10'
                : 'text-muted-foreground hover:bg-accent',
            )}
          >
            <AccountAvatar account={t.account} className="size-8" />
            {t.account.label}
            {changed.includes(t) && (
              <span aria-label="diubah" className="bg-primary size-1.5 rounded-full" />
            )}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="space-y-3">
        {youtube && (
          <div className="space-y-1.5">
            <Label htmlFor="edit-title">Judul YouTube</Label>
            <Input
              id="edit-title"
              value={text.title}
              maxLength={YT_TITLE_MAX}
              placeholder="Kosong = baris pertama deskripsi"
              onChange={(e) => set({ title: e.target.value })}
              className="h-10"
            />
            <p className="text-muted-foreground text-right text-[12px] tabular-nums">
              {text.title.length}/{YT_TITLE_MAX}
            </p>
          </div>
        )}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="edit-caption">{youtube ? 'Deskripsi' : 'Caption'}</Label>
            <TemplatePicker
              text={text.caption}
              onInsert={(b) => set({ caption: appendBlock(text.caption, b) })}
            />
          </div>
          <Textarea
            id="edit-caption"
            value={text.caption}
            maxLength={CAPTION_MAX}
            rows={7}
            onChange={(e) => set({ caption: e.target.value })}
            aria-invalid={tooMany.includes(current)}
          />
          <p className="text-muted-foreground flex justify-between gap-2 text-[12px] tabular-nums">
            <span className={cn(tooMany.includes(current) && 'text-destructive')}>
              {current.account.platform === 'ig' && `${tags}/${IG_MAX_HASHTAGS} hashtag`}
            </span>
            <span>
              {text.caption.length}/{CAPTION_MAX.toLocaleString('id-ID')}
            </span>
          </p>
        </div>
        <details className="bg-muted/40 rounded-xl border open:pb-3">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-[13px] font-medium [&::-webkit-details-marker]:hidden">
            <SlidersHorizontal aria-hidden className="text-primary size-4" />
            Opsi {current.account.label}
            <span className="text-muted-foreground ml-auto truncate text-[12px] font-normal">
              {optionSummary(current.account.platform, text.options)}
            </span>
          </summary>
          <div className="px-3 pt-1">
            <PlatformOptions
              key={tab}
              platform={current.account.platform}
              value={text.options}
              onChange={(options) => set({ options })}
              ytAccounts={[current.account]}
              video={
                current.media.public_url && current.media.duration_s
                  ? { url: current.media.public_url, durationS: current.media.duration_s }
                  : null
              }
            />
          </div>
        </details>
        {targets.length > 1 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="text-muted-foreground"
            onClick={() =>
              setTexts((old) =>
                Object.fromEntries(
                  targets.map((t) => [t.id, { ...(old[t.id] ?? text), caption: text.caption }]),
                ),
              )
            }
          >
            <Copy aria-hidden /> Pakai {youtube ? 'deskripsi' : 'caption'} ini untuk semua akun
          </Button>
        )}
      </div>

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" size="lg">
            Batal
          </Button>
        </DialogClose>
        <Button
          type="submit"
          size="lg"
          disabled={!changed.length || tooMany.length > 0 || save.isPending}
        >
          {save.isPending
            ? 'Menyimpan…'
            : changed.length > 1
              ? `Simpan ${changed.length} akun`
              : 'Simpan'}
        </Button>
      </DialogFooter>
    </form>
  )
}
