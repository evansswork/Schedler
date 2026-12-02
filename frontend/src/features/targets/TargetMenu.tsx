import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Copy, Ellipsis, Pencil, Send, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useOpenComposer } from '@/features/composer/context'
import { api, type Target } from '@/lib/api'
import { formatWIB } from '@/lib/format'
import { queryKeys } from '@/lib/queryKeys'

import { CancelDialog } from './actions'
import { PostEditDialog } from './PostEditDialog'
import { CANCELLABLE, RESCHEDULABLE } from './status'

// Buffer needs a due time slightly ahead; IG direct publishes on the next job run either way.
const NOW_LEAD_MS = 2 * 60_000

type Open = 'edit' | 'now' | 'cancel' | null

/** "⋯" per post in Antrian: Edit post, Duplikat, Posting sekarang, Batalkan. */
export function TargetMenu({ target }: { target: Target }) {
  const [open, setOpen] = useState<Open>(null)
  const openComposer = useOpenComposer()
  const editable = RESCHEDULABLE.includes(target.status)
  const cancellable = CANCELLABLE.includes(target.status)
  const copyable = target.media.status !== 'deleted'
  if (!editable && !cancellable && !copyable) return null
  const close = (o: boolean) => !o && setOpen(null)
  const duplicate = () =>
    openComposer({
      accountIds: [target.account.id],
      media: target.media,
      caption: target.caption,
      title: target.title,
    })

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon-lg"
            aria-label={`Aksi lain untuk post di ${target.account.label}`}
          >
            <Ellipsis aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {editable && (
            <DropdownMenuItem onSelect={() => setOpen('edit')}>
              <Pencil aria-hidden />
              {target.account.platform === 'youtube' ? 'Edit judul & deskripsi' : 'Edit caption'}
            </DropdownMenuItem>
          )}
          {copyable && (
            <DropdownMenuItem onSelect={duplicate}>
              <Copy aria-hidden /> Duplikat
            </DropdownMenuItem>
          )}
          {editable && (
            <DropdownMenuItem onSelect={() => setOpen('now')}>
              <Send aria-hidden /> Posting sekarang
            </DropdownMenuItem>
          )}
          {cancellable && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setOpen('cancel')}>
                <X aria-hidden /> Batalkan
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <PostEditDialog target={target} open={open === 'edit'} onOpenChange={close} />
      <PostNowDialog target={target} open={open === 'now'} onOpenChange={close} />
      <CancelDialog targets={[target]} open={open === 'cancel'} onOpenChange={close} />
    </>
  )
}

type DialogProps = { target: Target; open: boolean; onOpenChange: (open: boolean) => void }

function PostNowDialog({ target, open, onOpenChange }: DialogProps) {
  const queryClient = useQueryClient()
  const post = useMutation({
    mutationFn: () =>
      api<Target[]>('/targets/reschedule', {
        method: 'PATCH',
        json: { ids: [target.id], scheduled_at: new Date(Date.now() + NOW_LEAD_MS).toISOString() },
      }),
    onSuccess: () => {
      onOpenChange(false)
      toast.success(`Post di ${target.account.label} dikirim dalam beberapa menit.`)
    },
    onError: (err) => toast.error(err.message),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: queryKeys.allTargets }),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Posting sekarang di {target.account.label}?</DialogTitle>
          <DialogDescription>
            Jadwal {formatWIB(target.scheduled_at)} diganti, dan videonya tayang dalam beberapa
            menit.
            {target.status === 'waiting_media' &&
              ' Kalau videonya masih diproses, tayang setelah siap.'}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" size="lg">
              Batal
            </Button>
          </DialogClose>
          <Button size="lg" disabled={post.isPending} onClick={() => post.mutate()}>
            <Send aria-hidden /> Posting sekarang
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
