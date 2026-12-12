import { AccountAvatar } from '@/components/AccountAvatar'
import { YT_BUFFER_PER_DAY } from '@/features/composer/logic'
import { useHealth } from '@/features/health/useHealth'
import { useTodayCounts } from '@/features/targets/useTodayCounts'
import type { Account } from '@/lib/api'
import { cn } from '@/lib/utils'

type Meter = { account: Account; label: string; used: number; limit: number }

/** What each connected account has left: YouTube's 2 a day, Buffer's 10 queued, IG's 24 h quota. */
export function QuotaStrip({ accounts }: { accounts: Account[] }) {
  const health = useHealth()
  const today = useTodayCounts()
  const byId = new Map(health.data?.accounts.map((a) => [a.id, a]))
  const meters: Meter[] = accounts
    .filter((a) => a.connected)
    .flatMap((account): Meter[] => {
      if (account.platform === 'youtube' && account.route === 'buffer')
        return [
          {
            account,
            label: 'hari ini',
            used: today.get(account.id) ?? 0,
            limit: YT_BUFFER_PER_DAY,
          },
        ]
      const h = byId.get(account.id)
      if (!h) return []
      const label = account.route === 'buffer' ? 'di Buffer' : '24 jam'
      return [{ account, label, used: h.used, limit: h.limit }]
    })
  if (meters.length === 0) return null

  return (
    <section aria-labelledby="quota-title" className="space-y-2">
      <h2
        id="quota-title"
        className="text-muted-foreground px-1 text-[11px] tracking-wide uppercase"
      >
        Kuota hari ini
      </h2>
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] sm:overflow-visible sm:px-0">
        {meters.map(({ account, label, used, limit }) => {
          const full = used >= limit
          const pct = Math.min(100, (used / limit) * 100)
          return (
            <li
              key={account.id}
              className="bg-card shadow-card w-44 shrink-0 space-y-2 rounded-2xl border px-3 py-2.5 sm:w-auto"
            >
              <div className="flex items-center gap-2 text-[13px]">
                <AccountAvatar account={account} className="size-5" />
                <span className="min-w-0 flex-1 truncate font-medium">{account.label}</span>
                <span
                  className={cn(
                    'font-semibold tabular-nums',
                    full ? 'text-status-waiting' : 'text-muted-foreground',
                  )}
                >
                  {used}/{limit}
                </span>
              </div>
              <div className="bg-border h-1.5 overflow-hidden rounded-full">
                <div
                  className={cn('h-full rounded-full', full ? 'bg-status-waiting' : 'bg-sunset')}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <p className="text-muted-foreground text-[11px]">{full ? `${label} penuh` : label}</p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
