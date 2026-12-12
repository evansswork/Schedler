import { Copy, ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import { Card } from './ConnectionCards'
import { useSaveSetting, type Config } from './useConfig'

const CREDENTIALS_URL = 'https://console.cloud.google.com/apis/credentials'

/** Google OAuth client for the YouTube Data API: playlists, tags, custom thumbnails. */
export function GoogleCard({ config }: { config: Config }) {
  const [clientId, setClientId] = useState(config.google_client_id)
  const [secret, setSecret] = useState('')
  const save = useSaveSetting<{ client_id: string; client_secret: string | null }, Config>(
    'google',
    () => 'Client Google disimpan. Sambungkan channel di Akun & slot.',
  )
  const has = Boolean(config.google_client_id && config.google_secret_hint)
  const copy = () =>
    void navigator.clipboard
      .writeText(config.google_redirect_uri)
      .then(() => toast.success('Redirect URI disalin.'))
  return (
    <Card title="YouTube API (Google)" ok={has} status={has ? 'Siap' : 'Belum diatur'}>
      <p className="text-muted-foreground text-[13px]">
        Untuk playlist, tag dan thumbnail custom. Upload video tetap lewat Buffer.
      </p>
      <div className="space-y-1.5">
        <Label htmlFor="g-redirect">Redirect URI (tempel di Google Cloud)</Label>
        <div className="flex gap-2">
          <Input id="g-redirect" readOnly value={config.google_redirect_uri} className="h-10" />
          <Button type="button" variant="outline" size="lg" className="h-10" onClick={copy}>
            <Copy aria-hidden /> Salin
          </Button>
        </div>
      </div>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate(
            { client_id: clientId.trim(), client_secret: secret.trim() || null },
            { onSuccess: () => setSecret('') },
          )
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="g-id">Client ID</Label>
          <Input
            id="g-id"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            placeholder="…apps.googleusercontent.com"
            className="h-10"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="g-secret">Client Secret</Label>
          <Input
            id="g-secret"
            type="password"
            autoComplete="off"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            placeholder={
              config.google_secret_hint ? `Tersimpan ${config.google_secret_hint}` : 'GOCSPX-…'
            }
            className="h-10"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="submit"
            size="lg"
            className="h-10 rounded-xl"
            disabled={
              clientId.trim().length < 10 ||
              (!secret.trim() && !config.google_secret_hint) ||
              save.isPending
            }
          >
            Simpan
          </Button>
          <a
            href={CREDENTIALS_URL}
            target="_blank"
            rel="noreferrer"
            className="text-primary inline-flex items-center gap-1 text-[13px] font-medium"
          >
            Buka Google Cloud <ExternalLink aria-hidden className="size-3.5" />
          </a>
        </div>
      </form>
    </Card>
  )
}
