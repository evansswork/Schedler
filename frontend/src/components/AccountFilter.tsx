import type { ComposerPreset } from '@/features/composer/ComposerPanel'
import type { Account } from '@/lib/api'
import { cn } from '@/lib/utils'

import { AccountAvatar } from './AccountAvatar'

/** What Kalender and Antrian get from the shell: the account filter and "Isi slot". */
export type PageFilter = {
  accounts: Account[]
  accountId: string | null
  onAccount: (id: string | null) => void
  onFillSlot: (preset: ComposerPreset) => void
}

type Props = { accounts: Account[]; value: string | null; onChange: (id: string | null) => void }

const chip =
  'flex h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-[13px] transition-colors aria-pressed:border-primary/50 aria-pressed:bg-primary/10 aria-pressed:text-primary'

/** Phone-sized account switcher (the sidebar does this on desktop). */
export function AccountFilter({ accounts, value, onChange }: Props) {
  return (
    <div
      role="group"
      aria-label="Tampilkan akun"
      className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden"
    >
      <button
        type="button"
        aria-pressed={value === null}
        className={chip}
        onClick={() => onChange(null)}
      >
        Semua akun
      </button>
      {accounts.map((a) => (
        <button
          key={a.id}
          type="button"
          aria-pressed={value === a.id}
          className={cn(chip, 'pl-1')}
          onClick={() => onChange(value === a.id ? null : a.id)}
        >
          <AccountAvatar account={a} className="size-7" />
          {a.label}
        </button>
      ))}
    </div>
  )
}
