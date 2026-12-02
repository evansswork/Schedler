import { CalendarClock, X } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { CancelDialog } from '@/features/targets/actions'
import { RescheduleDialog } from '@/features/targets/RescheduleDialog'
import { RESCHEDULABLE } from '@/features/targets/status'
import type { Target } from '@/lib/api'

type Props = { selected: Target[]; total: number; onAll: () => void; onClear: () => void }

/** Bulk actions for the checked posts; floats above the phone tab bar. */
export function SelectionBar({ selected, total, onAll, onClear }: Props) {
  const [open, setOpen] = useState<'move' | 'cancel' | null>(null)
  const movable = selected.every((t) => RESCHEDULABLE.includes(t.status))
  const close = (o: boolean) => !o && setOpen(null)
  return (
    <div
      role="region"
      aria-label="Post yang dipilih"
      className="bg-card fixed inset-x-3 bottom-20 z-40 flex items-center gap-1 rounded-xl border p-2 pl-4 shadow-sm lg:sticky lg:inset-x-auto lg:bottom-4"
    >
      <span className="shrink-0 font-medium tabular-nums">{selected.length} dipilih</span>
      {selected.length < total && (
        <Button variant="ghost" size="lg" onClick={onAll}>
          Semua <span className="hidden sm:inline">({total})</span>
        </Button>
      )}
      <div className="ml-auto flex gap-1">
        <Button
          variant="outline"
          size="lg"
          disabled={!movable}
          title={movable ? undefined : 'Post yang gagal atau manual nggak bisa dipindah jadwalnya'}
          aria-label="Ubah jadwal post yang dipilih"
          onClick={() => setOpen('move')}
        >
          <CalendarClock aria-hidden /> <span className="hidden sm:inline">Ubah jadwal</span>
        </Button>
        <Button
          variant="outline"
          size="lg"
          className="text-destructive"
          onClick={() => setOpen('cancel')}
        >
          Batalkan
        </Button>
        <Button variant="ghost" size="icon-lg" aria-label="Batal pilih" onClick={onClear}>
          <X aria-hidden />
        </Button>
      </div>
      <RescheduleDialog
        targets={selected}
        open={open === 'move'}
        onOpenChange={close}
        onDone={onClear}
      />
      <CancelDialog
        targets={selected}
        open={open === 'cancel'}
        onOpenChange={close}
        onDone={onClear}
      />
    </div>
  )
}
