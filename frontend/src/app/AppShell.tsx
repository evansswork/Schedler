import { useMutation, useQueryClient } from '@tanstack/react-query'
import { LogOut, Plus, Settings } from 'lucide-react'
import { useCallback, useState } from 'react'

import { Logo } from '@/components/Logo'
import { AccountAvatar } from '@/components/AccountAvatar'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { AccountsPage } from '@/features/accounts/AccountsPage'
import { ActivityPage } from '@/features/activity/ActivityPage'
import { AttentionPage } from '@/features/attention/AttentionPage'
import { DownloadPage } from '@/features/download/DownloadPage'
import { HomePage } from '@/features/home/HomePage'
import { useAttention } from '@/features/attention/useAttention'
import { CalendarPage } from '@/features/calendar/CalendarPage'
import { ComposePage } from '@/features/composer/ComposePage'
import { ComposerContext, type ComposerPreset } from '@/features/composer/context'
import { GlobalPaste } from '@/features/composer/GlobalPaste'
import { HealthPill } from '@/features/health/HealthPill'
import { useHealth } from '@/features/health/useHealth'
import { QueuePage } from '@/features/queue/QueuePage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { api, type Me } from '@/lib/api'
import { cn } from '@/lib/utils'

import { Count, TabBar } from './Navigation'
import { ICONS, PAGES, pageHref, usePage, type Page } from './route'
import { useShortcuts } from './shortcuts'

