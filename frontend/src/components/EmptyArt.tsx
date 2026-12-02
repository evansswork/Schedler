import { useId } from 'react'

import { cn } from '@/lib/utils'

/** Small brand illustration for empty states: three vertical videos fanned out. */
export function EmptyArt({ className }: { className?: string }) {
  const id = useId()
  return (
    <svg viewBox="0 0 140 110" aria-hidden className={cn('h-24 w-auto', className)}>
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f97316" />
          <stop offset=".55" stopColor="#e11d48" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <ellipse cx="70" cy="100" rx="52" ry="6" className="fill-foreground/10" />
      <rect
        x="20"
        y="18"
        width="40"
        height="72"
        rx="9"
        transform="rotate(-12 40 54)"
        className="fill-muted stroke-border"
      />
      <rect
        x="80"
        y="18"
        width="40"
        height="72"
        rx="9"
        transform="rotate(12 100 54)"
        className="fill-muted stroke-border"
      />
      <rect x="48" y="10" width="44" height="80" rx="10" fill={`url(#${id}a)`} />
      <circle cx="70" cy="50" r="11" fill="#fff" opacity=".95" />
      <path d="M67 44.5v11l8.5-5.5z" fill="#e11d48" />
      <circle cx="116" cy="16" r="2.5" fill="#f97316" />
      <circle cx="24" cy="24" r="2" fill="#a855f7" />
      <path d="M122 30l1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5z" fill="#f43f5e" />
    </svg>
  )
}
