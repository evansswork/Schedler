import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

import { PlatformIcon } from '@/components/PlatformIcon'
import { Button } from '@/components/ui/button'
import { api, type Account } from '@/lib/api'
import { queryKeys } from '@/lib/queryKeys'

/** Connect a YouTube account to the YouTube Data API (playlists, tags, thumbnails). */
export function YouTubeApiConnect({ account }: { account: Account }) {
  const queryClient = useQueryClient()
  const connect = useMutation({
    mutationFn: () => api<{ url: string }>(`/youtube/connect/${account.id}`),
    onSuccess: ({ url }) => window.location.assign(url),
    onError: (err) => toast.error(err.message),
  })
  const disconnect = useMutation({
    mutationFn: () => api<Account>(`/youtube/connect/${account.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('YouTube API diputus.')
      void queryClient.invalidateQueries({ queryKey: queryKeys.accounts })
    },
    onError: (err) => toast.error(err.message),
  })
  const channel = account.yt_channel_title
  return (
    <div className="flex flex-wrap items-center gap-2">
      <PlatformIcon platform="youtube" className="size-4" />
      <div className="min-w-0 flex-1 text-[13px]">
        <p className="font-medium">YouTube API</p>
        <p className="text-muted-foreground text-[12px]">
          {channel
            ? `Tersambung ke ${channel}: playlist, tag dan thumbnail aktif.`
            : 'Untuk playlist, tag dan thumbnail custom.'}
        </p>
      </div>
      {channel ? (
        <Button
          variant="ghost"
          size="sm"
          disabled={disconnect.isPending}
          onClick={() => disconnect.mutate()}
        >
          Putuskan
        </Button>
      ) : (
        <Button
          variant="outline"
          size="sm"
          disabled={connect.isPending}
          onClick={() => connect.mutate()}
        >
          Sambungkan
        </Button>
      )}
    </div>
  )
}
