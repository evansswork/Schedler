from typing import Annotated

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlmodel import Session

from app.core.config import get_settings
from app.core.db import get_session
from app.core.errors import DomainError
from app.core.security import hash_password
from app.notify.telegram import check_token, send_test
from app.services import config
from app.services.maintenance import update_ytdlp

DbSession = Annotated[Session, Depends(get_session)]

router = APIRouter(prefix="/settings")


@router.post("/telegram/test", status_code=204)
async def telegram_test() -> None:
    await send_test()


class Message(BaseModel):
    message: str


@router.post("/ytdlp/update")
async def ytdlp_update() -> Message:
    return Message(message=await update_ytdlp())


@router.get("/config")
def get_config(session: DbSession) -> config.ConfigRead:
    return config.read(session)


class DryRunIn(BaseModel):
    enabled: bool


@router.put("/dry-run")
def set_dry_run(body: DryRunIn, session: DbSession) -> config.ConfigRead:
    if not body.enabled:
        config.forget_fake_sends(session)
    config.save(session, "dry_run", "true" if body.enabled else "false")
    return config.read(session)


class TelegramIn(BaseModel):
    bot_token: str | None = None  # None keeps the current token
    chat_id: str = Field(min_length=1, max_length=40)


class TelegramSaved(BaseModel):
    bot: str
    config: config.ConfigRead


@router.put("/telegram")
async def set_telegram(body: TelegramIn, session: DbSession) -> TelegramSaved:
    token = (body.bot_token or "").strip() or get_settings().telegram_bot_token
    if not token:
        raise DomainError("telegram_token_missing", "Tempel token bot dari @BotFather dulu.", 422)
    bot = await check_token(token)
    config.save(session, "telegram_bot_token", token)
    config.save(session, "telegram_chat_id", body.chat_id.strip())
    return TelegramSaved(bot=bot, config=config.read(session))


class BufferKeyIn(BaseModel):
    api_key: str = Field(min_length=10, max_length=500)


class BufferSaved(BaseModel):
    channels: int
    config: config.ConfigRead


@router.put("/buffer")
async def set_buffer(body: BufferKeyIn, session: DbSession) -> BufferSaved:
    key = body.api_key.strip()
    channels = await config.verify_buffer_key(key)
    config.save(session, "buffer_api_keys", key)
    return BufferSaved(channels=channels, config=config.read(session))


class GoogleIn(BaseModel):
    client_id: str = Field(min_length=10, max_length=200)
    client_secret: str | None = None  # None keeps the current secret


@router.put("/google")
def set_google(body: GoogleIn, session: DbSession) -> config.ConfigRead:
    secret = (body.client_secret or "").strip() or get_settings().google_client_secret
    if not secret:
        raise DomainError("google_secret_missing", "Tempel Client Secret dari Google Cloud.", 422)
    config.save(session, "google_client_id", body.client_id.strip())
    config.save(session, "google_client_secret", secret)
    return config.read(session)


class PasswordIn(BaseModel):
    current: str
    new: str = Field(min_length=8, max_length=200)


@router.put("/password", status_code=204)
def set_password(body: PasswordIn, session: DbSession) -> None:
    try:
        PasswordHasher().verify(get_settings().admin_password_hash, body.current)
    except (VerificationError, ValueError) as exc:
        raise DomainError("wrong_password", "Password sekarang salah.", status_code=422) from exc
    config.save(session, "admin_password_hash", hash_password(body.new))
