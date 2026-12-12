"""Download the owner's own TikTok videos with yt-dlp (see the platform-apis skill)."""

import asyncio
import logging
import re
import time
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import httpx
import yt_dlp
from yt_dlp.utils import DownloadError

from app.core.errors import DomainError

logger = logging.getLogger(__name__)

TIKTOK_HOSTS = {"tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"}
# Best video + best audio, merged: TikTok's 720p is video-only (audio is a separate mp3), so
# asking for m4a audio fell back to the 540p combined file. normalize() makes it H.264/AAC.
FORMAT = "bv*+ba/b"
PROGRESS_STEP = 5
# TikTok's web page (what yt-dlp reads) tops out at 720p; the app API also has the 1080p file.
# tikwm resolves a link to that file on TikTok's own CDN (verified 2026-12-05, see ADR-011).
HD_API = "https://www.tikwm.com/api/"
HD_HOSTS = ("tiktokcdn.com", "tiktokcdn-us.com", "tiktokv.com", "tikwm.com")
# tikwm hiccups (rate limit, timeouts) are short; retry before dropping to yt-dlp's 720p.
HD_RETRY_WAITS_S = (5, 15)
# Two videos download at once (services/media); space out tikwm API calls so its free
# limit (about one request a second) never pushes a video down to 720p.
API_GAP_S = 1.5
_api_lock = asyncio.Lock()
_api_last = 0.0

_PRIVATE = "Videonya private atau sudah dihapus dari TikTok."
_GEO = "Videonya diblokir di negara server. Upload MP4-nya langsung."
_RATE = (
    "TikTok lagi membatasi unduhan dari server (sudah dicoba beberapa kali). "
    "Tempel link-nya lagi beberapa menit lagi, atau upload MP4-nya."
)
RETRYABLE = {"ytdlp_rate_limited"}
# TikTok blocks datacenter IPs on and off; the same link usually works a minute later.
RETRY_WAITS_S = (20, 60, 120)
sleep = asyncio.sleep  # tests replace this
# (substring in the yt-dlp error, code, human message). First match wins, so the geo
# rules must precede "not available" ("Not available in your region").
_ERROR_MAP = [
    ("region", "ytdlp_geo_blocked", _GEO),
    ("country", "ytdlp_geo_blocked", _GEO),
    ("geo", "ytdlp_geo_blocked", _GEO),
    ("429", "ytdlp_rate_limited", _RATE),
    ("ip address is blocked", "ytdlp_rate_limited", _RATE),
    ("private", "ytdlp_private", _PRIVATE),
    ("not available", "ytdlp_private", _PRIVATE),
    ("removed", "ytdlp_private", _PRIVATE),
    ("404", "ytdlp_private", _PRIVATE),
]
_EXTRACTOR_BROKEN = (
    "ytdlp_broken",
    "Pengunduh TikTok lagi bermasalah. Coba lagi nanti atau upload MP4-nya.",
)


@dataclass(frozen=True)
class Downloaded:
    path: Path
    caption: str


def validate_tiktok_url(url: str) -> str:
    url = url.strip()
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or parsed.hostname not in TIKTOK_HOSTS:
        raise DomainError(
            "invalid_tiktok_link",
            "Ini bukan link video TikTok. Contoh: https://www.tiktok.com/@akun/video/123.",
            status_code=422,
            detail={"url": url},
        )
    return url


_SHORT_HOSTS = {"vm.tiktok.com", "vt.tiktok.com"}
_VIDEO_PATH = re.compile(r"^/@([^/]+)/video/(\d+)")


def canonical_tiktok_url(url: str) -> str:
    """One URL per video: short links resolved, tracking query (?is_from_webapp=…) dropped.

    Best effort: if the short link cannot be resolved, the link is kept as pasted."""
    parsed = urlparse(url)
    if parsed.hostname in _SHORT_HOSTS:
        try:  # the short link answers with a redirect to the full one
            res = httpx.head(url, timeout=5, follow_redirects=False)
            parsed = urlparse(res.headers.get("location", ""))
        except httpx.HTTPError as exc:
            logger.warning("could not resolve %s: %r", url, exc)
            return url
    m = _VIDEO_PATH.match(parsed.path)
    return f"https://www.tiktok.com/@{m[1]}/video/{m[2]}" if m else url


