import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { useState } from 'react'

import { AccountAvatar } from '@/components/AccountAvatar'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { tokenIssues } from '@/features/attention/useAttention'
import { useHealth, type Health } from '@/features/health/useHealth'
import { hoursAhead, useFreeSlots } from '@/features/slots/useFreeSlots'
import { YT_BUFFER_PER_DAY } from '@/features/composer/logic'
import { useTodayCounts } from '@/features/targets/useTodayCounts'
import { api, type Account } from '@/lib/api'
import { timeWIB, toWibInput } from '@/lib/format'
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

const STRIP: Record<Account['platform'], string> = {
  ig: 'bg-[linear-gradient(90deg,#f58529,#dd2a7b,#8134af)]',
  youtube: 'bg-[linear-gradient(90deg,#ff0033,#ff7a18)]',
  tiktok: 'bg-[linear-gradient(90deg,#25f4ee,#fe2c55)]',
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="bg-muted/60 min-w-0 rounded-xl px-3 py-2">
      <p
        className={cn(
          'font-display truncate text-[22px] leading-7 font-extrabold tabular-nums',
          tone,
        )}
      >
        {value}
      </p>
      <p className="text-muted-foreground truncate text-[11px]">{label}</p>
    </div>
  )
}

/** "slot berikutnya" today, "slot Min" on another day. */
function slotDay(iso: string): string {
  const day = (d: Date) => toWibInput(d).slice(0, 10)
  if (day(new Date(iso)) === day(new Date())) return 'slot berikutnya'
  const weekday = new Date(iso).toLocaleDateString('id-ID', {
    weekday: 'short',
    timeZone: 'Asia/Jakarta',
  })
  return `slot ${weekday}`
}

type CardProps = {
  account: Account
  meter?: Health['accounts'][number]
  today: number
  onShowQueue: () => void
}

function AccountCard({ account, meter, today, onShowQueue }: CardProps) {
  const status = connection(account, new Date())
  const ig = account.route === 'ig_direct'
  const ytCap = account.platform === 'youtube' && account.route === 'buffer'
  const [end] = useState(() => hoursAhead(7))
  const free = useFreeSlots([account.id], end, account.connected)
  const nextSlot = free.data?.[account.id]?.[0]
  const queueFull = meter ? meter.used >= meter.limit : false
  const advanced = (
    <details className="group border-t pt-3">
      <summary className="text-muted-foreground hover:text-foreground flex min-h-9 cursor-pointer list-none items-center gap-1 text-[13px] font-medium">
        <ChevronRight aria-hidden className="size-4 transition-transform group-open:rotate-90" />
        {account.connected ? 'Pengaturan lanjutan' : 'Jadwal & pengaturan'}
      </summary>
      <div className="space-y-4 pt-3">
        {!account.connected && (
          <section aria-label={`Jadwal posting ${account.label}`} className="space-y-3">
            <p className="text-muted-foreground text-[11px] tracking-wide uppercase">
              Jadwal posting
            </p>
            <SlotEditor account={account} />
          </section>
        )}
        {account.platform === 'youtube' && (
          <>
            <CategorySelect account={account} />
            <YouTubeApiConnect account={account} />
          </>
        )}
        <DefaultOptions account={account} />
      </div>
    </details>
  )

  if (!account.connected)
    return (
      <li className="border-input flex flex-col gap-3 rounded-3xl border-2 border-dashed p-4">
        <div className="flex flex-wrap items-center gap-3">
          <AccountAvatar account={account} className="size-12" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{account.label}</p>
            <p className="text-muted-foreground text-[12px]">Belum terhubung</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {account.platform === 'ig' && <TokenDialog account={account} reconnect={false} />}
            <BufferDialog account={account} />
          </div>
        </div>
        {advanced}
      </li>
    )

  return (
    <li className="bg-card shadow-card flex flex-col overflow-hidden rounded-3xl border">
      <span aria-hidden className={cn('h-1.5', STRIP[account.platform])} />
      <div className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <AccountAvatar account={account} className="size-12" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{account.label}</p>
            <p className="text-muted-foreground truncate text-[12px]">
              {[account.yt_channel_title ?? account.handle, ig ? 'Langsung' : 'via Buffer']
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <span className={cn('text-[12px] font-semibold whitespace-nowrap', status.tone)}>
            ● {status.text}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <Stat
            label="hari ini"
            value={ytCap ? `${today}/${YT_BUFFER_PER_DAY}` : String(today)}
            tone={ytCap && today >= YT_BUFFER_PER_DAY ? 'text-status-waiting' : undefined}
          />
          <Stat
            label={ig ? 'tayang 24 jam' : 'di Buffer'}
            value={meter ? `${meter.used}/${meter.limit}` : '–'}
            tone={queueFull ? 'text-status-failed' : undefined}
          />
          <Stat
            label={nextSlot ? slotDay(nextSlot) : 'slot berikutnya'}
            value={nextSlot ? timeWIB(nextSlot) : '–'}
          />
        </div>

        <section aria-label={`Jadwal posting ${account.label}`} className="space-y-2">
          <SlotEditor account={account} />
        </section>

        <div className="flex flex-wrap items-center gap-2">
          {account.platform === 'ig' && <TokenDialog account={account} reconnect={ig} />}
          <BufferDialog account={account} />
          <button
            type="button"
            onClick={onShowQueue}
            className="hover:bg-accent text-primary ml-auto flex h-9 items-center gap-1 rounded-lg px-2 text-[13px] font-medium"
          >
            Lihat antrian <ChevronRight aria-hidden className="size-4" />
          </button>
        </div>
        {advanced}
      </div>
    </li>
  )
}

export function AccountsPage({ onShowQueue }: { onShowQueue: (accountId: string) => void }) {
  useYouTubeConnectResult()
  const health = useHealth()
  const meters = new Map(health.data?.accounts.map((a) => [a.id, a]))
  const today = useTodayCounts()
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
    <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
      <ConnectGuide accounts={accounts.data} />
      <ul className="contents">
        {accounts.data
          .toSorted((a, b) => Number(b.connected) - Number(a.connected))
          .map((a) => (
            <AccountCard
              key={a.id}
              account={a}
              meter={meters.get(a.id)}
              today={today.get(a.id) ?? 0}
              onShowQueue={() => onShowQueue(a.id)}
            />
          ))}
      </ul>
    </div>
  )
}
