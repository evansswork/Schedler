"""YouTube Data API features Buffer lacks (ADR-012).

Connect a channel with Google OAuth, list and create playlists, keep custom thumbnails,
and once Buffer has published a video: set its tags, add it to playlists and set the
thumbnail. Uploading itself stays with Buffer.
"""

import logging
import re
import secrets
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

from fastapi import UploadFile
from itsdangerous import BadSignature, URLSafeTimedSerializer
from sqlmodel import Session, col, select

from app.core.config import get_settings
from app.core.crypto import decrypt, encrypt
from app.core.db import get_engine, utcnow
from app.core.errors import DomainError
from app.models import Account, EventLevel, Platform, PostTarget, TargetStatus
from app.publishers.buffer import youtube_title
from app.publishers.errors import ErrorKind
from app.publishers.youtube_client import (
    FakeYouTube,
    Playlist,
    YouTubeClient,
    YouTubeError,
    auth_url,
    exchange_code,
)
from app.services.accounts import get_account
from app.services.events import log_event
from app.services.notifications import esc, notify

logger = logging.getLogger(__name__)

STATE_MAX_AGE_S = 900
THUMB_DIR = "thumbs"
THUMB_MAX_BYTES = 2 * 1024 * 1024  # YouTube's limit for custom thumbnails
_THUMB_NAME = re.compile(r"^[A-Za-z0-9_-]{16,64}\.(jpg|png)$")
_MAGIC = {b"\xff\xd8\xff": ".jpg", b"\x89PNG": ".png"}
_VIDEO_ID = re.compile(r"(?:youtu\.be/|/shorts/|[?&]v=|/embed/|/live/)([A-Za-z0-9_-]{11})")
MAX_ATTEMPTS = 3
RETRY = timedelta(minutes=5)
RECENT = timedelta(days=3)  # older published posts are never touched
FIND_SLACK = timedelta(hours=2)


def redirect_uri() -> str:
    return f"{get_settings().app_base_url.rstrip('/')}/api/v1/youtube/callback"


def _states() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(get_settings().secret_key, salt="youtube-oauth")


def _google_client() -> tuple[str, str]:
    s = get_settings()
    if not (s.google_client_id and s.google_client_secret):
        raise DomainError(
            "google_not_configured",
            "Isi Client ID dan Client Secret Google di Pengaturan dulu.",
            status_code=422,
        )
    return s.google_client_id, s.google_client_secret


def _youtube_account(session: Session, account_id: str) -> Account:
    account = get_account(session, account_id)
    if account.platform is not Platform.youtube:
        raise DomainError("not_youtube", "Ini bukan akun YouTube.", status_code=422)
    return account


def connect_url(session: Session, account_id: str) -> str:
    _youtube_account(session, account_id)
    client_id, _ = _google_client()
    return auth_url(client_id, redirect_uri(), _states().dumps(account_id))


async def finish_connect(session: Session, state: str, code: str) -> Account:
    try:
        account_id = str(_states().loads(state, max_age=STATE_MAX_AGE_S))
    except BadSignature as exc:
        raise DomainError(
            "yt_state_invalid", "Link sambungan kedaluwarsa. Ulangi dari Akun & slot."
        ) from exc
    account = _youtube_account(session, account_id)
    client_id, client_secret = _google_client()
    try:
        refresh = await exchange_code(code, client_id, client_secret, redirect_uri())
        async with YouTubeClient(refresh, client_id, client_secret) as yt:
            channel_id, title = await yt.channel()
    except YouTubeError as err:
        raise DomainError(err.code, err.human, status_code=422, detail=err.raw) from err
    account.yt_refresh_enc = encrypt(refresh)
    account.yt_channel_id, account.yt_channel_title = channel_id, title
    log_event(session, EventLevel.info, "account", account.id, f"YouTube API: {title}")
    session.add(account)
    session.commit()
    session.refresh(account)
    return account


def disconnect(session: Session, account_id: str) -> Account:
    account = _youtube_account(session, account_id)
    account.yt_refresh_enc = account.yt_channel_id = account.yt_channel_title = None
    session.add(account)
    session.commit()
    session.refresh(account)
    return account


def client_for(account: Account) -> YouTubeClient | FakeYouTube:
    s = get_settings()
    if s.dry_run:
        return FakeYouTube()
    if not account.yt_refresh_enc:
        human = f"YouTube API belum disambungkan untuk {account.label}. Sambungkan di Akun & slot."
        raise YouTubeError(ErrorKind.reconnect, human, code="yt_not_connected")
    if not (s.google_client_id and s.google_client_secret):
        human = "Client ID dan Client Secret Google belum diisi di Pengaturan."
        raise YouTubeError(ErrorKind.reconnect, human, code="yt_no_client")
    return YouTubeClient(
        decrypt(account.yt_refresh_enc), s.google_client_id, s.google_client_secret
    )


def _domain(err: YouTubeError) -> DomainError:
    return DomainError(err.code, err.human, status_code=422, detail=err.raw)


async def playlists(session: Session, account_id: str) -> list[Playlist]:
    account = _youtube_account(session, account_id)
    try:
        async with client_for(account) as yt:
            return await yt.playlists()
    except YouTubeError as err:
        raise _domain(err) from err


async def create_playlist(session: Session, account_id: str, title: str, privacy: str) -> Playlist:
    account = _youtube_account(session, account_id)
    try:
        async with client_for(account) as yt:
            return await yt.create_playlist(title, privacy)
    except YouTubeError as err:
        raise _domain(err) from err


