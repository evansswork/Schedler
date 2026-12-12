from typing import Annotated, Literal
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, UploadFile
from fastapi.responses import FileResponse, RedirectResponse
from pydantic import BaseModel, Field
from sqlmodel import Session

from app.api.accounts import AccountRead
from app.core.config import get_settings
from app.core.db import get_session
from app.core.errors import DomainError
from app.services import youtube

DbSession = Annotated[Session, Depends(get_session)]

router = APIRouter(prefix="/youtube")


class ConnectUrl(BaseModel):
    url: str


@router.get("/connect/{account_id}")
def connect(account_id: str, session: DbSession) -> ConnectUrl:
    return ConnectUrl(url=youtube.connect_url(session, account_id))


@router.get("/callback", include_in_schema=False)
async def callback(
    session: DbSession, state: str = "", code: str = "", error: str = ""
) -> RedirectResponse:
    """Google sends the browser back here; we return it to Akun & slot with the result."""
    base = get_settings().app_base_url.rstrip("/")
    if error or not code:
        result = {"youtube_error": "Izin YouTube dibatalkan."}
    else:
        try:
            account = await youtube.finish_connect(session, state, code)
            result = {"youtube": account.yt_channel_title or account.label}
        except DomainError as err:
            result = {"youtube_error": err.message}
    return RedirectResponse(f"{base}/?{urlencode(result)}#/akun", status_code=303)


@router.delete("/connect/{account_id}")
def disconnect(account_id: str, session: DbSession) -> AccountRead:
    return AccountRead.of(youtube.disconnect(session, account_id))


class PlaylistRead(BaseModel):
    id: str
    title: str
    privacy: str


class PlaylistIn(BaseModel):
    title: str = Field(min_length=1, max_length=150)
    privacy: Literal["public", "unlisted", "private"] = "public"


@router.get("/playlists/{account_id}")
async def list_playlists(account_id: str, session: DbSession) -> list[PlaylistRead]:
    return [PlaylistRead(**vars(p)) for p in await youtube.playlists(session, account_id)]


@router.post("/playlists/{account_id}", status_code=201)
async def create_playlist(account_id: str, body: PlaylistIn, session: DbSession) -> PlaylistRead:
    p = await youtube.create_playlist(session, account_id, body.title.strip(), body.privacy)
    return PlaylistRead(**vars(p))


class ThumbnailRead(BaseModel):
    id: str


@router.post("/thumbnails", status_code=201)
async def upload_thumbnail(file: UploadFile) -> ThumbnailRead:
    return ThumbnailRead(id=await youtube.save_thumbnail(file))


@router.get("/thumbnails/{name}")
def get_thumbnail(name: str) -> FileResponse:
    path = youtube.thumbnail_path(name)
    if path is None:
        raise DomainError("thumb_not_found", "Thumbnail nggak ditemukan.", status_code=404)
    return FileResponse(path)
