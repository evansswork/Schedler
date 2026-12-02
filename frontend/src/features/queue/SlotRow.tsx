import { Plus } from 'lucide-react'

import { timeWIB } from '@/lib/format'

/** An empty posting slot between posts, Buffer-style: click to fill it. */
export function SlotRow({ at, onFill }: { at: string; onFill: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onFill}
        className="group hover:bg-primary/5 flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors sm:px-4"
      >
        <span className="border-input group-hover:border-primary/60 group-hover:text-primary text-muted-foreground flex h-10 w-[45px] shrink-0 items-center justify-center rounded-lg border border-dashed">
          <Plus aria-hidden className="size-4" />
        </span>
        <span className="text-muted-foreground text-[17px] leading-6 font-semibold tracking-tight tabular-nums">
          {timeWIB(at)}
        </span>
        <span className="text-muted-foreground group-hover:text-primary text-[13px]">
          Slot kosong · <span className="font-medium">Isi slot</span>
        </span>
      </button>
    </li>
  )
}
