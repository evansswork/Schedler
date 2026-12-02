import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, type Target } from '@/lib/api'
import { formatWIB, fromWibInput, toWibInput } from '@/lib/format'
import { queryKeys } from '@/lib/queryKeys'

import { postsName } from './status'

const SUGGESTIONS = 3

type Props = {
  targets: Target[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone?: () => void
}

/** "Ubah jadwal": a WIB time, or one of the account's next free slots (one account only). */
export function RescheduleDialog({ targets, open, onOpenChange, onDone }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {/* Mounted only while open, so the form starts from the current time each time. */}
        {open && (
          <RescheduleForm
            targets={targets}
            onDone={() => {
              onOpenChange(false)
              onDone?.()
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function RescheduleForm({ targets, onDone }: { targets: Target[]; onDone: () => void }) {
  const queryClient = useQueryClient()
  const first = targets[0]
  const [value, setValue] = useState(() => (first ? toWibInput(new Date(first.scheduled_at)) : ''))
  const accountIds = [...new Set(targets.map((t) => t.account.id))]
  const single = accountIds.length === 1 ? accountIds[0] : undefined
  const slots = useQuery({
    queryKey: queryKeys.slotsPreview(accountIds, SUGGESTIONS),
    queryFn: () =>
      api<Record<string, string[]>>(
        `/slots/preview?${new URLSearchParams({ account_ids: single ?? '', count: String(SUGGESTIONS) })}`,
      ),
    enabled: Boolean(single),
    retry: false,
  })
  const move = useMutation({
    mutationFn: (at: string) =>
      api<Target[]>('/targets/reschedule', {
        method: 'PATCH',
        json: { ids: targets.map((t) => t.id), scheduled_at: at },
      }),
    onSuccess: (_data, at) => {
      onDone()
      toast.success(`Jadwal ${postsName(targets)} dipindah ke ${formatWIB(at)}.`)
    },
    onError: (err) => toast.error(err.message),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.allTargets })
      void queryClient.invalidateQueries({ queryKey: ['slots-preview'] })
      void queryClient.invalidateQueries({ queryKey: ['slots-free'] })
    },
  })

  const at = value ? fromWibInput(value) : null
  const past = at !== null && new Date(at) < new Date()
  const unchanged = targets.every((t) => new Date(t.scheduled_at).toISOString() === at)
  const inBuffer = targets.some((t) => t.status === 'sent_to_buffer')
  const fieldId = 'reschedule-when'

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (at && !past && !unchanged) move.mutate(at)
      }}
    >
      <DialogHeader>
        <DialogTitle>Ubah jadwal {postsName(targets)}</DialogTitle>
        <DialogDescription>
          {targets.length === 1 && first
            ? `Sekarang: ${formatWIB(first.scheduled_at)}.`
            : 'Semua post dipindah ke waktu yang sama.'}
          {inBuffer && ' Jadwal di Buffer ikut diubah.'}
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor={fieldId}>Waktu tayang baru (WIB)</Label>
        <Input
          id={fieldId}
          type="datetime-local"
          value={value}
          min={toWibInput(new Date())}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={past}
          aria-describedby={past ? `${fieldId}-error` : undefined}
          className="h-10 tabular-nums"
        />
        {past && (
          <p id={`${fieldId}-error`} role="alert" className="text-destructive text-[13px]">
            Waktunya sudah lewat. Pilih waktu yang akan datang.
          </p>
        )}
      </div>
      {single && (
        <div className="space-y-2">
          <p className="text-muted-foreground text-[13px]">Slot kosong berikutnya</p>
          <div className="flex flex-wrap gap-2">
            {slots.isPending ? (
              <span className="text-muted-foreground text-[13px]">Mencari slot…</span>
            ) : !slots.data?.[single]?.length ? (
              <span className="text-muted-foreground text-[13px]">
                {slots.isError
                  ? slots.error.message
                  : 'Belum ada slot kosong. Atur jam slot di Akun & slot.'}
              </span>
            ) : (
              slots.data[single].map((slot) => {
                const input = toWibInput(new Date(slot))
                return (
                  <Button
                    key={slot}
                    type="button"
                    variant="outline"
                    aria-pressed={input === value}
                    size="lg"
                    className="aria-pressed:border-primary aria-pressed:bg-primary/10 aria-pressed:text-primary tabular-nums"
                    onClick={() => setValue(input)}
                  >
                    {formatWIB(slot).replace(' WIB', '')}
                  </Button>
                )
              })
            )}
          </div>
        </div>
      )}
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" size="lg">
            Batal
          </Button>
        </DialogClose>
        <Button type="submit" size="lg" disabled={!at || past || unchanged || move.isPending}>
          {move.isPending ? 'Menyimpan…' : 'Simpan jadwal'}
        </Button>
      </DialogFooter>
    </form>
  )
}
