import { useQuery } from '@tanstack/react-query'
import { Check, ChevronRight, ExternalLink } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { BufferKeyForm } from '@/features/settings/ConnectionCards'
import { useConfig } from '@/features/settings/useConfig'
import { api, type Account, type BufferChannel } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'
import { cn } from '@/lib/utils'

function Step({
  n,
  done,
  title,
  children,
}: {
  n: number
  done: boolean
  title: string
  children: ReactNode
}) {
  return (
    <li className="flex gap-3">
      <span
        className={cn(
          'font-display flex size-8 shrink-0 items-center justify-center rounded-full text-[14px] font-bold',
          done ? 'bg-sunset shadow-glow text-white' : 'bg-muted text-muted-foreground',
        )}
      >
        {done ? <Check aria-hidden className="size-4" /> : n}
      </span>
      <div className="min-w-0 flex-1 space-y-2 pt-1">
        <p
          className={cn('font-semibold', done && 'text-muted-foreground line-through decoration-1')}
        >
          {title}
        </p>
        {!done && children}
      </div>
    </li>
  )
}

/** "Sambungkan akun dalam 3 langkah": everything needed to post, from this page. */
export function ConnectGuide({ accounts }: { accounts: Account[] }) {
  const config = useConfig()
  const hasKey = Boolean(config.data?.buffer_key_hints.length)
  const channels = useQuery({
    queryKey: queryKeys.bufferChannels,
    queryFn: () => api<BufferChannel[]>('/accounts/buffer-channels'),
    enabled: hasKey,
    retry: false,
  })
  const connected = accounts.filter((a) => a.connected).length
  // Once something is connected the guide folds into one button; it opens again on click.
  const [open, setOpen] = useState(false)
  if (!config.data || (hasKey && connected === accounts.length)) return null
  if (hasKey && connected > 0 && !open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="bg-card shadow-card hover:border-primary/50 flex h-11 w-fit items-center gap-3 rounded-2xl border px-4 text-[13px] transition-colors md:col-span-2 xl:col-span-3"
      >
        <span aria-hidden className="flex">
          {accounts.map((a) => (
            <span
              key={a.id}
              className={cn(
                'ring-card -ml-1 size-2.5 rounded-full ring-2 first:ml-0',
                a.connected ? 'bg-status-published' : 'bg-border',
              )}
            />
          ))}
        </span>
        {connected} dari {accounts.length} akun siap · Sambungkan {accounts.length - connected} lagi
        <ChevronRight aria-hidden className="text-primary size-4" />
      </button>
    )

  return (
    <section className="bg-card shadow-card relative overflow-hidden rounded-3xl border p-5 md:col-span-2 xl:col-span-3">
      <span aria-hidden className="bg-sunset absolute inset-x-0 top-0 h-1" />
      <div className="mb-4 space-y-1">
        <h2 className="font-display text-xl font-extrabold tracking-tight">
          Sambungkan akun dalam 3 langkah
        </h2>
        <p className="text-muted-foreground text-[13px]">
          Semua lewat Buffer (gratis): Schedler mengirim videonya, Buffer yang memposting.
        </p>
      </div>
      <ol className="space-y-4">
        <Step
          n={1}
          done={Boolean(channels.data?.length)}
          title="Hubungkan Instagram, YouTube dan TikTok di Buffer"
        >
          <a
            href="https://publish.buffer.com"
            target="_blank"
            rel="noreferrer"
            className="text-primary inline-flex items-center gap-1 text-[13px] font-medium hover:underline"
          >
            Buka Buffer → Channels → Connect <ExternalLink aria-hidden className="size-3.5" />
          </a>
          <p className="text-muted-foreground text-[12px]">
            Paket gratis Buffer: maksimal 3 channel. Instagram harus akun Creator atau Business.
          </p>
        </Step>
        <Step n={2} done={hasKey} title="Tempel API key Buffer">
          <BufferKeyForm config={config.data} compact />
        </Step>
        <Step
          n={3}
          done={hasKey && connected === accounts.length}
          title={`Pilih channel untuk tiap akun di bawah (${connected} dari ${accounts.length} tersambung)`}
        >
          <p className="text-muted-foreground text-[13px]">
            Klik <b>Pilih channel</b> (atau <b>Lewat Buffer</b> untuk Instagram) di kartu akunnya.
          </p>
        </Step>
      </ol>
    </section>
  )
}
