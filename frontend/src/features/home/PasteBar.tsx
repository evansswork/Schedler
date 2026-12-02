import { Link2, Upload } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { useOpenComposer } from '@/features/composer/context'
import { parseLinks } from '@/features/composer/logic'
import { usePasteLinks } from '@/features/composer/usePasteLinks'

/** Paste-and-go from the home page: TikTok links open the composer with those videos. */
export function PasteBar() {
  const openComposer = useOpenComposer()
  const paste = usePasteLinks()
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)

  function submit() {
    const { valid, invalid } = parseLinks(text)
    if (!valid.length) {
      setError(
        invalid.length ? `Ini bukan link video TikTok: ${invalid[0]}` : 'Tempel link TikTok dulu.',
      )
      return
    }
    setError(invalid.length ? `${invalid.length} baris dilewati karena bukan link TikTok.` : null)
    paste.mutate(valid, { onSuccess: () => setText('') })
  }

  return (
    <div className="space-y-1.5">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
        className="border-input bg-card focus-within:border-primary shadow-card flex flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed p-2 pl-4 transition-colors focus-within:border-solid sm:flex-nowrap"
      >
        <Link2 aria-hidden className="text-muted-foreground size-5 shrink-0" />
        <label htmlFor="paste-links" className="sr-only">
          Link TikTok
        </label>
        <input
          id="paste-links"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Tempel link TikTok di sini…"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'paste-error' : undefined}
          className="placeholder:text-muted-foreground h-10 min-w-0 flex-1 bg-transparent text-[15px] outline-none"
        />
        <div className="flex w-full gap-2 sm:w-auto">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-10 flex-1 rounded-xl sm:flex-none"
            onClick={() => openComposer({ upload: true })}
          >
            <Upload aria-hidden /> Upload MP4
          </Button>
          <Button
            type="submit"
            size="lg"
            disabled={paste.isPending}
            className="h-10 flex-1 rounded-xl px-4 sm:flex-none"
          >
            {paste.isPending ? 'Mengunduh…' : 'Jadwalkan otomatis'}
          </Button>
        </div>
      </form>
      {error && (
        <p id="paste-error" role="alert" className="text-destructive px-2 text-[13px]">
          {error}
        </p>
      )}
    </div>
  )
}
