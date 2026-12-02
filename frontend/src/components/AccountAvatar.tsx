import { useState } from 'react'

import type { Account } from '@/lib/api'
import { cn } from '@/lib/utils'

import { PlatformDot } from './PlatformDot'

const tint: Record<Account['platform'], string> = {
  ig: 'bg-platform-ig/15 text-platform-ig',
  youtube: 'bg-platform-yt/15 text-platform-yt',
  tiktok: 'bg-platform-tt-2/15 text-platform-tt-2',
}

type Props = { account: Pick<Account, 'label' | 'platform' | 'avatar_url'>; className?: string }

/** Channel photo (from Buffer) or initials, with the platform dot in the corner. */
export function AccountAvatar({ account, className }: Props) {
  const [broken, setBroken] = useState(false)
  // "IG #1" -> "I1", "TikTok" -> "T": readable even at 20 px.
  const initials = account.label.charAt(0) + (account.label.match(/\d+$/)?.[0] ?? '')
  return (
    <span aria-hidden className={cn('relative inline-flex size-7 shrink-0', className)}>
      {account.avatar_url && !broken ? (
        <img
          src={account.avatar_url}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className="bg-muted size-full rounded-full object-cover"
        />
      ) : (
        <span
          className={cn(
            'flex size-full items-center justify-center rounded-full text-[10px] font-semibold',
            tint[account.platform],
          )}
        >
          {initials}
        </span>
      )}
      <span className="bg-card absolute -right-0.5 -bottom-0.5 flex size-3 items-center justify-center rounded-full">
        <PlatformDot platform={account.platform} className="size-2" />
      </span>
    </span>
  )
}
