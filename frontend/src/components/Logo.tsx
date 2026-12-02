import { cn } from '@/lib/utils'

/** Brand mark (a play button in a rounded square) plus the name. */
export function Logo({ className, mark = false }: { className?: string; mark?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <svg viewBox="0 0 24 24" aria-hidden className="text-primary size-7 shrink-0">
        <rect width="24" height="24" rx="7" fill="currentColor" />
        <path d="M9.5 7.2v9.6l7.6-4.8z" className="fill-primary-foreground" />
        <circle cx="6.6" cy="6.6" r="1.6" className="fill-primary-foreground" opacity=".55" />
      </svg>
      {!mark && <span className="text-[17px] font-semibold tracking-tight">Schedler</span>}
    </span>
  )
}
