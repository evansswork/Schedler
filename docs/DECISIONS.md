# Decisions (ADR log)

Short records of decisions already made with the owner. Do not reopen them without asking.

## ADR-001: Rp0 hybrid routing (2026-11-22)
**Decision:** IG publishes directly via Instagram API (no App Review needed for owned accounts). YouTube ×2 and TikTok ×1 go through the Buffer free plan (3 channels).
**Why:** The owner requires Rp0 posting APIs. The direct YouTube and TikTok APIs lock unaudited uploads to private; Buffer already has approved integrations.
**Rejected:** Upload-Post paid ($16 to $24/mo), Buffer paid, Postiz/Mixpost self-host (still needs platform audits), browser bots (ToS risk), multiple free Buffer accounts (plan circumvention).

## ADR-002: Self-hosted single process + SQLite (2026-11-22)
**Decision:** FastAPI + APScheduler in one process; SQLite in WAL mode via SQLModel.
**Why:** Single user, ~25 posts/day; simplest to run and back up. SQLModel keeps a path to PostgreSQL if this ever becomes multi-user.

## ADR-003: React SPA instead of server-rendered HTMX (2026-11-22)
**Decision:** React + Vite + TS + Tailwind + shadcn/ui + FullCalendar.
**Why:** The owner wants Publer-level UX (drag-and-drop calendar, side composer, live previews), which is impractical with HTMX.

## ADR-004: Local Mac first, VPS later (2026-11-22)
**Decision:** Build and test on macOS in VS Code with Claude Code; move to a VPS for production (Phase 5).
**Why:** Faster iteration; the VPS is needed only for 24/7 IG publishing and Buffer refills.

## ADR-005: Free subdomain (2026-11-22)
**Decision:** DuckDNS (or Dynu) subdomain + Caddy auto-HTTPS. Buy a `.my.id` domain only if TikTok/Buffer requires domain verification.

## ADR-006: Instagram account type = Creator (2026-11-22)
**Decision:** Convert both IG accounts to Creator (not Business).
**Why:** API publishing requires a Professional account; Business accounts have a restricted music library, which risks muted audio on TikTok-sourced videos. TikTok stays a personal, public account; YouTube channels need phone verification only.

## ADR-007: Git flow (2026-11-22)
**Decision:** `main` = production. Branch per task, Conventional Commits, and every production-ready change is merged, pushed and tagged.

## ADR-008: Python 3.14 (2026-11-22)
**Decision:** Use Python 3.14 locally and in the production image (`python:3.14-slim`), replacing the earlier 3.12 target.
**Why:** The owner's Mac already has Homebrew `python@3.14`; one version everywhere avoids local/VPS drift.

## ADR-009: Instagram may also go through Buffer (2026-12-02)
**Decision:** An IG account can be linked to a Buffer Instagram channel instead of a Meta token. Linking a Buffer channel moves the account to the `buffer` route; pasting a Meta token moves it back to `ig_direct`. The owner is trying the Buffer route first ("coba dulu").
**Why:** Faster to set up than a Meta app. ADR-001's direct route stays supported and remains the default for new accounts.
**Trade-off:** An Instagram channel uses one of Buffer's 3 free channels, so YouTube #2 or TikTok may not fit; Buffer's 10-posts-per-channel queue applies.

## ADR-010: Some settings are edited on the web (2026-12-02)
**Decision:** Pengaturan edits mode uji (`DRY_RUN`), the Buffer API key, the Telegram bot token and chat ID, and the dashboard password. They are stored Fernet-encrypted in the `setting` table as `env.<field>` and override `.env`; `get_settings()` overlays them and is reloaded on save. Keys are checked before saving (Buffer channels query, Telegram `getMe`) and never sent back to the browser (only the last 4 characters). `SECRET_KEY`, `FERNET_KEY`, database, storage and domain stay in `.env`, because the server needs them to start. Going live re-queues posts that test mode only pretended to send (`fake-…` refs).
**Why:** The owner asked to stop editing `.env` by hand ("gak usah ngatur dari code lagi"); this reverses the "secrets stay in .env" deferral from the Phase 3–5 plan.
**Trade-off:** Anyone logged into the dashboard can switch to real posting or replace keys; the dashboard password is the only guard. Changing `FERNET_KEY` makes the stored values unreadable (they are skipped and `.env` applies again).


## ADR-011: TikTok 1080p through tikwm, yt-dlp as fallback (2026-12-05)
**Decision:** `download_tiktok` first asks tikwm (`GET https://www.tikwm.com/api/?url=…&hd=1`, free, no key) for `data.hdplay`, accepts it only on a TikTok CDN or tikwm host, and streams that file, retrying after 5 s and 15 s. Only then does a failure fall back to yt-dlp as before. The caption comes from `data.title`.
**Why:** TikTok's web page, which yt-dlp reads, offers at most 720p (verified on the owner's video: `adapt_lower_720`), and yt-dlp's app-API path returns nothing without a registered device. The app API has the 1080p file (1080×1920 H.265, verified). The owner asked for the same quality ssstik gives.
**Trade-off:** The owner's video links go to a third-party service that can change or disappear; when it does, downloads silently drop back to 720p. Only the owner's own public videos are sent. Posting is unaffected (still official APIs only).

## ADR-012: YouTube Data API for playlists, tags and thumbnails; uploads stay on Buffer (2026-12-12)
**Decision:** Buffer keeps uploading YouTube videos. Once Buffer reports a YouTube post as sent, the `youtube_extras` job uses the YouTube Data API v3 (OAuth, scope `youtube`, one refresh token per channel, Fernet-encrypted on `Account.yt_refresh_enc`) to set tags (`videos.update`), add the video to playlists (`playlistItems.insert`) and set a custom thumbnail (`thumbnails.set`). Playlists can be listed and created from Schedler. The OAuth client (Client ID/Secret) is entered in Pengaturan (ADR-010) or `.env`.
**Why:** Buffer's `YoutubePostMetadataInput` has no playlist, tags or thumbnail-image field (schema read 2026-12-12), and the owner wants them. Uploading through the API ourselves is not an option: `videos.insert` from an unverified (unaudited) Google project locks every upload to private.
**Trade-off:** The owner sets up a Google Cloud project once and must publish its consent screen "In production" (in "Testing" the refresh token expires after 7 days). The app stays unverified, so Google shows a warning on the consent screen, which is fine for a single user. Quota is 10,000 units/day per project; one post with tags, one playlist and a thumbnail costs about 150. Tags/playlist/thumbnail land a few minutes after the video is live, not at the same instant. Custom thumbnails need a phone-verified channel, and Shorts in the feed usually keep showing a video frame.
