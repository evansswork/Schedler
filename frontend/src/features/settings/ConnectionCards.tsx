import { CheckCircle2, ExternalLink, KeyRound, LogOut, Send } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

import { useSaveSetting, type Config } from './useConfig'

const BUFFER_KEY_URL = 'https://publish.buffer.com/settings/api'

export function Card({
  title,
  ok,
  status,
  children,
}: {
  title: string
  ok: boolean
  status: string
  children: ReactNode
}) {
  return (
    <section className="bg-card shadow-card space-y-4 rounded-2xl border p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-lg font-bold tracking-tight">{title}</h2>
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium',
            ok ? 'text-status-published' : 'text-muted-foreground',
          )}
        >
          {ok && <CheckCircle2 aria-hidden className="size-3.5" />}
          {status}
        </span>
      </div>
      {children}
    </section>
  )
}

/** Buffer API key: pasted here, checked against Buffer, stored encrypted. */
export function BufferKeyForm({ config, compact = false }: { config: Config; compact?: boolean }) {
  const [key, setKey] = useState('')
  const save = useSaveSetting<{ api_key: string }, { channels: number }>(
    'buffer',
    (r) => `Buffer tersambung. ${r.channels} channel ditemukan.`,
  )
  const has = config.buffer_key_hints.length > 0
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (key.trim()) save.mutate({ api_key: key.trim() }, { onSuccess: () => setKey('') })
      }}
    >
      {!compact && <Label htmlFor="buffer-key">{has ? 'Ganti API key' : 'API key Buffer'}</Label>}
      <div className="flex gap-2">
        <Input
          id="buffer-key"
          type="password"
          autoComplete="off"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder={has ? `Tersimpan ${config.buffer_key_hints[0]}` : 'Tempel API key Buffer'}
          className="h-10"
        />
        <Button
          type="submit"
          size="lg"
          className="h-10 shrink-0 rounded-xl"
          disabled={!key.trim() || save.isPending}
        >
          <KeyRound aria-hidden /> {save.isPending ? 'Mengecek…' : 'Simpan & cek'}
        </Button>
      </div>
      <p className="text-muted-foreground text-[12px]">
        Ambil di{' '}
        <a
          href={BUFFER_KEY_URL}
          target="_blank"
          rel="noreferrer"
          className="text-primary inline-flex items-center gap-0.5 hover:underline"
        >
          publish.buffer.com/settings/api <ExternalLink aria-hidden className="size-3" />
        </a>
        . Disimpan terenkripsi, nggak pernah ditampilkan lagi.
      </p>
    </form>
  )
}

export function BufferCard({ config }: { config: Config }) {
  const has = config.buffer_key_hints.length > 0
  return (
    <Card
      title="Buffer"
      ok={has}
      status={has ? `Tersambung ${config.buffer_key_hints[0]}` : 'Belum diatur'}
    >
      <p className="text-muted-foreground text-[13px]">
        Jalur posting untuk Instagram, YouTube dan TikTok. Setelah key tersimpan, pilih channel tiap
        akun di Akun &amp; slot.
      </p>
      <BufferKeyForm config={config} />
    </Card>
  )
}

export function TelegramCard({
  config,
  onTest,
  testing,
}: {
  config: Config
  onTest: () => void
  testing: boolean
}) {
  const [token, setToken] = useState('')
  const [chat, setChat] = useState(config.telegram_chat_id)
  const save = useSaveSetting<{ bot_token: string | null; chat_id: string }, { bot: string }>(
    'telegram',
    (r) => `Telegram tersambung ke @${r.bot}.`,
  )
  const has = Boolean(config.telegram_token_hint && config.telegram_chat_id)
  return (
    <Card title="Telegram" ok={has} status={has ? 'Aktif' : 'Belum diatur'}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate(
            { bot_token: token.trim() || null, chat_id: chat },
            { onSuccess: () => setToken('') },
          )
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="tg-token">Token bot</Label>
          <Input
            id="tg-token"
            type="password"
            autoComplete="off"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder={
              config.telegram_token_hint
                ? `Tersimpan ${config.telegram_token_hint}`
                : 'Dari @BotFather, mis. 123456:ABC…'
            }
            className="h-10"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tg-chat">Chat ID</Label>
          <Input
            id="tg-chat"
            value={chat}
            onChange={(e) => setChat(e.target.value)}
            placeholder="mis. 123456789"
            className="h-10"
          />
          <p className="text-muted-foreground text-[12px]">
            Kirim /start ke bot-mu, lalu buka api.telegram.org/bot&lt;token&gt;/getUpdates dan salin
            angka chat.id.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            size="lg"
            className="h-10 rounded-xl"
            disabled={
              !chat.trim() || (!token.trim() && !config.telegram_token_hint) || save.isPending
            }
          >
            {save.isPending ? 'Mengecek…' : 'Simpan & cek'}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-10 rounded-xl"
            disabled={!has || testing}
            onClick={onTest}
          >
            <Send aria-hidden /> Kirim tes
          </Button>
        </div>
      </form>
    </Card>
  )
}

export function PasswordCard({ onLogout }: { onLogout: () => void }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const save = useSaveSetting<{ current: string; new: string }, undefined>(
    'password',
    () => 'Password dashboard diganti.',
  )
  return (
    <Card title="Password dashboard" ok status="Aman">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate({ current, new: next }, { onSuccess: () => (setCurrent(''), setNext('')) })
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pw-current">Password sekarang</Label>
            <Input
              id="pw-current"
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              className="h-10"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pw-new">Password baru</Label>
            <Input
              id="pw-new"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={next}
              onChange={(e) => setNext(e.target.value)}
              className="h-10"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="submit"
            variant="outline"
            size="lg"
            className="h-10 rounded-xl"
            disabled={!current || next.length < 8 || save.isPending}
          >
            Ganti password
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="lg"
            className="h-10 rounded-xl"
            onClick={onLogout}
          >
            <LogOut aria-hidden /> Keluar
          </Button>
        </div>
        {next && next.length < 8 && (
          <p className="text-muted-foreground text-[12px]">Minimal 8 karakter.</p>
        )}
      </form>
    </Card>
  )
}
