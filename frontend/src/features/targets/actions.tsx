import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, RotateCcw, X } from 'lucide-react'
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
import { api, type Target } from '@/lib/api'
import { formatWIB } from '@/lib/format'
import { queryKeys } from '@/lib/queryKeys'

import { RescheduleDialog } from './RescheduleDialog'
import { postsName } from './status'

function useRefreshTargets() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.allTargets })
}

/** "Ubah jadwal" for a failed post: moving it puts it back in the queue. */
export function RescheduleButton({ target }: { target: Target }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" size="lg" onClick={() => setOpen(true)}>
        <CalendarClock aria-hidden /> Ubah jadwal
      </Button>
      <RescheduleDialog targets={[target]} open={open} onOpenChange={setOpen} />
    </>
  )
}

export function RetryButton({ target, compact = false }: { target: Target; compact?: boolean }) {
  const refresh = useRefreshTargets()
  const retry = useMutation({
    mutationFn: () => api<Target>(`/targets/${target.id}/retry`, { method: 'POST' }),
    onSuccess: () => {
      toast.success(`Post di ${target.account.label} dicoba lagi.`)
      void refresh()
    },
    onError: (err) => toast.error(err.message),
  })
  if (compact)
    return (
      <Button
        variant="ghost"
        size="icon-lg"
        aria-label={`Coba lagi post di ${target.account.label}`}
        title="Coba lagi"
        disabled={retry.isPending}
        onClick={() => retry.mutate()}
      >
        <RotateCcw aria-hidden />
      </Button>
    )
  return (
    <Button variant="outline" size="lg" disabled={retry.isPending} onClick={() => retry.mutate()}>
      <RotateCcw aria-hidden /> Coba lagi
    </Button>
  )
}

type DialogProps = {
  targets: Target[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone?: () => void
}

export function CancelDialog({ targets, open, onOpenChange, onDone }: DialogProps) {
  const queryClient = useQueryClient()
  const refresh = useRefreshTargets()
  const ids = new Set(targets.map((t) => t.id))
  const cancel = useMutation({
    mutationFn: async () => {
      const failed: string[] = []
      for (const t of targets) {
        try {
          await api<Target>(`/targets/${t.id}/cancel`, { method: 'POST' })
        } catch (err) {
          failed.push(err instanceof Error ? err.message : String(err))
        }
      }
      if (failed.length) throw new Error(failed[0])
    },
    onMutate: () => {
      // Optimistic: drop the rows everywhere; a refetch restores any the server refused.
      queryClient.setQueriesData<Target[]>({ queryKey: queryKeys.allTargets }, (old) =>
        Array.isArray(old) ? old.filter((t) => !ids.has(t.id)) : old,
      )
      onOpenChange(false)
      onDone?.()
    },
    onSuccess: () => toast.success(`${capitalize(postsName(targets))} dibatalkan.`),
    onError: (err) => toast.error(err.message),
    onSettled: () => void refresh(),
  })
  const only = targets.length === 1 ? targets[0] : undefined

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Batalkan {postsName(targets)}?</DialogTitle>
          <DialogDescription>
            {only
              ? `Jadwal ${formatWIB(only.scheduled_at)} dihapus. Post yang sama di akun lain nggak ikut dibatalkan.`
              : 'Jadwalnya dihapus, termasuk yang sudah ada di Buffer.'}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" size="lg">
              Kembali
            </Button>
          </DialogClose>
          <Button variant="destructive" size="lg" onClick={() => cancel.mutate()}>
            Batalkan post
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function CancelButton({ target }: { target: Target }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        variant="ghost"
        size="icon-lg"
        aria-label={`Batalkan post di ${target.account.label}`}
        title="Batalkan"
        onClick={() => setOpen(true)}
      >
        <X aria-hidden />
      </Button>
      <CancelDialog targets={[target]} open={open} onOpenChange={setOpen} />
    </>
  )
}
