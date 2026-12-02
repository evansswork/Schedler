import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'

import { api, type Media } from '@/lib/api'

import { useOpenComposer } from './context'

/** Start downloading pasted TikTok links, then open the composer with those videos. */
export function usePasteLinks() {
  const openComposer = useOpenComposer()
  return useMutation({
    mutationFn: (urls: string[]) =>
      api<Media[]>('/media/links', { method: 'POST', json: { urls } }),
    onSuccess: (added) => {
      toast.success(`${added.length} video sedang diunduh.`)
      openComposer({ added })
    },
    onError: (err) => toast.error(err.message),
  })
}