# --- custom thumbnails --------------------------------------------------------------


def _thumb_dir() -> Path:
    return get_settings().media_dir / THUMB_DIR


async def save_thumbnail(file: UploadFile) -> str:
    """Store an uploaded JPG/PNG; returns its name (the PostOptions.thumbnailId)."""
    data = await file.read(THUMB_MAX_BYTES + 1)
    if len(data) > THUMB_MAX_BYTES:
        raise DomainError("thumb_too_big", "Thumbnail maksimal 2 MB.", status_code=422)
    ext = next((e for magic, e in _MAGIC.items() if data.startswith(magic)), None)
    if ext is None:
        raise DomainError("thumb_type", "Thumbnail harus JPG atau PNG.", status_code=422)
    name = secrets.token_urlsafe(24) + ext
    _thumb_dir().mkdir(parents=True, exist_ok=True)
    (_thumb_dir() / name).write_bytes(data)
    # shortcut: thumbnails are never deleted; they are small. Add to cleanup_media if
    # the folder ever grows past a few hundred MB.
    return name


def thumbnail_path(name: str) -> Path | None:
    if not _THUMB_NAME.match(name):
        return None
    path = _thumb_dir() / name
    return path if path.is_file() else None


# --- after publish: tags, playlists, thumbnail ------------------------------------


def video_id_from_url(url: str | None) -> str | None:
    match = _VIDEO_ID.search(url or "")
    return match.group(1) if match else None


def wanted_steps(target: PostTarget) -> list[str]:
    o = target.options or {}
    steps = ["tags"] if o.get("tags") else []
    steps += [f"playlist:{p}" for p in (o.get("playlists") or {}).get(target.account_id, [])]
    return steps + (["thumbnail"] if o.get("thumbnailId") else [])


def _pending_ids() -> list[str]:
    now = utcnow()
    with Session(get_engine()) as s:
        rows = s.exec(
            select(PostTarget)
            .join(Account, col(Account.id) == PostTarget.account_id)
            .where(
                Account.platform == Platform.youtube,
                PostTarget.status == TargetStatus.published,
                col(PostTarget.updated_at) >= now - RECENT,
            )
        ).all()
    ids = []
    for t in rows:
        extras = t.yt_extras or {}
        next_at = extras.get("next_at")
        if extras.get("state") or not wanted_steps(t):
            continue
        if next_at and datetime.fromisoformat(next_at) > now:
            continue
        ids.append(t.id)
    return ids


async def _run_steps(account: Account, target: PostTarget, extras: dict[str, Any]) -> None:
    """Runs the steps not done yet, recording each one in extras["done"] as it succeeds."""
    async with client_for(account) as yt:
        video_id = extras.get("video_id") or video_id_from_url(target.published_url)
        if not video_id and account.yt_channel_id:
            video_id = await yt.find_video(
                account.yt_channel_id, youtube_title(target), target.scheduled_at - FIND_SLACK
            )
        if not video_id:
            human = "Video belum ketemu di channel YouTube. Dicoba lagi sebentar."
            raise YouTubeError(ErrorKind.retryable, human, code="yt_video_unknown")
        extras["video_id"] = video_id
        for step in wanted_steps(target):
            if step in extras["done"]:
                continue
            if step == "tags":
                await yt.set_tags(video_id, target.options["tags"])
            elif step == "thumbnail":
                path = thumbnail_path(target.options["thumbnailId"])
                if path is None:
                    human = "File thumbnail hilang dari server. Upload ulang lewat edit post."
                    raise YouTubeError(ErrorKind.fatal, human, code="yt_thumb_missing")
                await yt.set_thumbnail(video_id, path)
            else:
                await yt.add_to_playlist(step.removeprefix("playlist:"), video_id)
            extras["done"].append(step)


async def apply_extras(target_id: str) -> None:
    with Session(get_engine()) as s:
        target = s.get(PostTarget, target_id)
        account = s.get(Account, target.account_id) if target else None
        if target is None or account is None:
            return
        extras: dict[str, Any] = dict(target.yt_extras or {})
        extras["done"] = list(extras.get("done", []))
        try:
            await _run_steps(account, target, extras)
        except YouTubeError as err:
            attempts = extras.get("attempts", 0) + (err.kind is not ErrorKind.wait)
            extras |= {"attempts": attempts, "error": err.human}
            final = err.kind in (ErrorKind.reconnect, ErrorKind.fatal) or attempts >= MAX_ATTEMPTS
            if final:
                extras["state"] = "failed"
                extras.pop("next_at", None)
                notify(
                    s,
                    f"⚠️ <b>{esc(account.label)}</b> sudah tayang, tapi tag/playlist/thumbnail "
                    f"belum terpasang: {esc(err.human)}",
                )
            else:
                wait = err.wait if err.kind is ErrorKind.wait else RETRY
                extras["next_at"] = (utcnow() + wait).isoformat()
            level = EventLevel.error if final else EventLevel.warn
            log_event(s, level, "target", target.id, f"YouTube API: {err.code}", err.raw)
        else:
            extras["state"] = "done"
            for key in ("error", "next_at"):
                extras.pop(key, None)
            log_event(s, EventLevel.info, "target", target.id, "YouTube API: selesai", extras)
        target.yt_extras = extras  # a new dict, so the JSON column is saved
        s.add(target)
        s.commit()


async def youtube_extras() -> int:
    ids = _pending_ids()
    for target_id in ids:
        await apply_extras(target_id)
    return len(ids)
