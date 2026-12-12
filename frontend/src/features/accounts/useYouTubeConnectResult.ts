import { useEffect } from 'react'
import { toast } from 'sonner'

/** After Google's consent screen the backend sends the browser to /?youtube=…#/akun. */
export function useYouTubeConnectResult() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const ok = params.get('youtube')
    const error = params.get('youtube_error')
    if (!ok && !error) return
    if (ok) toast.success(`YouTube API tersambung ke ${ok}.`)
    if (error) toast.error(error)
    window.history.replaceState(null, '', window.location.pathname + window.location.hash)
  }, [])
}
