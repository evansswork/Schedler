import { Plus } from 'lucide-react'
import { useState } from 'react'

import { AccountAvatar } from '@/components/AccountAvatar'
import { pageHref } from '@/app/route'
import { useOpenComposer } from '@/features/composer/context'
import { PreviewDialog } from '@/features/targets/PreviewDialog'
import type { Account, Target } from '@/lib/api'
import { cn } from '@/lib/utils'

import { tonight } from './logic'

const DOT: Partial<Record<Target['status'], string>> = {
  published: 'bg-status-published',
  failed: 'bg-status-failed',
  manual_required: 'bg-status-manual',
}

/** Today's slots per account: filled ones show the video, empty future ones can be filled. */
export function Tonight({
  accounts,
  today,
  now,
}: {
  accounts: Account[]
  today: Target[]
  now: Date
}) {
  const openComposer = useOpenComposer()
  const [preview, setPreview] = useState<Target | null>(null)
  const { times, rows } = tonight(accounts, today, now)
  const cells = rows.flatMap((r) => [...r.cells.values()])
  const filled = cells.filter((c) => c.target).length

  return (
    <section className="bg-card shadow-card space-y-4 rounded-3xl border p-5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="font-display text-lg font-bold tracking-tight">Slot hari ini</h2>
        <p className="text-muted-foreground text-[13px]">
          {rows.length
            ? `${filled} dari ${cells.length} slot terisi · klik slot kosong untuk mengisi`
            : 'Belum ada akun terhubung yang posting hari ini.'}
        </p>
        {!rows.length && (
          <a
            href={pageHref('akun')}
            className="text-primary text-[13px] font-medium hover:underline"
          >
            Atur di Akun &amp; slot
          </a>
        )}
      </div>
      {rows.length > 0 && (
        <div className="-mx-5 overflow-x-auto px-5">
          <table className="w-full min-w-[560px] table-fixed border-separate border-spacing-1.5">
            <thead>
              <tr>
                <th className="w-28" />
                {times.map((t) => (
                  <th
                    key={t}
                    scope="col"
                    className="font-display text-muted-foreground text-center text-[13px] font-bold tabular-nums"
                  >
                    {t.replace(':', '.')}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ account, cells }) => (
                <tr key={account.id}>
                  <th scope="row" className="text-left">
                    <span className="inline-flex items-center gap-2 text-[13px] font-semibold">
                      <AccountAvatar account={account} className="size-6" />
                      {account.label}
                    </span>
                  </th>
                  {times.map((time) => {
                    const cell = cells.get(time)
                    if (!cell) return <td key={time} />
                    const t = cell.target
                    if (t)
                      return (
                        <td key={time}>
                          <button
                            type="button"
                            onClick={() => setPreview(t)}
                            title={t.caption}
                            className="bg-muted hover:bg-accent flex h-14 w-full items-center gap-2 rounded-xl p-1.5 text-left transition-colors"
                          >
                            {t.media.public_url ? (
                              <video
                                src={t.media.public_url}
                                preload="metadata"
                                muted
                                aria-hidden
                                className="aspect-[9/16] h-full shrink-0 rounded-md object-cover"
                              />
                            ) : (
                              <span className="bg-background aspect-[9/16] h-full shrink-0 rounded-md" />
                            )}
                            <span className="min-w-0 text-[11px] leading-tight">
                              <span
                                className={cn(
                                  'mb-0.5 inline-block size-1.5 rounded-full',
                                  DOT[t.status] ?? 'bg-status-scheduled',
                                )}
                              />
                              <span className="line-clamp-2">{t.caption || 'Tanpa caption'}</span>
                            </span>
                          </button>
                        </td>
                      )
                    return (
                      <td key={time}>
                        {cell.past ? (
                          <span className="text-muted-foreground/60 flex h-14 items-center justify-center rounded-xl text-[12px]">
                            lewat
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openComposer({ accountIds: [account.id], at: cell.at })}
                            aria-label={`Isi slot ${time.replace(':', '.')} ${account.label}`}
                            className="border-input text-muted-foreground hover:border-primary hover:bg-primary/10 hover:text-primary flex h-14 w-full items-center justify-center gap-1 rounded-xl border-2 border-dashed text-[12px] font-semibold transition-colors"
                          >
                            <Plus aria-hidden className="size-3.5" /> Isi
                          </button>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {preview && (
        <PreviewDialog target={preview} open onOpenChange={(o) => !o && setPreview(null)} />
      )}
    </section>
  )
}
