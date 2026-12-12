# Changelog

All notable changes to this project are documented here. Format: [Keep a Changelog](https://keepachangelog.com), versioning: SemVer.

## Unreleased

### Changed
- Antrian, Kalender and Akun & slot restyled after the approved mockup: big numbers and a "Kuota hari ini" strip in Antrian with larger cards and the next post highlighted; Kalender's week is one card per day (3 days on phones) with a YouTube "2/2" badge per day and empty slots folded into one "+ N slot kosong"; account cards are compact with three numbers, advanced settings fold away, and the connect guide folds into one button once accounts are connected

### Fixed
- The same TikTok video pasted in another link form (short `vt.tiktok.com` link, `m.tiktok.com`, or different `?…` tracking params) reuses the existing video instead of downloading it again
- Buat post: the YouTube daily-cap warning sits next to the schedule button, which then reads "Tetap jadwalkan"; the trash button no longer covers the caption on phones
- YouTube via Buffer allows only 2 posts per channel per day (undocumented, seen live). A 3rd post no longer sits in "Menunggu slot" retrying silently: it fails with a clear message in Perlu perhatian (plus Telegram), and "Ubah jadwal" on a failed post queues it again. "Slot berikutnya" skips days that already have 2 YouTube posts, and Buat post warns when a chosen time would be the 3rd that day
- Batches of TikTok links process about twice as fast: the next video downloads while the current one converts, and ffmpeg uses the `superfast` preset (same CRF 18)
- Buat post: account ids saved in the browser from the old server no longer block scheduling ("Akun yang dipilih nggak ditemukan")
- TikTok downloads are sharper: best video + separate audio are merged (720p instead of the 540p combined file), re-encode at CRF 18
- The Telegram bot token no longer appears in the server log (httpx request lines are silenced)
- Instagram via Buffer on a personal profile fails once with a clear fix (switch to a professional account and reconnect in Buffer) instead of retrying 3 times
- Posts sent through Buffer show "Tayang" within about 2 minutes (refill and status check every minute, first check 1 min after due, then every 3 min)
- TikTok downloads from the VPS: "IP address is blocked" is now treated as a temporary limit and retried (20 s, 1 min, 2 min) instead of failing as "pengunduh bermasalah"

### Added
- Buat post: delete a video from the library (trash button on each tile). Refused while the video is still processing or used by a post that hasn't gone live
- Pasting a TikTok link that is already on the server reuses that video instead of downloading a duplicate
- Buat post is now its own page (`#/buat`): pick videos already downloaded or uploaded from a library (no need to paste the link again, already-posted ones are marked), with the queue and next empty slots of the chosen accounts alongside (`GET /media/library`)
- YouTube Data API (optional, ADR-012): connect a channel in Akun & slot, then pick playlists (or create one), tags and a custom thumbnail per account or per post. Schedler applies them a few minutes after Buffer publishes the video; failures are retried and reported on Telegram. Google OAuth client is set in Pengaturan
- Post options per platform, set per account (Akun & slot → "Opsi bawaan post") and overridable per post in the composer and edit dialog: YouTube visibility, made for kids, notify subscribers, license, embedding, AI label, cover frame; Instagram first comment, collaborators, Trial Reel, share to feed, AI label, cover frame; TikTok paid partnership, own-brand promotion, AI label. Sent to Buffer as post metadata
- Unduh TikTok: "Pulihkan unduhan 3 hari terakhir" brings back downloads missing from the list (`GET /media/recent`)
- Unduh TikTok: grid of 2–3 columns, keeps up to 100 videos, "Hapus semua dari daftar"
- TikTok downloads in 1080p when TikTok has it (via tikwm, retried after 5 s and 15 s, then falls back to yt-dlp's 720p; ADR-011); Unduh in the phone tab bar
- Unduh TikTok page: paste own TikTok links, save the MP4 and copy the caption
- Composer "Sekarang" (default): post right away, due 2 minutes from now; numbered steps and big option cards
- Settings on the web (ADR-010): mode uji on/off with confirmation, Buffer API key, Telegram token + chat ID (each checked before saving) and the dashboard password; stored encrypted, override `.env`
- "Sambungkan akun dalam 3 langkah" guide on Akun & slot
- Edit post per platform: one dialog with a tab per account (YouTube title + description, Instagram and TikTok caption), also from calendar chips; `GET /targets?post_id=`
- Beranda (new home): greeting, paste bar, "Tayang berikutnya" hero with live countdown, 7-day chart, today's slot grid with "+ Isi"
- Paste TikTok links anywhere (Ctrl/⌘+V) to open the composer with them
- Antrian List / Grid toggle; Grid shows big vertical thumbnails and empty-slot cards
- Instagram direct publishing (Phase 2): connect IG accounts by pasting a dashboard token (encrypted with Fernet), Reels published on schedule with quota check, retries (2 and 5 min, then failed), crash-safe publish, and daily token refresh
- Startup rule: IG posts missed by more than 6 h are failed instead of published late
- Posting slots per account (default 19.30 to 23.30 WIB) and "Slot berikutnya (otomatis)" scheduling that spreads a batch over each account's free slots
- Kalender (week/month, drag to reschedule), Akun & slot, Perlu perhatian (failed posts, expiring logins), Tayang tab, Coba lagi and Batalkan
- README: Instagram setup guide and DNS troubleshooting
- YouTube and TikTok through Buffer (Phase 3): channel picker per account, YouTube category per account (YT #1 Science & Technology, YT #2 People & Blogs), at most 10 queued posts per channel refilled automatically, status read back after the due time, retries, and API budget guard from Buffer's rate-limit headers
- TikTok posts Buffer cannot pull become "Upload manual" items (download file, copy caption, mark as posted)
- Rescheduling or cancelling a post already in Buffer updates Buffer too
- Telegram notifications (Phase 4): post live, failure, manual upload, missed posts, download failures, IG login expiry, daily summary at 23.59 WIB, "Kirim tes"; restart-safe outbox
- Health summary: per-account meters in the sidebar, health pill with problems, "Kuota & batas" in Perlu perhatian
- Pengaturan page: Telegram, mode uji, yt-dlp version and update, storage size, Buffer API budget, theme, shortcuts
- Composer: caption per platform (Instagram, YouTube title + description, TikTok), hashtag counter, phone preview
- Dark mode toggle (system / light / dark), shortcuts G then C/A/P/K/S and `/`, Antrian search
- Jobs: delete video files 24 h after their posts settle; update yt-dlp daily at 04.00 WIB
- Production (Phase 5): Docker image (non-root, SPA served by FastAPI), compose stack with Caddy HTTPS and `/m` media, nightly SQLite backups (7 kept), VPS guide `docs/DEPLOY.md`, GitHub Actions CI

- Duplikat in the post menu: the composer opens with the same video, caption, YouTube title and account
- Caption templates (Pengaturan → Template caption, "Template" button in the composer and edit dialog); `GET/POST/DELETE /templates`
- Aktivitas page: everything Telegram reports, as a day-grouped feed (`GET /activity`)
- Video preview dialog in Antrian (player, full caption, link); click a post's text to edit it; YouTube rows show their title
- Akun & slot cards: avatar, status badges, usage bar, empty slots in 7 days, "Lihat antrian"; composer account picker with avatars and "Pilih semua yang terhubung"; friendlier Perlu perhatian
- Buffer-style queue: empty slots shown between posts for the selected account ("Isi slot" opens the composer on that slot), "+" on empty slots in the week calendar
- Account filter: click an account in the sidebar (or the chips on phones) to see only its posts in Kalender and Antrian
- Account photos from Buffer channels (initials otherwise)
- Post menu ⋯: Edit caption / YouTube title (`PATCH /targets/{id}`; posts already in Buffer are re-sent), Posting sekarang, Batalkan
- Select several posts to move or cancel them at once
- Calendar week chips show the video thumbnail and two lines of caption
- `GET /slots/free`: empty slots per account until a date (max 31 days)
- Antrian: "Ubah jadwal" per post (pick a time or one of the next free slots), posts grouped by day, summary numbers on top

### Changed
- Antrian opens in Grid view; bolder login page
- Bold look: dark by default, dark sidebar, sunset gradient buttons with glow, Bricolage Grotesque titles and numbers, platform badges with glyphs, illustrated empty states; phone tab bar is now Beranda, Antrian, Buat, Kalender, Perhatian
- New look: Schedler logo and favicon, warm neutral palette with an orange accent, bolder page titles
- Instagram accounts can post through Buffer (Reels) instead of a Meta token; linking either one picks the route (ADR-009)
- `FERNET_KEY` is now required; `IG_GRAPH_VERSION` defaults to v27.0
- `BUFFER_DAILY_REQUEST_BUDGET` removed: the budget now comes from Buffer's own rate-limit headers
- Validation errors use the same `{error: {code, message}}` shape as other API errors

## 0.1.0 (pending acceptance)

### Added
- Composer "Sekarang" (default): post right away, due 2 minutes from now; numbered steps and big option cards
- Settings on the web (ADR-010): mode uji on/off with confirmation, Buffer API key, Telegram token + chat ID (each checked before saving) and the dashboard password; stored encrypted, override `.env`
- "Sambungkan akun dalam 3 langkah" guide on Akun & slot
- Edit post per platform: one dialog with a tab per account (YouTube title + description, Instagram and TikTok caption), also from calendar chips; `GET /targets?post_id=`
- Beranda (new home): greeting, paste bar, "Tayang berikutnya" hero with live countdown, 7-day chart, today's slot grid with "+ Isi"
- Paste TikTok links anywhere (Ctrl/⌘+V) to open the composer with them
- Antrian List / Grid toggle; Grid shows big vertical thumbnails and empty-slot cards
- Backend: FastAPI + SQLite (WAL) + Alembic, models with ULID ids and UTC timestamps
- Single-user login with session cookie, CSRF protection and login rate limit
- Video pipeline: yt-dlp download with progress, ffprobe orientation detection, ffmpeg normalize only when needed
- Storage on Cloudflare R2 or a local public folder
- Background `process_media` job; scheduling posts per video and account (test mode only)
- Frontend: login, composer (TikTok links or MP4 upload, per-video time, account picker with compatibility warnings) and Antrian
- macOS setup guide in README
- Project context docs: PRD, ARCHITECTURE, DESIGN, ROADMAP, DECISIONS, AGENTS.md, CLAUDE.md
- Claude Code skills: no-ai-slop, backend, frontend, ui-taste, copy-id, platform-apis, video-pipeline, testing, debug, release

### Changed
- Antrian opens in Grid view; bolder login page
- Bold look: dark by default, dark sidebar, sunset gradient buttons with glow, Bricolage Grotesque titles and numbers, platform badges with glyphs, illustrated empty states; phone tab bar is now Beranda, Antrian, Buat, Kalender, Perhatian
- Python target is 3.14 (ADR-008)
