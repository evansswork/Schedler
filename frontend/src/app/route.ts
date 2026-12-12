import {
  CalendarDays,
  CircleAlert,
  Download,
  History,
  House,
  ListVideo,
  Plus,
  Settings,
  UserCog,
} from 'lucide-react'
import { useSyncExternalStore, type ComponentType } from 'react'

export const PAGES = {
  beranda: 'Beranda',
  buat: 'Buat post',
  kalender: 'Kalender',
  antrian: 'Antrian',
  unduh: 'Unduh TikTok',
  perhatian: 'Perlu perhatian',
  akun: 'Akun & slot',
  aktivitas: 'Aktivitas',
  pengaturan: 'Pengaturan',
} as const
export type Page = keyof typeof PAGES

export const ICONS: Record<Page, ComponentType<{ className?: string; 'aria-hidden'?: boolean }>> = {
  beranda: House,
  buat: Plus,
  kalender: CalendarDays,
  antrian: ListVideo,
  unduh: Download,
  perhatian: CircleAlert,
  akun: UserCog,
  aktivitas: History,
  pengaturan: Settings,
}

/** "#/antrian" → "antrian"; anything unknown falls back to Beranda. */
export function parsePage(hash: string): Page {
  const name = hash.replace(/^#\/?/, '')
  return Object.hasOwn(PAGES, name) ? (name as Page) : 'beranda'
}

export const pageHref = (page: Page) => `#/${page}`

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function usePage(): Page {
  return useSyncExternalStore(subscribe, () => parsePage(window.location.hash))
}
