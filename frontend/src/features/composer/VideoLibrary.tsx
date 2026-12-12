import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Download, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { pageHref } from '@/app/route'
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
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import type { components } from '@/lib/api-types'
import { formatDuration } from '@/lib/format'
import { queryKeys } from '@/lib/queryKeys'
import { cn } from '@/lib/utils'

export type LibraryItem = components['schemas']['LibraryItem']

const PAGE = 24
const BUSY = new Set(['pending', 'downloading', 'processing'])

type Props = {
  selected: string[]
  onToggle: (item: LibraryItem) => void
  onDeleted: (id: string) => void
}

/** Videos already on the server: click to add to (or remove from) the post. */
export function VideoLibrary({ selected, onToggle, onDeleted }: Props) {
  const queryClient = useQueryClient()
  const [unposted, setUnposted] = useState(false)
  const [shown, setShown] = useState(PAGE)
  const [doomed, setDoomed] = useState<LibraryItem | null>(null)
  const remove = useMutation({
    mutationFn: (m: LibraryItem) => api<undefined>(`/media/${m.id}`, { method: 'DELETE' }),
    onSuccess: (_, m) => {
      toast.success('Video dihapus.')
      onDeleted(m.id)
      setDoomed(null)
      void queryClient.invalidateQueries({ queryKey: queryKeys.mediaLibrary })
    },
    onError: (err) => toast.error(err.message),
  })
  const library = useQuery({
    queryKey: queryKeys.mediaLibrary,
    queryFn: () => api<LibraryItem[]>('/media/library'),
    refetchInterval: (q) => (q.state.data?.some((m) => BUSY.has(m.status)) ? 4000 : false),
  })
  const items = (library.data ?? []).filter((m) => !unposted || m.posts === 0)

  return (
    <section aria-labelledby="library-title" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 id="library-title" className="font-display text-lg font-bold tracking-tight">
          Video
        </h2>
        <div className="bg-muted flex rounded-full p-0.5 text-[12px]">
          {(
            [
              [false, 'Semua'],
              [true, 'Belum dipost'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={unposted === value}
              onClick={() => setUnposted(value)}
              className={cn(
                'rounded-full px-2.5 py-1 font-medium transition-colors',
                unposted === value
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {library.isPending && (
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="aspect-[9/16] rounded-xl" />
          ))}
        </div>
      )}
      {library.isError && <p className="text-destructive text-[13px]">{library.error.message}</p>}
      {library.data && items.length === 0 && (
        <div className="text-muted-foreground space-y-2 rounded-xl border border-dashed p-4 text-[13px]">
          <p>{unposted ? 'Semua video sudah pernah dipost.' : 'Belum ada video di server.'}</p>
          <a
            href={pageHref('unduh')}
            className="text-primary inline-flex items-center gap-1 font-medium"
          >
            <Download aria-hidden className="size-3.5" /> Unduh dari TikTok
          </a>
        </div>
      )}

      <ul className="grid grid-cols-3 gap-2">
        {items.slice(0, shown).map((m) => {
          const on = selected.includes(m.id)
          return (
            <li key={m.id} className="group/tile relative">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onToggle(m)}
                title={m.source_caption ?? 'Upload MP4'}
                className={cn(
                  'group bg-muted relative block aspect-[9/16] w-full overflow-hidden rounded-xl ring-2 transition-all',
                  on ? 'ring-primary shadow-glow' : 'ring-transparent hover:ring-white/20',
                )}
              >
                {m.public_url ? (
                  <video
                    src={`${m.public_url}#t=0.5`}
                    muted
                    playsInline
                    preload="metadata"
                    className="size-full object-cover"
                    aria-hidden
                  />
                ) : (
                  <span className="text-muted-foreground absolute inset-0 grid place-items-center text-[11px]">
                    {BUSY.has(m.status) ? `${m.progress_pct}%` : 'Diproses'}
                  </span>
                )}
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-1.5 pt-6 text-left text-[11px] leading-tight text-white">
                  <span className="line-clamp-2 pr-7 lg:pr-0">
                    {m.source_caption || 'Upload MP4'}
                  </span>
                </span>
                {m.duration_s != null && (
                  <span className="absolute top-1.5 left-1.5 rounded bg-black/60 px-1 text-[10px] text-white tabular-nums">
                    {formatDuration(m.duration_s)}
                  </span>
                )}
                {m.posts > 0 && !on && (
                  <span className="absolute top-1.5 right-1.5 rounded-full bg-black/60 px-1.5 text-[10px] font-medium text-white">
                    Dipost {m.posts}×
                  </span>
                )}
                {on && (
                  <span className="bg-sunset absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full text-white">
                    <Check aria-hidden className="size-3.5" />
                  </span>
                )}
                <span className="sr-only">{on ? 'Dipilih' : 'Pilih video ini'}</span>
              </button>
              <button
                type="button"
                onClick={() => setDoomed(m)}
                aria-label="Hapus video ini"
                title="Hapus video"
                className="absolute right-1.5 bottom-1.5 grid size-7 place-items-center rounded-full bg-black/60 text-white opacity-100 transition-opacity hover:bg-red-600 focus-visible:opacity-100 lg:opacity-0 lg:group-hover/tile:opacity-100"
              >
                <Trash2 aria-hidden className="size-3.5" />
              </button>
            </li>
          )
        })}
      </ul>
      {items.length > shown && (
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => setShown(shown + PAGE)}
        >
          Tampilkan {Math.min(PAGE, items.length - shown)} lagi
        </Button>
      )}

      <Dialog open={doomed !== null} onOpenChange={(open) => !open && setDoomed(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hapus video ini?</DialogTitle>
            <DialogDescription>
              File-nya dihapus dari server. Post yang sudah tayang nggak terpengaruh. Video yang
              masih dipakai post terjadwal nggak bisa dihapus.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" size="lg">
                Kembali
              </Button>
            </DialogClose>
            <Button
              variant="destructive"
              size="lg"
              disabled={remove.isPending}
              onClick={() => doomed && remove.mutate(doomed)}
            >
              Hapus video
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
