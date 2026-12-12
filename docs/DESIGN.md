# DESIGN.md: UI/UX spec

Reference: Publer's UX patterns (calendar-first, side composer, per-network customization, AutoSchedule slots). We copy the **patterns**, not Publer's branding, colors, logo or layout pixel-for-pixel. Schedler has its own visual identity.

## 1. Principles

1. **Paste and go.** The fastest path is: paste links → Enter → done. Every other field has a smart default.
2. **Calm by default, loud on failure.** Healthy state is quiet. Failures go to "Perlu perhatian" and to Telegram.
3. **Show the system's state.** Slot usage, quotas, token expiry and processing status are always visible; nothing silently waits.
4. **Phone-friendly.** Every core action works on a 390 px wide screen.
5. **Indonesian, plain words.** No jargon in UI copy ("Terjadwal", not "Queued").

## 2. Layout

- **Desktop (≥ 1024 px):** left sidebar (240 px) + main area. Buat post is its own page (`#/buat`, §3.2).
- **Tablet/phone:** bottom tab bar (Beranda, Antrian, +Buat, Unduh, Kalender, Perhatian); Akun and Aktivitas are linked from Pengaturan. Buat post shows one column at a time (tabs Video / Post / Antrian).
- **Sidebar** is dark in both themes. **Home** is Beranda (§3.0).
- **Paste anywhere:** Ctrl/⌘+V with TikTok links outside a text field starts the download and opens the composer with those videos.
- **Top bar:** page title, view toggles, global "+ Buat post" button (keyboard `N`), health pill (green / amber / red) that opens the health popover.

### Sidebar

