import { Check } from 'lucide-react'

import { AccountAvatar } from '@/components/AccountAvatar'
import type { Account } from '@/lib/api'
import { cn } from '@/lib/utils'

type Props = {
  accounts: Account[]
  selected: string[]
  onChange: (ids: string[]) => void
  warnings: string[]
}

export function AccountPicker({ accounts, selected, onChange, warnings }: Props) {
  const connected = accounts.filter((a) => a.connected)
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id])

  return (
    <section aria-labelledby="accounts-title" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 id="accounts-title" className="font-display flex items-center text-[15px] font-bold">
          <span className="bg-sunset font-display mr-2 inline-flex size-6 items-center justify-center rounded-full text-[12px] font-bold text-white">
            2
          </span>
          Akun tujuan
        </h3>
        {connected.length > 0 && (
          <button
            type="button"
            className="text-primary text-[13px] font-medium hover:underline"
            onClick={() =>
              onChange(selected.length === connected.length ? [] : connected.map((a) => a.id))
            }
          >
            {selected.length === connected.length ? 'Kosongkan' : 'Pilih semua yang terhubung'}
          </button>
        )}
      </div>
      {accounts.length === 0 ? (
        <p className="text-muted-foreground text-[13px]">
          Belum ada akun. Jalankan <code>python -m app.cli seed-accounts</code> di backend.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {accounts.map((a) => {
            const on = selected.includes(a.id)
            return (
              <button
                key={a.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(a.id)}
                className={cn(
                  'focus-visible:ring-ring/50 inline-flex h-10 items-center gap-2 rounded-full border pr-3 pl-1 text-sm outline-none focus-visible:ring-3',
                  on
                    ? 'border-primary bg-primary/10 text-foreground'
                    : 'text-muted-foreground hover:bg-muted',
                )}
              >
                <AccountAvatar account={a} className="size-8" />
                {a.label}
                {on && <Check aria-hidden className="text-primary size-4" />}
                {!a.connected && <span className="text-[11px]">(belum terhubung)</span>}
              </button>
            )
          })}
        </div>
      )}
      {warnings.length > 0 && (
        <ul className="text-status-waiting space-y-1 text-[13px]">
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}
    </section>
  )
}
