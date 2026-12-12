import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { useState } from 'react'

import { pageHref } from '@/app/route'
import { AccountAvatar } from '@/components/AccountAvatar'
import { StatusBadge } from '@/components/StatusBadge'
import { Skeleton } from '@/components/ui/skeleton'
import { fetchTargets } from '@/features/queue/tabs'
import { hoursAhead, useFreeSlots } from '@/features/slots/useFreeSlots'
import type { Account, TargetStatus } from '@/lib/api'
import { formatWIB } from '@/lib/format'
import { queryKeys } from '@/lib/queryKeys'

const UPCOMING: TargetStatus[] = ['waiting_media', 'queued_local', 'sent_to_buffer', 'publishing']
const SHOW = 30

/** What is already scheduled (and the next free slots) for the accounts being posted to. */
export function QueueColumn({
  accounts,
  accountIds,
}: {
  accounts: Account[]
  accountIds: string[]
}) {
  const ids = accountIds.length ? accountIds : accounts.map((a) => a.id)
  const [end] = useState(() => hoursAhead(7))
  const free = useFreeSlots(ids, end)
  const targets = useQuery({
    queryKey: queryKeys.targets(UPCOMING),
    queryFn: () => fetchTargets(UPCOMING),
    refetchInterval: 30_000,
  })
  const upcoming = (targets.data ?? [])
    .filter((t) => ids.includes(t.account.id))
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
  const shown = accounts.filter((a) => ids.includes(a.id))

  return (
    <section aria-labelledby="queue-col-title" className="space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="queue-col-title" className="font-display text-lg font-bold tracking-tight">
          Antrian
        </h2>
        <span className="text-muted-foreground text-[12px]">
          {accountIds.length ? 'Akun terpilih' : 'Semua akun'}
        </span>
      </div>

      <ul className="space-y-2">
        {shown.map((a) => {
          const slots = free.data?.[a.id] ?? []
          return (
            <li key={a.id} className="bg-muted/40 space-y-1.5 rounded-xl border px-3 py-2">
              <div className="flex items-center gap-2 text-[13px]">
                <AccountAvatar account={a} className="size-5" />
                <span className="font-medium">{a.label}</span>
                <span className="text-muted-foreground ml-auto text-[12px] tabular-nums">
                  {upcoming.filter((t) => t.account.id === a.id).length} terjadwal
                </span>
              </div>
              <p className="text-muted-foreground text-[12px]">
                {!a.connected
                  ? 'Belum terhubung.'
                  : free.isPending
                    ? 'Mencari slot kosong…'
                    : slots.length
                      ? `Slot kosong berikutnya: ${formatWIB(slots[0] ?? '')}`
                      : 'Nggak ada slot kosong 7 hari ke depan.'}
              </p>
            </li>
          )
        })}
      </ul>

      {targets.isPending && <Skeleton className="h-40 rounded-xl" />}
      {targets.isError && <p className="text-destructive text-[13px]">{targets.error.message}</p>}
      {targets.data && upcoming.length === 0 && (
        <p className="text-muted-foreground rounded-xl border border-dashed p-4 text-[13px]">
          Belum ada yang terjadwal untuk akun ini.
        </p>
      )}
      <ol className="space-y-1.5">
        {upcoming.slice(0, SHOW).map((t) => (
          <li key={t.id} className="flex items-center gap-2.5 rounded-lg px-1 py-1">
            {t.media.public_url ? (
              <video
                src={`${t.media.public_url}#t=0.5`}
                muted
                playsInline
                preload="metadata"
                aria-hidden
                className="bg-muted aspect-[9/16] w-9 shrink-0 rounded-md object-cover"
              />
            ) : (
              <span className="bg-muted aspect-[9/16] w-9 shrink-0 rounded-md" />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px]">{t.title || t.caption || 'Tanpa caption'}</p>
              <p className="text-muted-foreground flex items-center gap-1 text-[12px]">
                <AccountAvatar account={t.account} className="size-4" />
                {formatWIB(t.scheduled_at)}
              </p>
            </div>
            <StatusBadge status={t.status} route={t.account.route} />
          </li>
        ))}
      </ol>
      <a
        href={pageHref('antrian')}
        className="text-primary inline-flex items-center gap-1 text-[13px] font-medium"
      >
        Lihat semua di Antrian <ChevronRight aria-hidden className="size-4" />
      </a>
    </section>
  )
}
