import { Plus } from 'lucide-react'

import { cn } from '@/lib/utils'

import { ICONS, pageHref, type Page } from './route'

const SHORT: Record<Page, string> = {
  beranda: 'Beranda',
  buat: 'Buat',
  kalender: 'Kalender',
  antrian: 'Antrian',
  unduh: 'Unduh',
  perhatian: 'Perhatian',
  akun: 'Akun',
  aktivitas: 'Aktivitas',
  pengaturan: 'Pengaturan',
}

export function Count({ n, className }: { n: number; className?: string }) {
  if (!n) return null
  return (
    <span
      className={cn(
        'bg-status-failed text-background rounded-full px-1.5 text-[11px] leading-4 font-medium tabular-nums',
        className,
      )}
    >
      {n}
    </span>
  )
}

type BarProps = { page: Page; attention: number; onCreate: () => void }

/** Phone navigation (DESIGN §2): Beranda, Antrian, +Buat, Unduh, Kalender, Perhatian. */
export function TabBar({ page, attention, onCreate }: BarProps) {
  return (
    <nav
      aria-label="Menu utama"
      className="bg-background/80 fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-6 border-t backdrop-blur-md lg:hidden"
    >
      {(['beranda', 'antrian'] as const).map((p) => (
        <TabLink key={p} page={p} current={page} />
      ))}
      <button
        type="button"
        onClick={onCreate}
        className="text-primary flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium"
      >
        <span className="bg-sunset shadow-glow flex size-11 -translate-y-2 items-center justify-center rounded-2xl text-white">
          <Plus aria-hidden className="size-5" />
        </span>
        Buat
      </button>
      {(['unduh', 'kalender', 'perhatian'] as const).map((p) => (
        <TabLink key={p} page={p} current={page} count={p === 'perhatian' ? attention : 0} />
      ))}
    </nav>
  )
}

function TabLink({ page, current, count = 0 }: { page: Page; current: Page; count?: number }) {
  const Icon = ICONS[page]
  return (
    <a
      href={pageHref(page)}
      aria-current={page === current ? 'page' : undefined}
      className={cn(
        'text-muted-foreground relative flex flex-col items-center justify-center gap-1 text-[11px]',
        page === current && 'text-foreground font-medium',
      )}
    >
      <Icon aria-hidden className="size-5" />
      {SHORT[page]}
      <Count n={count} className="absolute top-1.5 left-1/2 ml-1.5" />
    </a>
  )
}
