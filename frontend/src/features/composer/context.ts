import { createContext, useContext } from 'react'

import type { Media } from '@/lib/api'

/**
 * Opens the composer prefilled: "Isi slot" passes accounts + time, "Duplikat" passes the
 * video, its text and the account (time left to "Slot berikutnya").
 */
export type ComposerPreset = {
  accountIds: string[]
  at?: string // UTC ISO
  media?: Media
  caption?: string
  title?: string | null
}

export const ComposerContext = createContext<(preset?: ComposerPreset) => void>(() => {})

export const useOpenComposer = () => useContext(ComposerContext)