def video_id(url: str) -> str | None:
    m = _VIDEO_PATH.match(urlparse(url).path)
    return m[2] if m else None


def map_download_error(message: str) -> DomainError:
    lowered = message.lower()
    code, human = next(((c, h) for s, c, h in _ERROR_MAP if s in lowered), _EXTRACTOR_BROKEN)
    return DomainError(code, human, status_code=422, detail={"raw": message})


def _download_sync(url: str, dest: Path, on_progress: Callable[[int], None]) -> Downloaded:
    last = -PROGRESS_STEP

    def hook(d: dict[str, Any]) -> None:
        nonlocal last
        total = d.get("total_bytes") or d.get("total_bytes_estimate")
        if d.get("status") != "downloading" or not total:
            return
        pct = min(99, int(d.get("downloaded_bytes", 0) * 100 / total))
        if pct - last >= PROGRESS_STEP:
            last = pct
            on_progress(pct)

    opts = {
        "format": FORMAT,
        "merge_output_format": "mp4",
        "outtmpl": str(dest.with_suffix(".%(ext)s")),
        "noplaylist": True,
        "progress_hooks": [hook],
        "quiet": True,
        "no_warnings": True,
        "noprogress": True,
    }
    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(url, download=True)
    except DownloadError as exc:
        raise map_download_error(str(exc)) from exc
    path = Path(info["requested_downloads"][0]["filepath"])
    return Downloaded(path=path, caption=(info.get("description") or "").strip())


async def _api_turn() -> None:
    global _api_last
    async with _api_lock:
        wait = _api_last + API_GAP_S - time.monotonic()
        if wait > 0:
            await sleep(wait)
        _api_last = time.monotonic()


async def _download_hd(
    url: str, dest: Path, on_progress: Callable[[int], None]
) -> Downloaded | None:
    """The 1080p file when TikTok has one; None (and yt-dlp takes over) on any failure."""
    path = dest.with_suffix(".mp4")
    try:
        async with httpx.AsyncClient(timeout=60, follow_redirects=True) as client:
            await _api_turn()
            res = await client.get(HD_API, params={"url": url, "hd": 1})
            body = res.json()
            data = body.get("data") or {}
            src = data.get("hdplay") or ""
            host = urlparse(src).hostname or ""
            if body.get("code") != 0 or not src.startswith("https://"):
                return None
            if not any(host == h or host.endswith("." + h) for h in HD_HOSTS):
                logger.warning("HD source gave an unexpected host %s", host)
                return None
            last = -PROGRESS_STEP
            async with client.stream("GET", src) as resp:
                resp.raise_for_status()
                total = int(resp.headers.get("content-length") or 0)
                done = 0
                with path.open("wb") as f:
                    async for chunk in resp.aiter_bytes():
                        f.write(chunk)
                        done += len(chunk)
                        pct = min(99, done * 100 // total) if total else 0
                        if total and pct - last >= PROGRESS_STEP:
                            last = pct
                            on_progress(pct)
        return Downloaded(path=path, caption=(data.get("title") or "").strip())
    except Exception as exc:  # the HD source is a bonus; yt-dlp is the fallback
        logger.warning("HD download failed, falling back to yt-dlp: %r", exc)
        path.unlink(missing_ok=True)
        return None


async def download_tiktok(url: str, dest: Path, on_progress: Callable[[int], None]) -> Downloaded:
    """Download `url` to `dest` (.mp4): the HD file first, else yt-dlp.

    Rate limits and TikTok's on-and-off IP blocks are retried after 20 s, 1 and 2 min."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    url = validate_tiktok_url(url)
    for hd_wait in (*HD_RETRY_WAITS_S, None):
        if hd := await _download_hd(url, dest, on_progress):
            return hd
        if hd_wait is not None:
            await sleep(hd_wait)
    logger.warning("HD source unavailable for %s, falling back to yt-dlp (720p)", url)
    for wait in (*RETRY_WAITS_S, None):
        try:
            return await asyncio.to_thread(_download_sync, url, dest, on_progress)
        except DomainError as err:
            if err.code not in RETRYABLE or wait is None:
                raise
            logger.info("download blocked (%s), retrying in %ss", err.code, wait)
            await sleep(wait)
    raise AssertionError("unreachable")
