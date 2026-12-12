import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { AccountAvatar } from '@/components/AccountAvatar'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { tokenIssues } from '@/features/attention/useAttention'
import { useHealth, type Health } from '@/features/health/useHealth'
import { hoursAhead, useFreeSlots } from '@/features/slots/useFreeSlots'
import { api, type Account } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'
import { cn } from '@/lib/utils'

import { BufferDialog } from './BufferDialog'
import { ConnectGuide } from './ConnectGuide'
import { CategorySelect } from './CategorySelect'
import { DefaultOptions } from './DefaultOptions'
import { SlotEditor } from './SlotEditor'
import { TokenDialog } from './TokenDialog'
import { useYouTubeConnectResult } from './useYouTubeConnectResult'
import { YouTubeApiConnect } from './YouTubeApiConnect'

function connection(account: Account, now: Date): { text: string; tone: string } {
  if (!account.connected) return { text: 'Belum terhubung', tone: 'text-muted-foreground' }
  const issue = tokenIssues([account], now)[0]
  if (!issue) return { text: 'Terhubung', tone: 'text-status-published' }
  if (issue.daysLeft <= 0) return { text: 'Perlu sambungkan ulang', tone: 'text-status-failed' }
  return { text: `Login kedaluwarsa ${issue.daysLeft} hari lagi`, tone: 'text-status-waiting' }
}

function Stat({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <div className="bg-muted/50 min-w-0 flex-1 space-y-1.5 rounded-lg px-3 py-2">
      <p className="text-muted-foreground truncate text-[12px]">{label}</p>
      <p className="font-semibold tabular-nums">{value}</p>
      {children}
    </div>
  )
}

type CardProps = { account: Account; meter?: Health['accounts'][number]; onShowQueue: () => void }

function AccountCard({ account, meter, onShowQueue }: CardProps) {
  const status = connection(account, new Date())
  const ig = account.route === 'ig_direct'
  const [end] = useState(() => hoursAhead(7))
  const free = useFreeSlots([account.id], end, account.connected)
  const freeCount = free.data?.[account.id]?.length
  const pct = meter && meter.limit ? Math.min(100, (meter.used / meter.limit) * 100) : 0
  return (
    <li className="bg-card shadow-card flex flex-col gap-4 rounded-2xl border p-5">
      <div className="flex flex-wrap items-start gap-3">
        <AccountAvatar account={account} className="size-11" />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="truncate font-semibold tracking-tight">
            {account.label}
            {account.handle && (
              <span className="text-muted-foreground font-normal"> · {account.handle}</span>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 text-[12px]">
            <span className="bg-muted rounded-full px-2 py-0.5 whitespace-nowrap">
              {ig ? 'Langsung' : 'via Buffer'}
            </span>
            <span
              className={cn(
                'rounded-full border px-2 py-0.5 font-medium whitespace-nowrap',
                status.tone,
              )}
            >
              {status.text}
            </span>
          </div>
        </div>
        <div className="flex basis-full flex-wrap gap-2 sm:basis-auto">
          {account.platform === 'ig' && (
            <TokenDialog account={account} reconnect={ig && account.connected} />
          )}
          <BufferDialog account={account} />
        </div>
      </div>

      {account.connected ? (
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Stat
            label={ig ? 'Tayang 24 jam / kuota' : 'Di antrian Buffer'}
            value={meter ? `${meter.used}/${meter.limit}` : '–'}
          >
            <Progress
              value={pct}
              aria-label="Pemakaian"
              className={cn('bg-border', pct >= 80 && '[&>*]:bg-status-waiting')}
            />
          </Stat>
          <Stat
            label="Slot kosong 7 hari"
            value={freeCount === undefined ? '–' : String(freeCount)}
          />
          <button
            type="button"
            onClick={onShowQueue}
            className="hover:bg-accent text-primary col-span-2 flex h-9 shrink-0 items-center justify-center gap-1 rounded-lg px-2 text-[13px] font-medium sm:h-auto"
          >
            Lihat antrian <ChevronRight aria-hidden className="size-4" />
          </button>
        </div>
      ) : (
        <p className="border-primary/30 bg-primary/5 rounded-lg border border-dashed px-3 py-2.5 text-[13px]">
          {account.platform === 'ig'
            ? 'Belum terhubung. Tempel token Instagram atau pilih channel Buffer supaya bisa posting.'
            : 'Belum terhubung. Pilih channel Buffer supaya bisa posting.'}
        </p>
      )}

      <section aria-label={`Jadwal posting ${account.label}`} className="space-y-3 border-t pt-4">
        <p className="text-muted-foreground text-[11px] tracking-wide uppercase">Jadwal posting</p>
        <SlotEditor account={account} />
      </section>
      {account.platform === 'youtube' && (
        <div className="space-y-4 border-t pt-4">
          <CategorySelect account={account} />
          <YouTubeApiConnect account={account} />
        </div>
      )}
      <div className="border-t pt-4">
        <DefaultOptions account={account} />
      </div>
    </li>
  )
}

export function AccountsPage({ onShowQueue }: { onShowQueue: (accountId: string) => void }) {
  useYouTubeConnectResult()
  const health = useHealth()
  const meters = new Map(health.data?.accounts.map((a) => [a.id, a]))
  const accounts = useQuery({
    queryKey: queryKeys.accounts,
    queryFn: () => api<Account[]>('/accounts'),
  })
  if (accounts.isPending)
    return (
      <div aria-busy className="grid gap-4 xl:grid-cols-2">
        <Skeleton className="h-44 rounded-xl" />
        <Skeleton className="h-44 rounded-xl" />
      </div>
    )
  if (accounts.isError)
    return (
      <div className="bg-card flex items-center justify-between gap-3 rounded-xl border px-4 py-6">
        <p className="text-destructive">{accounts.error.message}</p>
        <Button variant="outline" size="lg" onClick={() => void accounts.refetch()}>
          Coba lagi
        </Button>
      </div>
    )
  if (accounts.data.length === 0)
    return (
      <p className="bg-card text-muted-foreground rounded-xl border px-4 py-6">
        Belum ada akun. Jalankan <code>python -m app.cli seed-accounts</code> di folder backend.
      </p>
    )
  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <ConnectGuide accounts={accounts.data} />
      <ul className="contents">
        {accounts.data.map((a) => (
          <AccountCard
            key={a.id}
            account={a}
            meter={meters.get(a.id)}
            onShowQueue={() => onShowQueue(a.id)}
          />
        ))}
      </ul>
    </div>
  )
}