export function AppShell({ me }: { me: Me }) {
  const queryClient = useQueryClient()
  const page = usePage()
  const [preset, setPreset] = useState<ComposerPreset | null>(null)
  // Clicking an account (sidebar or chips) shows only its posts and empty slots.
  const [accountId, setAccountId] = useState<string | null>(null)
  const attention = useAttention()
  const accounts = attention.accounts
  const logout = useMutation({
    mutationFn: () => api<undefined>('/auth/logout', { method: 'POST' }),
    onSuccess: () => queryClient.clear(),
  })
  // Every "Buat post", "Isi slot" and "Duplikat" goes to the Buat post page.
  const openComposer = useCallback(() => {
    window.location.hash = pageHref('buat')
  }, [])
  const fillSlot = useCallback((p?: ComposerPreset) => {
    setPreset(p ?? null)
    window.location.hash = pageHref('buat')
  }, [])
  const presetUsed = useCallback(() => setPreset(null), [])
  const filter = {
    accounts: accounts.data ?? [],
    accountId,
    onAccount: setAccountId,
    onFillSlot: fillSlot,
  }
  const health = useHealth()
  const meters = new Map(health.data?.accounts.map((a) => [a.id, a]))

  useShortcuts(openComposer)

  const pages = (Object.keys(PAGES) as Page[]).filter((p) => p !== 'buat') // the button above

  return (
    <ComposerContext.Provider value={fillSlot}>
      <GlobalPaste />
      <div className="flex min-h-svh flex-col">
        {me.dry_run && (
          <p
            role="status"
            className="border-status-waiting/30 bg-status-waiting/10 text-status-waiting border-b px-4 py-1.5 text-[13px]"
          >
            Mode uji aktif: nggak ada yang beneran diposting.
          </p>
        )}
        <div className="flex flex-1">
          <aside
            data-theme="dark"
            className="bg-sidebar text-foreground sticky top-0 hidden h-svh w-60 shrink-0 flex-col overflow-y-auto border-r lg:flex"
          >
            <div className="px-4 py-4">
              <Logo />
            </div>
            <div className="px-3">
              <Button
                asChild
                size="lg"
                className={cn(
                  'h-10 w-full justify-start rounded-xl',
                  page === 'buat' && 'ring-2 ring-white/40',
                )}
              >
                <a href={pageHref('buat')} aria-current={page === 'buat' ? 'page' : undefined}>
                  <Plus aria-hidden /> Buat post
                  <kbd className="ml-auto text-[11px] opacity-70">N</kbd>
                </a>
              </Button>
            </div>
            <nav aria-label="Menu utama" className="mt-3 space-y-0.5 px-3">
              {pages.map((p) => {
                const Icon = ICONS[p]
                return (
                  <a
                    key={p}
                    href={pageHref(p)}
                    aria-current={page === p ? 'page' : undefined}
                    className={cn(
                      'hover:bg-accent text-muted-foreground hover:text-foreground flex h-9 items-center gap-2.5 rounded-lg px-2.5 transition-colors',
                      page === p &&
                        'bg-accent text-foreground font-medium shadow-[inset_2px_0_0_#f97316]',
                    )}
                  >
                    <Icon aria-hidden className="size-4" /> {PAGES[p]}
                    {p === 'perhatian' && <Count n={attention.count} className="ml-auto" />}
                  </a>
                )
              })}
            </nav>
            <div className="mt-6 border-t px-4 pt-4">
              <p className="text-muted-foreground mb-2 text-[11px] tracking-wide uppercase">Akun</p>
              {accounts.isPending ? (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-20" />
                </div>
              ) : (
                <ul className="space-y-0.5">
                  {accounts.data?.map((a) => {
                    const m = meters.get(a.id)
                    return (
                      <li key={a.id}>
                        <button
                          type="button"
                          aria-pressed={accountId === a.id}
                          onClick={() => setAccountId(accountId === a.id ? null : a.id)}
                          title={`Tampilkan post ${a.label} saja`}
                          className="hover:bg-accent aria-pressed:bg-primary/10 aria-pressed:text-primary -mx-2 flex h-9 w-[calc(100%+1rem)] items-center gap-2 rounded-md px-2 text-left transition-colors"
                        >
                          <AccountAvatar account={a} className="size-6" />
                          <span className="truncate">{a.label}</span>
                          <span
                            className={cn(
                              'text-muted-foreground ml-auto shrink-0 text-[12px] tabular-nums',
                              m && m.connected && m.used >= m.limit * 0.8 && 'text-status-waiting',
                            )}
                          >
                            {!a.connected ? 'belum terhubung' : m ? `${m.used}/${m.limit}` : ''}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
              {accounts.isError && (
                <p className="text-destructive text-[13px]">{accounts.error.message}</p>
              )}
            </div>
            <div className="mt-auto p-3">
              <Button
                variant="ghost"
                size="lg"
                className="text-muted-foreground w-full justify-start"
                onClick={() => logout.mutate()}
              >
                <LogOut aria-hidden /> Keluar
              </Button>
            </div>
          </aside>

          <div className="min-w-0 flex-1 pb-16 lg:pb-0">
            <header className="bg-background/75 sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b px-4 backdrop-blur-md lg:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <Logo mark className="lg:hidden" />
                <h1 className="font-display truncate text-2xl font-bold tracking-tight">
                  {PAGES[page]}
                </h1>
              </div>
              <div className="flex items-center gap-1">
                <HealthPill />
                <Button asChild variant="ghost" size="icon-lg" className="size-11 lg:hidden">
                  <a href={pageHref('pengaturan')} aria-label="Pengaturan">
                    <Settings aria-hidden />
                  </a>
                </Button>
              </div>
            </header>
            <main className="p-4 lg:p-6">
              {page === 'beranda' && <HomePage />}
              {page === 'buat' && (
                <ComposePage
                  accounts={accounts.data ?? []}
                  preset={preset}
                  onPresetUsed={presetUsed}
                />
              )}
              {page === 'kalender' && <CalendarPage {...filter} />}
              {page === 'antrian' && <QueuePage onCreate={openComposer} {...filter} />}
              {page === 'unduh' && <DownloadPage />}
              {page === 'perhatian' && <AttentionPage />}
              {page === 'aktivitas' && <ActivityPage />}
              {page === 'akun' && (
                <AccountsPage
                  onShowQueue={(id) => {
                    setAccountId(id)
                    window.location.hash = pageHref('antrian')
                  }}
                />
              )}
              {page === 'pengaturan' && <SettingsPage onLogout={() => logout.mutate()} />}
            </main>
          </div>
        </div>

        <TabBar page={page} attention={attention.count} onCreate={openComposer} />
      </div>
    </ComposerContext.Provider>
  )
}
