import { useEffect } from 'react'

import { parseLinks } from './logic'
import { usePasteLinks } from './usePasteLinks'

/** Ctrl/⌘+V anywhere outside a text field with TikTok links opens the composer with them. */
export function GlobalPaste() {
  const paste = usePasteLinks()
  const { mutate } = paste
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const el = e.target
      if (
        el instanceof HTMLElement &&
        (el.isContentEditable || /^(INPUT|TEXTAREA)$/.test(el.tagName))
      )
        return
      const { valid } = parseLinks(e.clipboardData?.getData('text') ?? '')
      if (valid.length) {
        e.preventDefault()
        mutate(valid)
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [mutate])
  return null
}
