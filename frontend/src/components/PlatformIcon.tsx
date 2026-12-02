import type { Platform } from '@/lib/api'
import { cn } from '@/lib/utils'

const BG: Record<Platform, string> = {
  ig: 'bg-[radial-gradient(circle_at_30%_110%,#fdc468,#e1306c_55%,#833ab4)]',
  youtube: 'bg-platform-yt',
  tiktok:
    'bg-neutral-950 shadow-[inset_-1.5px_0_0_var(--platform-tt-2),inset_1.5px_0_0_var(--platform-tt)]',
}

/** Round platform badge with a simple white glyph; decorative, pair it with a name. */
export function PlatformIcon({ platform, className }: { platform: Platform; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex size-4 shrink-0 items-center justify-center rounded-full',
        BG[platform],
        className,
      )}
    >
      <svg viewBox="0 0 16 16" className="size-[62%]" fill="none" stroke="#fff" strokeWidth="1.8">
        {platform === 'ig' && (
          <>
            <rect x="2" y="2" width="12" height="12" rx="3.5" />
            <circle cx="8" cy="8" r="2.8" />
          </>
        )}
        {platform === 'youtube' && <path d="M5.5 3.5v9l7-4.5z" fill="#fff" stroke="none" />}
        {platform === 'tiktok' && (
          <path d="M9 2v8.2a2.6 2.6 0 1 1-2.2-2.6M9 2c.4 1.9 1.7 3 3.6 3.2" />
        )}
      </svg>
    </span>
  )
}
