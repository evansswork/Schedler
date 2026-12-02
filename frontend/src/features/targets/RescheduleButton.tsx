import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock } from 'lucide-react'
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

const SUGGESTIONS = 3

/** "Ubah jadwal" in Antrian: pick a WIB time or one of the account's next free slots. */
export function RescheduleButton({ target }: { target: Target }) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  const account = target.account
  const slots = useQuery({
    queryKey: queryKeys.slotsPreview([account.id], SUGGESTIONS),
    queryFn: () =>
      api<Record<string, string[]>>(
        `/slots/preview?${new URLSearchParams({ account_ids: account.id, count: String(SUGGESTIONS) })}`,
      ),
    enabled: open,
  })
  const move = useMutation({
    mutationFn: (at: string) =>
      api<Target[]>('/targets/reschedule', {
        method: 'PATCH',
        json: { ids: [target.id], scheduled_at: at },
      }),
    onSuccess: (_data, at) => {
      setOpen(false)
      toast.success(`Post di ${account.label} dipindah ke ${formatWIB(at)}.`)
    },
    onError: (err) => toast.error(err.message),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.allTargets })
      void queryClient.invalidateQueries({ queryKey: ['slots-preview'] })
    },
  })

  const at = value ? fromWibInput(value) : null
  const past = at !== null && new Date(at) < new Date()
  const unchanged = at === new Date(target.scheduled_at).toISOString()

  function openDialog() {
    setValue(toWibInput(new Date(target.scheduled_at)))
    setOpen(true)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        variant="ghost"
        size="lg"
        className="size-9 px-0 md:w-auto md:px-2.5"
        aria-label={`Ubah jadwal post di ${account.label}`}
        title="Ubah jadwal"
        onClick={openDialog}
      >
        <CalendarClock aria-hidden />
        <span className="hidden md:inline">Ubah jadwal</span>
      </Button>
      <DialogContent className="sm:max-w-md">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (at && !past && !unchanged) move.mutate(at)
          }}
        >
          <DialogHeader>
            <DialogTitle>Ubah jadwal di {account.label}</DialogTitle>
            <DialogDescription>
              Sekarang: {formatWIB(target.scheduled_at)}.
              {target.status === 'sent_to_buffer' && ' Jadwal di Buffer ikut diubah.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor={`when-${target.id}`}>Waktu tayang baru (WIB)</Label>
            <Input
              id={`when-${target.id}`}
              type="datetime-local"
              value={value}
              min={toWibInput(new Date())}
              onChange={(e) => setValue(e.target.value)}
              aria-invalid={past}
              aria-describedby={past ? `when-error-${target.id}` : undefined}
              className="h-10 tabular-nums"
            />
            {past && (
              <p
                id={`when-error-${target.id}`}
                role="alert"
                className="text-destructive text-[13px]"
              >
                Waktunya sudah lewat. Pilih waktu yang akan datang.
              </p>
            )}
          </div>
          <div className="space-y-2">
            <p className="text-muted-foreground text-[13px]">Slot kosong berikutnya</p>
            <div className="flex flex-wrap gap-2">
              {slots.isPending ? (
                <span className="text-muted-foreground text-[13px]">Mencari slot…</span>
              ) : slots.isError ? (
                <span className="text-muted-foreground text-[13px]">Slot nggak bisa dimuat.</span>
              ) : !slots.data[account.id]?.length ? (
                <span className="text-muted-foreground text-[13px]">
                  Belum ada slot kosong. Atur jam slot di Akun &amp; slot.
                </span>
              ) : (
                slots.data[account.id]?.map((slot) => {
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
      </DialogContent>
    </Dialog>
  )
}
