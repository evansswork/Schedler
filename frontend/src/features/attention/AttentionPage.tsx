import { CircleCheck, Gauge, KeyRound } from 'lucide-react'

import { AccountAvatar } from '@/components/AccountAvatar'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { pageHref } from '@/app/route'
import { useHealth } from '@/features/health/useHealth'
import { CancelButton, RescheduleButton, RetryButton } from '@/features/targets/actions'
import { formatWIB } from '@/lib/format'

import { ManualItem } from './ManualItem'
import { useAttention, type TokenIssue } from './useAttention'

function tokenText({ account, daysLeft }: TokenIssue) {
  if (daysLeft <= 0) return `Login ${account.label} kedaluwarsa. Sambungkan ulang akunnya.`
  return `Login ${account.label} kedaluwarsa ${daysLeft} hari lagi. Sambungkan ulang sebelum itu.`
}

export function AttentionPage() {
  const { failed, manual, accounts, tokens, count } = useAttention()
  const failedTargets = failed.data ?? []
  const notices = useHealth().data?.notices ?? []
  const manualTargets = manual.data ?? []

  if (failed.isPending || manual.isPending || accounts.isPending)
    return (
      <div aria-busy className="space-y-3">
        <Skeleton className="h-20 w-full rounded-xl" />
        <Skeleton className="h-20 w-full rounded-xl" />
      </div>
    )
  const error = failed.error ?? manual.error ?? accounts.error
  if (error)
    return (
      <div className="bg-card flex items-center justify-between gap-3 rounded-xl border px-4 py-6">
        <p className="text-destructive">{error.message}</p>
        <Button
          variant="outline"
          size="lg"
          onClick={() => void Promise.all([failed.refetch(), manual.refetch(), accounts.refetch()])}
        >
          Coba lagi
        </Button>
      </div>
    )
  if (count === 0 && notices.length === 0)
    return (
      <div className="bg-card flex flex-col items-center gap-3 rounded-xl border px-4 py-12 text-center">
        <span className="bg-status-published/10 text-status-published flex size-12 items-center justify-center rounded-full">
          <CircleCheck aria-hidden className="size-6" />
        </span>
        <div className="space-y-1">
          <p className="font-semibold tracking-tight">Semua aman</p>
          <p className="text-muted-foreground text-[13px]">Nggak ada yang perlu kamu urus.</p>
        </div>
        <Button asChild variant="outline" size="lg">
          <a href={pageHref('antrian')}>Lihat antrian</a>
        </Button>
      </div>
    )

  return (
    <div className="space-y-6">
      {notices.length > 0 && (
        <section aria-labelledby="att-limits" className="space-y-2">
          <h2 id="att-limits" className="text-muted-foreground text-[11px] tracking-wide uppercase">
            Kuota & batas
          </h2>
          <ul className="bg-card shadow-card divide-y overflow-hidden rounded-2xl border">
            {notices.map((n) => (
              <li key={n} className="flex items-center gap-3 px-4 py-3">
                <Gauge aria-hidden className="text-status-waiting size-4 shrink-0" />
                <p>{n}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      {tokens.length > 0 && (
        <section aria-labelledby="att-tokens" className="space-y-2">
          <h2 id="att-tokens" className="text-muted-foreground text-[11px] tracking-wide uppercase">
            Login akun
          </h2>
          <ul className="bg-card shadow-card divide-y overflow-hidden rounded-2xl border">
            {tokens.map((issue) => (
              <li key={issue.account.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <KeyRound aria-hidden className="text-status-waiting size-4 shrink-0" />
                <p className="min-w-0 flex-1 basis-56">{tokenText(issue)}</p>
                <Button asChild variant="outline" size="lg">
                  <a href={pageHref('akun')}>Sambungkan ulang</a>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {manualTargets.length > 0 && (
        <section aria-labelledby="att-manual" className="space-y-2">
          <h2 id="att-manual" className="text-muted-foreground text-[11px] tracking-wide uppercase">
            Upload manual <span className="tabular-nums">({manualTargets.length})</span>
          </h2>
          <ul className="bg-card shadow-card divide-y overflow-hidden rounded-2xl border">
            {manualTargets.map((t) => (
              <ManualItem key={t.id} target={t} />
            ))}
          </ul>
        </section>
      )}
      {failedTargets.length > 0 && (
        <section aria-labelledby="att-failed" className="space-y-2">
          <h2 id="att-failed" className="text-muted-foreground text-[11px] tracking-wide uppercase">
            Gagal tayang <span className="tabular-nums">({failedTargets.length})</span>
          </h2>
          <ul className="bg-card shadow-card divide-y overflow-hidden rounded-2xl border">
            {failedTargets.map((t) => (
              <li key={t.id} className="flex flex-wrap items-start gap-3 px-4 py-3 md:flex-nowrap">
                {t.media.public_url ? (
                  <video
                    src={t.media.public_url}
                    preload="metadata"
                    muted
                    aria-hidden
                    className="bg-muted h-16 w-9 shrink-0 rounded-md object-cover"
                  />
                ) : (
                  <span aria-hidden className="bg-muted h-16 w-9 shrink-0 rounded-md" />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-status-failed font-medium">
                    {t.last_error_human ?? 'Gagal tayang.'}
                  </p>
                  <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                    <span className="text-foreground inline-flex items-center gap-1.5">
                      <AccountAvatar account={t.account} className="size-5" />
                      {t.account.label}
                    </span>
                    <span className="tabular-nums">{formatWIB(t.scheduled_at)}</span>
                    <span className="max-w-full truncate" title={t.caption}>
                      {t.caption || 'Tanpa caption'}
                    </span>
                  </p>
                </div>
                <div className="ml-auto flex items-center gap-1 self-center">
                  <RescheduleButton target={t} />
                  <RetryButton target={t} />
                  <CancelButton target={t} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
