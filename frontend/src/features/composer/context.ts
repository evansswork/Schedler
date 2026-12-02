import { createContext, useContext } from 'react'

import type { Media } from '@/lib/api'

/**
 * Opens the composer prefilled: "Isi slot" passes accounts + time, "Duplikat" passes the
 * video, its text and the account, `added` brings videos from pasted links, `upload`
 * opens the MP4 tab. Time is left to "Slot berikutnya" unless `at` is given.
 */
export type ComposerPreset = {
  accountIds?: string[]
  added?: Media[] // videos just created from pasted links
  upload?: boolean
  at?: string // UTC ISO
  media?: Media
  caption?: string
  title?: string | null
}

export const ComposerContext = createContext<(preset?: ComposerPreset) => void>(() => {})

export const useOpenComposer = () => useContext(ComposerContext)
