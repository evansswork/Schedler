import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, ImagePlus, ListPlus, Plus, Tags, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api, type Account, type PostOptions } from '@/lib/api'
import { pageHref } from '@/app/route'
import { queryKeys } from '@/lib/queryKeys'
import { cn } from '@/lib/utils'

type Playlist = { id: string; title: string; privacy: string }

type Props = {
  value: PostOptions
  set: (patch: PostOptions) => void
  /** The YouTube channels this post goes to; playlists are per channel. */
  accounts: Account[]
}

function PlaylistPicker({
  account,
  chosen,
  onChange,
}: {
  account: Account
  chosen: string[]
  onChange: (ids: string[]) => void
}) {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const playlists = useQuery({
    queryKey: queryKeys.ytPlaylists(account.id),
    queryFn: () => api<Playlist[]>(`/youtube/playlists/${account.id}`),
    staleTime: 5 * 60_000,
  })
  const create = useMutation({
    mutationFn: () =>
      api<Playlist>(`/youtube/playlists/${account.id}`, {
        method: 'POST',
        json: { title: title.trim(), privacy: 'public' },
      }),
    onSuccess: (p) => {
      setTitle('')
      onChange([...chosen, p.id])
      toast.success(`Playlist "${p.title}" dibuat.`)
      void queryClient.invalidateQueries({ queryKey: queryKeys.ytPlaylists(account.id) })
    },
    onError: (err) => toast.error(err.message),
  })
  const toggle = (id: string) =>
    onChange(chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id])

  return (
    <div className="space-y-1.5">
      <p className="text-muted-foreground text-[12px]">
        {account.yt_channel_title ?? account.label}
      </p>
      {playlists.isPending && <p className="text-muted-foreground text-[12px]">Memuat playlist…</p>}
      {playlists.isError && (
        <p className="text-destructive text-[12px]">{playlists.error.message}</p>
      )}
      {playlists.data && (
        <div className="flex flex-wrap gap-1.5">
          {playlists.data.map((p) => {
            const on = chosen.includes(p.id)
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(p.id)}
                className={cn(
                  'flex h-8 max-w-full items-center gap-1 rounded-full border px-3 text-[13px] transition-all',
                  on
                    ? 'bg-sunset shadow-glow border-transparent text-white'
                    : 'bg-card hover:border-primary/50 text-muted-foreground hover:text-foreground',
                )}
              >
                {on && <Check aria-hidden className="size-3.5 shrink-0" />}
                <span className="truncate">{p.title}</span>
              </button>
            )
          })}
          {playlists.data.length === 0 && (
            <p className="text-muted-foreground text-[12px]">Belum ada playlist di channel ini.</p>
          )}
        </div>
      )}
      <form
        className="flex gap-1.5"
        onSubmit={(e) => {
          e.preventDefault()
          if (title.trim()) create.mutate()
        }}
      >
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={150}
          placeholder="Nama playlist baru"
          aria-label={`Playlist baru di ${account.label}`}
          className="h-8"
        />
        <Button
          type="submit"
          variant="outline"
          size="sm"
          disabled={!title.trim() || create.isPending}
        >
          <Plus aria-hidden /> Buat
        </Button>
      </form>
    </div>
  )
}

function ThumbnailPicker({
  id,
  onChange,
}: {
  id: string | null | undefined
  onChange: (id: string | null) => void
}) {
  const upload = useMutation({
    mutationFn: (file: File) => {
      const form = new FormData()
      form.append('file', file)
      return api<{ id: string }>('/youtube/thumbnails', { method: 'POST', form })
    },
    onSuccess: (r) => onChange(r.id),
    onError: (err) => toast.error(err.message),
  })
  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-1.5 text-[13px] font-medium">
        <ImagePlus aria-hidden className="size-3.5" /> Thumbnail custom
      </p>
      <div className="flex items-center gap-3">
        {id ? (
          <div className="relative">
            <img
              src={`/api/v1/youtube/thumbnails/${id}`}
              alt="Thumbnail terpilih"
              className="aspect-video w-32 rounded-lg object-cover ring-2 ring-white/10"
            />
            <button
              type="button"
              onClick={() => onChange(null)}
              aria-label="Hapus thumbnail"
              className="bg-background/90 absolute -top-2 -right-2 grid size-6 place-items-center rounded-full border"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </div>
        ) : (
          <label className="hover:border-primary/50 bg-card text-muted-foreground flex aspect-video w-32 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-[12px]">
            <ImagePlus aria-hidden className="size-4" />
            {upload.isPending ? 'Mengunggah…' : 'Pilih gambar'}
            <input
              type="file"
              accept="image/jpeg,image/png"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) upload.mutate(file)
                e.target.value = ''
              }}
            />
          </label>
        )}
        <p className="text-muted-foreground flex-1 text-[12px]">
          JPG atau PNG, maks 2 MB, idealnya 1280×720. Shorts di feed biasanya tetap pakai frame
          video.
        </p>
      </div>
    </div>
  )
}

/** Tags, playlists and a custom thumbnail: set through the YouTube API once the video is live. */
export function YouTubeApiOptions({ value, set, accounts }: Props) {
  const connected = accounts.filter((a) => a.yt_channel_title)
  const playlists = value.playlists ?? {}
  return (
    <section className="space-y-4 border-t pt-4">
      <div>
        <p className="text-[13px] font-semibold">Lewat YouTube API</p>
        <p className="text-muted-foreground text-[12px]">
          Dipasang otomatis beberapa menit setelah video tayang.
        </p>
      </div>
      <label className="block space-y-1.5">
        <span className="flex items-center gap-1.5 text-[13px] font-medium">
          <Tags aria-hidden className="size-3.5" /> Tag
        </span>
        <Input
          key={(value.tags ?? []).join(',')}
          defaultValue={(value.tags ?? []).join(', ')}
          onBlur={(e) => {
            const tags = e.target.value
              .split(',')
              .map((t) => t.trim().replace(/^#/, ''))
              .filter(Boolean)
            set({ tags: tags.length ? tags : null })
          }}
          placeholder="parfum, review parfum, wangi tahan lama"
          className="h-9"
        />
      </label>
      <div className="space-y-2">
        <p className="flex items-center gap-1.5 text-[13px] font-medium">
          <ListPlus aria-hidden className="size-3.5" /> Playlist
        </p>
        {connected.map((a) => (
          <PlaylistPicker
            key={a.id}
            account={a}
            chosen={playlists[a.id] ?? []}
            onChange={(ids) => set({ playlists: { ...playlists, [a.id]: ids } })}
          />
        ))}
        {connected.length < accounts.length && (
          <p className="border-primary/30 bg-primary/5 rounded-lg border border-dashed px-3 py-2 text-[12px]">
            {accounts
              .filter((a) => !a.yt_channel_title)
              .map((a) => a.label)
              .join(', ')}{' '}
            belum tersambung ke YouTube API.{' '}
            <a
              href={pageHref('akun')}
              className="text-primary font-medium underline-offset-2 hover:underline"
            >
              Sambungkan di Akun & slot
            </a>
          </p>
        )}
      </div>
      <ThumbnailPicker id={value.thumbnailId} onChange={(id) => set({ thumbnailId: id })} />
    </section>
  )
}
