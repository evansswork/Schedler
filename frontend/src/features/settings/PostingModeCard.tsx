import { FlaskConical, Rocket } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

import { useSaveSetting, type Config } from './useConfig'

/** Mode uji on/off. Going live asks first: from then on posts really go out. */
export function PostingModeCard({ config }: { config: Config }) {
  const [confirm, setConfirm] = useState(false)
  const save = useSaveSetting<{ enabled: boolean }, Config>('dry-run', (c) =>
    c.dry_run
      ? 'Mode uji aktif lagi. Nggak ada yang beneran diposting.'
      : 'Posting beneran sudah aktif.',
  )
  const live = !config.dry_run
  return (
    <section
      className={cn(
        'relative overflow-hidden rounded-3xl border p-5 xl:col-span-2',
        live
          ? 'bg-sunset-hero shadow-glow-strong border-transparent text-white'
          : 'bg-card shadow-card',
      )}
    >
      <div className="flex flex-wrap items-center gap-4">
        <span
          className={cn(
            'flex size-12 items-center justify-center rounded-2xl',
            live ? 'bg-white/20' : 'bg-status-waiting/15 text-status-waiting',
          )}
        >
          {live ? (
            <Rocket aria-hidden className="size-6" />
          ) : (
            <FlaskConical aria-hidden className="size-6" />
          )}
        </span>
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="font-display text-xl font-extrabold tracking-tight">
            {live ? 'Posting beneran aktif' : 'Mode uji'}
          </p>
          <p className={cn('text-[13px]', live ? 'opacity-90' : 'text-muted-foreground')}>
            {live
              ? 'Post terjadwal tayang di akun asli. Kembali ke mode uji nggak menarik post yang sudah ada di Buffer.'
              : 'Semua jalan seperti biasa, tapi nggak ada yang beneran diposting. Cocok untuk mencoba.'}
          </p>
        </div>
        {live ? (
          <button
            type="button"
            disabled={save.isPending}
            onClick={() => save.mutate({ enabled: true })}
            className="h-10 rounded-xl bg-white/20 px-4 text-[13px] font-semibold transition hover:bg-white/30"
          >
            Kembali ke mode uji
          </button>
        ) : (
          <Button size="lg" className="h-10 rounded-xl px-4" onClick={() => setConfirm(true)}>
            <Rocket aria-hidden /> Mulai posting beneran
          </Button>
        )}
      </div>
      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mulai posting beneran?</DialogTitle>
            <DialogDescription>
              Mulai sekarang, post dikirim ke akun aslimu sesuai jadwal, termasuk post yang dibuat
              selama mode uji (yang belum tayang dikirim ulang ke Buffer). Batalkan dulu post uji
              yang nggak mau kamu tayangkan.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" size="lg">
                Batal
              </Button>
            </DialogClose>
            <Button
              size="lg"
              disabled={save.isPending}
              onClick={() =>
                save.mutate({ enabled: false }, { onSuccess: () => setConfirm(false) })
              }
            >
              Ya, posting beneran
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
