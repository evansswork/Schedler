import { useQuery } from '@tanstack/react-query'

import { api } from '@/lib/api'
import type { components } from '@/lib/api-types'
import { queryKeys } from '@/lib/queryKeys'

export type Template = components['schemas']['CaptionTemplate']

export function useTemplates(enabled = true) {
  return useQuery({
    queryKey: queryKeys.templates,
    queryFn: () => api<Template[]>('/templates'),
    enabled,
  })
}

/** Template text added after what is already there, separated by a blank line. */
export const appendBlock = (current: string, block: string) =>
  current.trim() ? `${current.trimEnd()}\n\n${block}` : block
