import { useId } from 'react'

import { cn } from '@/lib/utils'

/** Brand mark (a play button on a sunset square) plus the name. */
export function Logo({ className, mark = false }: { className?: string; mark?: boolean }) {
  const id = useId()
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg
        viewBox="0 0 24 24"
        aria-hidden
        className="size-8 shrink-0 drop-shadow-[0_6px_14px_rgb(244_63_94_/_0.45)]"
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f97316" />
            <stop offset="1" stopColor="#e11d48" />
          </linearGradient>
        </defs>
        <rect width="24" height="24" rx="7" fill={`url(#${id})`} />
        <path d="M9.5 7.2v9.6l7.6-4.8z" fill="#fff" />
        <circle cx="6.6" cy="6.6" r="1.6" fill="#fff" opacity=".55" />
      </svg>
      {!mark && (
        <span className="font-display text-[20px] font-extrabold tracking-tight">Schedler</span>
      )}
    </span>
  )
}