```
Schedler
────────────
+ Buat post
Kalender
Antrian
Perlu perhatian (badge count)
Akun & slot
Pengaturan
────────────
AKUN
● IG #1      4/50
● IG #2      2/50
● YT #1      7/10
● YT #2      3/10
● TikTok     5/10
```
Each account row shows its avatar (Buffer channel photo, or initials with a platform dot) plus a usage meter (IG = today's quota; Buffer = queued slots). Click to show only that account in Kalender and Antrian; on phones the same filter is a row of account chips.

## 3. Screens

### 3.0 Beranda (home)

- Greeting (by WIB time, sunset gradient text) and today's date.
- Paste bar: TikTok links → download starts → composer opens with them ("Jadwalkan otomatis"); "Upload MP4" opens the composer on the upload tab.
- Hero "Tayang berikutnya": thumbnail, live countdown, time + caption, account chips, Lihat / Ubah jadwal.
- "7 hari terakhir": tayang / terjadwal / gagal and a bar per day (failed stacked in red).
- "Slot hari ini": one row per connected account posting today, one column per slot time; filled cells show the video (click = preview), empty future cells "+ Isi" open the composer on that slot.

### 3.1 Kalender (home)

- Week view (default; 3 days on phones) and Month view; "Hari ini" button; prev/next.
- Week view is one card per day (no hour grid): weekday, big date, a "YT #1 2/2" badge per YouTube-via-Buffer account (amber at Buffer's 2-a-day cap), then the posts of that day in time order. Today glows; past days are dimmed.
- Each post is a **chip**: platform dot(s), time, first 30 characters of caption, orientation icon. A chip with several targets at the same time shows stacked dots.
- Drag a chip to reschedule (confirm dialog if it was already sent to Buffer; the change syncs automatically).
- Week view chips show a 9:16 thumbnail, time + accounts, one caption line and the status (thumbnail and caption hidden on phones).
- Empty slots (from AutoSchedule) fold into one dashed "+ N slot kosong" per day, below the posts (connected accounts, or only the filtered one). Clicking opens the composer on the earliest of them.
- Filters: account multi-select, status (Terjadwal / Tayang / Gagal).

### 3.2 Buat post page (`#/buat`), the most important screen

Three columns from 1400 px (library | post | queue), two from 1024 px (queue drops below), tabs on phones. Every "Buat post", N, "Isi slot", "Duplikat" and paste-anywhere goes here with its preset.

- **Video library (left):** every video still on the server (`GET /media/library`: TikTok downloads and MP4 uploads, newest first), tap to add or remove. "Dipost N×" marks videos already used; filter "Belum dipost". Files are deleted 24 h after all their posts are done, so they leave the library then.
- **Queue (right):** per selected account (all if none) the number scheduled and the next empty slot, then the upcoming posts with status.
- **Post (middle):** the sections below; the Jadwalkan bar sticks to the bottom.


Sections, top to bottom:

1. **Sumber**: segmented control `Link TikTok | Upload MP4`.
   - Link mode: a multi-line textarea, "Tempel satu atau banyak link (satu per baris)". Each valid link becomes a row with thumbnail, duration, orientation badge and status (Mengunduh 42% → Siap).
   - Upload mode: drag-and-drop zone, multiple files.
2. **Akun tujuan**: checkbox chips per account (remember the last selection). Incompatible accounts show a warning tooltip.
3. **Caption**: a default caption (prefilled from TikTok) + tabs per platform (`Semua | Instagram | YouTube | TikTok`) to override. The YouTube tab has **Judul** (max 100 characters, counter) + **Deskripsi**. Hashtag counter for IG (max 30).
4. **Kapan diposting?**: three cards `Sekarang` (default: due in 2 minutes, 1 minute apart) `| Slot berikutnya | Pilih waktu`; the main button reads "Posting sekarang" or "Jadwalkan". For a batch: "10 video akan disebar ke slot kosong mulai Senin 11:00" with a preview list.
5. **Preview**: platform-styled previews (phone frame) for the selected tab: IG Reel, YT Shorts or YT video, TikTok.
6. **Footer**: `Simpan draft` (secondary) · `Jadwalkan` (primary, Cmd/Ctrl+Enter).

Validation: inline, never blocking typing. Blocking errors only on submit (e.g. "Pilih minimal satu akun").

### 3.3 Antrian

- Tabs: `Terjadwal`, `Menunggu slot Buffer`, `Sedang diproses`, `Tayang`, `Gagal`, `Draft`, `Manual`.
- "Berikutnya: <akun> · <jam> WIB, N menit lagi" and four big numbers (terjadwal, menunggu slot, tayang hari ini, gagal); each opens its tab.
- "Kuota hari ini": one meter per connected account (YouTube via Buffer: posts today / 2; other Buffer accounts: queued in Buffer / 10; IG direct: 24 h / quota).
- Grid view: 4:5 cards (2–5 columns) with the time large on top, the account as a platform-colored pill and the status; the next post to go out is ringed and labelled "Berikutnya".
- Posts grouped by WIB day ("Hari ini", "Besok", "Kemarin" or the date). Each row: 9:16 thumbnail (tap to play), time, account, status badge, caption, actions (Ubah jadwal, Batalkan, Coba lagi, Buka post).
- **Ubah jadwal:** dialog with a WIB date-time field and the account's next 3 free slots as one-tap choices; a post already in Buffer is moved there too.
- **⋯ menu:** Edit caption (YouTube: "Edit judul & deskripsi"; a post already in Buffer is taken back and re-sent), Duplikat (composer opens with the same video, text and account), Posting sekarang (due in 2 minutes), Batalkan.
- Clicking a post's text opens the editor; clicking the thumbnail opens a preview (player + full caption + link). YouTube rows show the title (own or automatic: first caption line) above the description.
- **Empty slots (Buffer-style):** with one account selected, Terjadwal shows its empty slots for the next 7 days between the posts; "Isi slot" opens the composer on that account and time.
- Bulk select (checkbox per post) → floating bar: Ubah jadwal (all to one time) / Batalkan.
- **List / Grid** toggle (remembered per browser). Grid: 9:16 cards with time, account and status over the thumbnail; empty slots as dashed "+ Isi slot" cards.

### 3.3a Unduh TikTok

Paste the owner's own TikTok links → each becomes a card with the video, size, "Simpan MP4" (download link) and the TikTok caption with "Salin caption". The list of downloads is kept in the browser (localStorage); files follow the 3-day orphan cleanup. Shortcut G then U.

### 3.3b Aktivitas

- Every Telegram message (live, failed, manual, logins, daily summary) as a day-grouped feed, newest first, links clickable. Shortcut `G` then `V`. On phones it is linked from Pengaturan.

### 3.4 Perlu perhatian

- A list of problems, newest first, grouped by type: Gagal tayang, Token hampir kedaluwarsa, Kuota hampir habis, Downloader error, Manual required.
- Each item: human-readable reason, suggested fix, primary action (`Coba lagi`, `Hubungkan ulang`, `Unduh file + salin caption` for manual).
- Empty state: a green check, "Semua aman. Nggak ada yang perlu kamu urus."

### 3.5 Akun & slot

- Account cards: avatar, handle, route badge (`Langsung` / `via Buffer`), status (Terhubung / Perlu login ulang), usage meter, empty slots in the next 7 days, "Lihat antrian" (opens Antrian filtered to that account). Unconnected accounts show what to do next.
- Slot editor per account: weekday toggles + time chips (add/remove), timezone select (default Asia/Jakarta). A preview shows "Slot kosong minggu ini: 12".
- Connect flows: IG (paste token or OAuth), Buffer (paste API key → pick channels).

### 3.6 Pengaturan

Groups: **Mode posting** (big card: Mode uji ↔ Posting beneran, going live asks first; ADR-010), **Buffer** (paste API key → checked → stored encrypted, shows only the last 4 characters), **Telegram** (bot token + chat ID, checked with getMe, "Kirim tes"), Template caption, Sistem (yt-dlp version + "Update sekarang"), Storage & Buffer usage, Tampilan, **Password dashboard** (current + new) with Keluar.

Akun & slot opens with "Sambungkan akun dalam 3 langkah" (connect channels in Buffer → paste the API key → pick a channel per account). Once the key is saved and one account is connected it folds into a "N dari 5 akun siap · Sambungkan … lagi" button. Connected accounts come first as cards (platform color strip, avatar, status, three numbers: hari ini (YouTube: n/2), di Buffer or tayang 24 jam, next slot; slot editor; Lihat antrian; "Pengaturan lanjutan" folds category, YouTube API and default options). Unconnected accounts are compact dashed cards with their connect buttons and "Jadwal & pengaturan".

Edit post (from Antrian text, ⋯ menu or a calendar chip): one dialog with a tab per account of that post; YouTube = judul + deskripsi, Instagram/TikTok = caption; "Pakai … ini untuk semua akun"; only changed accounts are saved.

## 4. Visual system

- **Type:** Inter (UI) at 14 px base, 13 px meta. Bricolage Grotesque (`font-display`, 700/800) for page titles, greetings, day headers, times and big numbers.
- **Radius:** 8 to 12 px controls, 16 px cards, 24 px hero cards, full-round chips.
- **Spacing:** 4 px grid; 16 px card padding; 24 px section gap.
- **Brand:** a play-button mark on a sunset square (`components/Logo.tsx`, `public/favicon.svg`). Sunset gradient `#c2410c → #be123c` for buttons (AA with white text), `#f97316 → #e11d48 → #7c3aed` for the hero; pink glow shadows. Utilities: `bg-sunset`, `bg-sunset-hero`, `shadow-glow`, `shadow-card`, `text-sunset`.
- **Neutral palette:** warm (Tailwind `stone`), light and dark; the light background is a warm off-white with white cards.
- **Accent:** orange-700 (light) / orange-400 (dark) for links, focus rings and selected states; primary buttons use the sunset gradient.
- **Platform colors** (badges only, never large fills): IG gradient, YouTube `#FF0033`, TikTok black with `#25F4EE` + `#FE2C55` edges, each with a simple white glyph (`components/PlatformIcon.tsx`). Always pair with the account name.
- **Status colors:** Terjadwal = indigo, Tayang = green, Menunggu = yellow (kept apart from the orange accent), Gagal = red, Draft = stone, Manual = violet.
- **Icons:** lucide-react.
- **Motion:** 150 to 200 ms ease-out for panels; respect `prefers-reduced-motion`.
- **Dark mode is the default**; Pengaturan offers Ikuti sistem / Terang / Gelap. Every token is defined for both. The page background carries soft radial glows.
- **Empty states** use the small `EmptyArt` illustration plus one sentence and one action.

## 5. Components (shadcn/ui based)

Button, Input, Textarea, Tabs, Segmented (ToggleGroup), Checkbox chips, Badge (status), Card, Sheet, Dialog (confirm), Tooltip, Toast (sonner), Progress, Calendar (FullCalendar wrapped with our tokens), DataTable (TanStack Table), Skeleton loaders.

## 6. UI copy (Indonesian, casual-polite)

| Situation | Copy |
|---|---|
| Primary CTA | "Jadwalkan" |
| Batch summary | "10 video siap dijadwalkan ke 5 akun" |
| Downloading | "Mengunduh… 42%" |
| Success toast | "Beres! 10 video terjadwal." |
| IG quota | "Kuota IG #1 hari ini hampir habis (48/50). Sisanya digeser ke besok." |
| Buffer full | "Antrian YT #1 penuh (10/10). Sisanya nunggu otomatis." |
| Token expiring | "Login IG #2 kedaluwarsa 5 hari lagi. Klik untuk sambungkan ulang." |
| Failure (generic) | "Gagal tayang di YT #2: {alasan}. Sudah dicoba 3x." |
| DRY_RUN banner | "Mode uji aktif: nggak ada yang beneran diposting." |

## 7. Improvements over Publer (must-haves)

1. Multi-link paste → auto-download → auto-spread to slots (replaces CSV bulk).
2. Caption auto-filled from the TikTok source.
3. Orientation auto-detection + per-platform compatibility warnings.
4. Live health meters (IG quota, Buffer slots, tokens, storage) in the sidebar.
5. "Perlu perhatian" inbox with human-readable reasons + one-click fixes.
6. Telegram status loop, so the dashboard is optional day to day.
7. Keyboard-first: `N` new post, `Cmd+Enter` schedule, `/` search, `G then C` calendar.

## 8. Accessibility

WCAG AA contrast, focus rings visible, all actions reachable by keyboard, color never the only signal, `aria-live` for upload and download progress.
