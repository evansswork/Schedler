import { useMutation, useQuery } from '@tanstack/react-query'
import { Copy, Download, History, Link2, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { EmptyArt } from '@/components/EmptyArt'
import { Button } from '@/components/ui/button'
import { parseLinks } from '@/features/composer/logic'
import { StatusLine } from '@/features/composer/VideoRow'
import { api, type Media } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'

const KEY = 'schedler.downloads'
const MAX = 100 // GET /media takes at most 100 ids
const IN_PROGRESS = new Set(['pending', 'downloading', 'processing'])

function savedIds(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : []
  } catch {
    return []
  }
}

function store(ids: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids))
  } catch {
    // private window: the list just does not survive a reload
  }
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast.success('Caption disalin.')
  } catch {
    toast.error('Browser menolak menyalin. Salin caption-nya secara manual.')
  }
}

/** TikTok link → best-quality MP4 to save, plus the caption ready to copy. */
export function DownloadPage() {
  const [ids, setIds] = useState(savedIds)
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const update = (next: string[]) => {
    setIds(next)
    store(next)
  }

  const media = useQuery({
    queryKey: queryKeys.media(ids),
    queryFn: () => api<Media[]>(`/media?${new URLSearchParams(ids.map((id) => ['ids', id]))}`),
    enabled: ids.length > 0,
    refetchInterval: (q) => (q.state.data?.some((m) => IN_PROGRESS.has(m.status)) ? 3000 : false),
  })
  const restore = useMutation({
    mutationFn: () => api<Media[]>('/media/recent'),
    onSuccess: (recent) => {
      const back = recent.map((m) => m.id).filter((id) => !ids.includes(id))
      update([...ids, ...back].slice(0, MAX))
      toast.success(
        back.length ? `${back.length} video dipulihkan.` : 'Semua unduhan sudah ada di daftar.',
      )
    },
    onError: (err) => toast.error(err.message),
  })
  const restoreButton = (
    <Button
      variant="outline"
      size="sm"
      disabled={restore.isPending}
      onClick={() => restore.mutate()}
    >
      <History aria-hidden /> Pulihkan unduhan 3 hari terakhir
    </Button>
  )
  const add = useMutation({
    mutationFn: (urls: string[]) =>
      api<Media[]>('/media/links', { method: 'POST', json: { urls } }),
    onSuccess: (added) => {
      update(
        [...added.map((m) => m.id), ...ids.filter((id) => !added.some((m) => m.id === id))].slice(
          0,
          MAX,
        ),
      )
      setText('')
    },
    onError: (err) => toast.error(err.message),
  })

  function submit() {
    const { valid, invalid } = parseLinks(text)
    if (!valid.length) {
      setError(
        invalid.length ? `Ini bukan link video TikTok: ${invalid[0]}` : 'Tempel link TikTok dulu.',
      )
      return
    }
    setError(invalid.length ? `${invalid.length} baris dilewati karena bukan link TikTok.` : null)
    add.mutate(valid)
  }

  const byId = new Map((media.data ?? []).map((m) => [m.id, m]))
  const items = ids.map((id) => byId.get(id)).filter((m) => m !== undefined)

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="mx-auto max-w-3xl space-y-1.5">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
          className="border-input bg-card focus-within:border-primary shadow-card flex flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed p-2 pl-4 transition-colors focus-within:border-solid sm:flex-nowrap"
        >
          <Link2 aria-hidden className="text-muted-foreground size-5 shrink-0" />
          <label htmlFor="download-links" className="sr-only">
            Link TikTok
          </label>
          <input
            id="download-links"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tempel link TikTok kamu di sini…"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'download-error' : undefined}
            className="placeholder:text-muted-foreground h-10 min-w-0 flex-1 bg-transparent text-[15px] outline-none"
          />
          <Button
            type="submit"
            size="lg"
            className="h-10 w-full rounded-xl sm:w-auto"
            disabled={add.isPending}
          >
            <Download aria-hidden /> Unduh MP4
          </Button>
        </form>
        {error && (
          <p id="download-error" className="text-destructive px-1 text-[13px]">
            {error}
          </p>
        )}
        <p className="text-muted-foreground px-1 text-[13px]">
          Kualitas tertinggi dari TikTok (sampai 1080p), tanpa watermark. File disimpan 3 hari.
        </p>
      </div>

      {ids.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <EmptyArt />
          <p className="text-muted-foreground text-[15px]">
            Belum ada unduhan. Tempel link TikTok di atas.
          </p>
          {restoreButton}
        </div>
      ) : (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-muted-foreground text-[13px] font-medium tabular-nums">
              {ids.length} video
            </h2>
            <div className="flex flex-wrap justify-end gap-2">
              {restoreButton}
              <Button variant="ghost" size="sm" onClick={() => update([])}>
                Hapus semua dari daftar
              </Button>
            </div>
          </div>
          <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {items.map((m) => (
              <DownloadItem
                key={m.id}
                media={m}
                onRemove={() => update(ids.filter((id) => id !== m.id))}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function DownloadItem({ media: m, onRemove }: { media: Media; onRemove: () => void }) {
  const caption = m.source_caption ?? ''
  const name = `tiktok-${m.source_url?.match(/video\/(\d+)/)?.[1] ?? m.id}.mp4`
  return (
    <li className="bg-card shadow-card animate-rise flex gap-4 rounded-2xl border p-3 sm:p-4">
      {m.public_url ? (
        <video
          src={m.public_url}
          controls
          playsInline
          preload="metadata"
          className="bg-muted aspect-[9/16] w-28 shrink-0 rounded-xl object-cover sm:w-36"
          aria-label="Pratinjau video"
        />
      ) : (
        <div className="bg-muted aspect-[9/16] w-28 shrink-0 animate-pulse rounded-xl sm:w-36" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-start gap-2">
          <div className="text-muted-foreground min-w-0 flex-1 space-y-1 text-[13px]">
            <StatusLine media={m} />
            {m.width && m.height && (
              <p className="tabular-nums">
                {m.width}×{m.height}
              </p>
            )}
          </div>
          <Button variant="ghost" size="icon-lg" aria-label="Hapus dari daftar" onClick={onRemove}>
            <X aria-hidden />
          </Button>
        </div>
        {m.status === 'ready' && (
          <>
            <p className="bg-muted/60 max-h-32 overflow-y-auto rounded-xl p-3 text-[13px] leading-5 whitespace-pre-wrap">
              {caption || <span className="text-muted-foreground">Video ini tanpa caption.</span>}
            </p>
            <div className="mt-auto flex flex-wrap gap-2">
              {m.public_url && (
                <Button asChild size="lg">
                  <a href={m.public_url} download={name}>
                    <Download aria-hidden /> Simpan MP4
                  </a>
                </Button>
              )}
              {caption && (
                <Button variant="outline" size="lg" onClick={() => void copy(caption)}>
                  <Copy aria-hidden /> Salin caption
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </li>
  )
}
