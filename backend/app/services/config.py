"""Pengaturan → settings the owner edits on the web (stored encrypted, override .env)."""

from typing import Literal

from pydantic import BaseModel
from sqlmodel import Session, col, select

from app.core.config import WEB_PREFIX, get_settings
from app.core.crypto import encrypt
from app.models import Setting

Source = Literal["web", "env", "none"]


def _web_keys(session: Session) -> set[str]:
    rows = session.exec(select(Setting.key).where(col(Setting.key).startswith(WEB_PREFIX)))
    return {k.removeprefix(WEB_PREFIX) for k in rows}


def save(session: Session, field: str, value: str | None) -> None:
    """Store (or with None remove) one override, then reload settings everywhere."""
    key = WEB_PREFIX + field
    row = session.get(Setting, key)
    if value is None:
        if row:
            session.delete(row)
    else:
        session.merge(Setting(key=key, value_enc=encrypt(value)))
    session.commit()
    get_settings.cache_clear()


def hint(secret: str) -> str:
    """Last 4 characters only, so the page can show which key is set."""
    return f"…{secret[-4:]}" if len(secret) > 8 else "…"


class ConfigRead(BaseModel):
    dry_run: bool
    dry_run_source: Source
    telegram_token_hint: str | None
    telegram_chat_id: str
    telegram_source: Source
    buffer_key_hints: list[str]
    buffer_source: Source
    password_source: Source
    google_client_id: str
    google_secret_hint: str | None
    google_source: Source
    google_redirect_uri: str


def read(session: Session) -> ConfigRead:
    s = get_settings()
    web = _web_keys(session)

    def source(field: str, value: object) -> Source:
        return "web" if field in web else "env" if value else "none"

    return ConfigRead(
        dry_run=s.dry_run,
        dry_run_source="web" if "dry_run" in web else "env",
        telegram_token_hint=hint(s.telegram_bot_token) if s.telegram_bot_token else None,
        telegram_chat_id=s.telegram_chat_id,
        telegram_source=source("telegram_bot_token", s.telegram_bot_token),
        buffer_key_hints=[hint(k) for k in s.buffer_keys],
        buffer_source=source("buffer_api_keys", s.buffer_api_keys),
        password_source=source("admin_password_hash", s.admin_password_hash),
        google_client_id=s.google_client_id,
        google_secret_hint=hint(s.google_client_secret) if s.google_client_secret else None,
        google_source=source("google_client_secret", s.google_client_secret),
        google_redirect_uri=f"{s.app_base_url.rstrip('/')}/api/v1/youtube/callback",
    )


async def verify_buffer_key(key: str) -> int:
    """Number of channels the key can see; raises DomainError when Buffer refuses it."""
    from app.core.errors import DomainError
    from app.publishers.buffer_client import BufferClient, BufferError

    try:
        async with BufferClient(key, "0") as buffer:
            return len(await buffer.channels())
    except BufferError as err:
        raise DomainError("buffer_key_invalid", err.human, status_code=422, detail=err.raw) from err


def forget_fake_sends(session: Session) -> int:
    """Going live: posts that test mode only pretended to send go back to the queue, so the
    real publisher sends them (instead of looking up made-up ids at Buffer or Instagram)."""
    from app.models import PostTarget, TargetStatus

    targets = session.exec(
        select(PostTarget).where(
            col(PostTarget.provider_ref).startswith("fake-"),
            col(PostTarget.status).in_((TargetStatus.sent_to_buffer, TargetStatus.publishing)),
        )
    ).all()
    for t in targets:
        t.status, t.provider_ref, t.attempts, t.next_attempt_at = (
            TargetStatus.queued_local,
            None,
            0,
            None,
        )
        session.add(t)
    session.commit()
    return len(targets)
