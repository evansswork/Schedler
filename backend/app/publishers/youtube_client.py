"""YouTube Data API v3 for what Buffer cannot do: playlists, tags and custom thumbnails.

Uploads stay with Buffer (ADR-012). Quota (default 10,000 units/day per Google project):
list calls cost 1; playlists.insert, playlistItems.insert, videos.update and
thumbnails.set cost 50 each. Field names: .claude/skills/platform-apis/SKILL.md.
"""

import asyncio
from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Self
from urllib.parse import urlencode

import httpx

from app.publishers.errors import ErrorKind, PublishError

AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
API = "https://www.googleapis.com/youtube/v3"
UPLOAD_API = "https://www.googleapis.com/upload/youtube/v3"
SCOPE = "https://www.googleapis.com/auth/youtube"
_sleep = asyncio.sleep  # tests replace this
TIMEOUT_S = 60
MAX_TRIES = 3
RETRY_BASE_S = 1.0

RECONNECT = "Izin YouTube API kedaluwarsa atau dicabut. Sambungkan ulang di Akun & slot."
UNAVAILABLE = "YouTube API lagi gangguan."
QUOTA = "Kuota YouTube API hari ini habis. Dicoba lagi nanti."
THUMB_FORBIDDEN = (
    "Channel ini belum boleh pasang thumbnail custom. Verifikasi nomor HP di "
    "youtube.com/verify, lalu coba lagi."
)


class YouTubeError(PublishError):
    pass


@dataclass(frozen=True)
class Playlist:
    id: str
    title: str
    privacy: str


@dataclass(frozen=True)
class Upload:
    video_id: str
    title: str
    published_at: datetime


def auth_url(client_id: str, redirect_uri: str, state: str) -> str:
    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": SCOPE,
        "access_type": "offline",
        "prompt": "consent",  # always return a refresh token, also on reconnect
        "state": state,
    }
    return f"{AUTH_URL}?{urlencode(params)}"


def _reasons(body: dict[str, Any]) -> set[str]:
    error = body.get("error")
    if not isinstance(error, dict):
        return {str(error)} if error else set()
    return {str(e.get("reason")) for e in error.get("errors", []) if isinstance(e, dict)}


def _message(body: dict[str, Any]) -> str:
    error = body.get("error")
    if isinstance(error, dict):
        return str(error.get("message", ""))
    return str(body.get("error_description") or error or body.get("raw", ""))


def classify(status: int, body: dict[str, Any]) -> YouTubeError:
    reasons = _reasons(body)
    if status == 401 or reasons & {"invalid_grant", "unauthorized_client", "authError"}:
        return YouTubeError(ErrorKind.reconnect, RECONNECT, code="yt_auth", raw=body)
    if reasons & {"quotaExceeded", "dailyLimitExceeded", "rateLimitExceeded"}:
        return YouTubeError(
            ErrorKind.wait, QUOTA, code="yt_quota", raw=body, wait=timedelta(hours=3)
        )
    if reasons & {"videoNotFound"}:
        # Buffer reports "sent" a little before the video is visible to the API.
        human = "Video belum kelihatan di YouTube API. Dicoba lagi sebentar."
        return YouTubeError(ErrorKind.retryable, human, code="yt_video_not_found", raw=body)
    if reasons & {"playlistNotFound"}:
        human = "Playlist nggak ketemu di YouTube. Mungkin sudah dihapus."
        return YouTubeError(ErrorKind.fatal, human, code="yt_playlist_not_found", raw=body)
    human = f"YouTube API menolak: {_message(body) or status}"
    return YouTubeError(ErrorKind.fatal, human, code=f"yt_{status}", raw=body)


class YouTubeClient:
    """`async with YouTubeClient(refresh_token, client_id, client_secret) as yt:`."""

    def __init__(self, refresh_token: str, client_id: str, client_secret: str) -> None:
        self._refresh_token = refresh_token
        self._client = (client_id, client_secret)
        self._access: str | None = None
        self._http = httpx.AsyncClient(timeout=TIMEOUT_S)

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(self, *_exc: object) -> None:
        await self._http.aclose()

    async def _send(self, method: str, url: str, **kw: Any) -> dict[str, Any]:
        for attempt in range(MAX_TRIES):
            last = attempt == MAX_TRIES - 1
            try:
                res = await self._http.request(method, url, **kw)
            except httpx.TransportError as exc:
                if last:
                    raw = {"exception": repr(exc)}
                    raise YouTubeError(
                        ErrorKind.retryable, UNAVAILABLE, code="yt_network", raw=raw
                    ) from exc
            else:
                body = _json(res)
                if res.is_success:
                    return body
                if res.status_code < 500 and res.status_code != 429:
                    raise classify(res.status_code, body)
                if last:
                    if res.status_code == 429:
                        raise classify(429, body)
                    raise YouTubeError(ErrorKind.retryable, UNAVAILABLE, code="yt_5xx", raw=body)
            await _sleep(RETRY_BASE_S * 2**attempt)
        raise AssertionError("unreachable")

    async def _token(self) -> str:
        if self._access is None:
            client_id, client_secret = self._client
            body = await self._send(
                "POST",
                TOKEN_URL,
                data={
                    "client_id": client_id,
                    "client_secret": client_secret,
                    "refresh_token": self._refresh_token,
                    "grant_type": "refresh_token",
                },
            )
            self._access = str(body["access_token"])
        return self._access

    async def _api(self, method: str, path: str, base: str = API, **kw: Any) -> dict[str, Any]:
        headers = {"Authorization": f"Bearer {await self._token()}", **kw.pop("headers", {})}
        return await self._send(method, f"{base}/{path}", headers=headers, **kw)

    async def channel(self) -> tuple[str, str]:
        """(channel id, title) of the channel the owner picked on Google's consent screen."""
        body = await self._api("GET", "channels", params={"part": "snippet", "mine": "true"})
        items = body.get("items") or []
        if not items:
            human = "Akun Google ini belum punya channel YouTube."
            raise YouTubeError(ErrorKind.fatal, human, code="yt_no_channel", raw=body)
        return str(items[0]["id"]), str(items[0]["snippet"]["title"])

    async def playlists(self) -> list[Playlist]:
        out: list[Playlist] = []
        params: dict[str, str] = {"part": "snippet,status", "mine": "true", "maxResults": "50"}
        while True:
            body = await self._api("GET", "playlists", params=params)
            out += [
                Playlist(
                    id=str(p["id"]),
                    title=str(p["snippet"]["title"]),
                    privacy=str(p.get("status", {}).get("privacyStatus", "public")),
                )
                for p in body.get("items", [])
            ]
            token = body.get("nextPageToken")
            if not token or len(out) >= 200:
                return out
            params = params | {"pageToken": str(token)}

    async def create_playlist(self, title: str, privacy: str) -> Playlist:
        body = await self._api(
            "POST",
            "playlists",
            params={"part": "snippet,status"},
            json={"snippet": {"title": title}, "status": {"privacyStatus": privacy}},
        )
        return Playlist(id=str(body["id"]), title=title, privacy=privacy)

    async def find_video(self, channel_id: str, title: str, since: datetime) -> str | None:
        """The newest upload with this title, for when Buffer gave no link (2 units)."""
        for upload in await self.recent_uploads(channel_id):
            if upload.title == title and upload.published_at >= since:
                return upload.video_id
        return None

    async def recent_uploads(self, channel_id: str) -> list[Upload]:
        body = await self._api(
            "GET", "channels", params={"part": "contentDetails", "id": channel_id}
        )
        items = body.get("items") or []
        if not items:
            return []
        uploads = items[0]["contentDetails"]["relatedPlaylists"]["uploads"]
        body = await self._api(
            "GET",
            "playlistItems",
            params={"part": "snippet", "playlistId": uploads, "maxResults": "15"},
        )
        return [
            Upload(
                video_id=str(i["snippet"]["resourceId"]["videoId"]),
                title=str(i["snippet"]["title"]),
                published_at=datetime.fromisoformat(i["snippet"]["publishedAt"]),
            )
            for i in body.get("items", [])
        ]

    async def set_tags(self, video_id: str, tags: list[str]) -> None:
        """videos.update replaces the whole snippet, so read it first and send it back."""
        body = await self._api("GET", "videos", params={"part": "snippet", "id": video_id})
        items = body.get("items") or []
        if not items:
            raise classify(404, {"error": {"errors": [{"reason": "videoNotFound"}]}})
        old = items[0]["snippet"]
        keep = ("title", "description", "categoryId", "defaultLanguage")
        snippet = {k: old[k] for k in keep if k in old} | {"tags": tags}
        await self._api(
            "PUT", "videos", params={"part": "snippet"}, json={"id": video_id, "snippet": snippet}
        )

    async def add_to_playlist(self, playlist_id: str, video_id: str) -> None:
        await self._api(
            "POST",
            "playlistItems",
            params={"part": "snippet"},
            json={
                "snippet": {
                    "playlistId": playlist_id,
                    "resourceId": {"kind": "youtube#video", "videoId": video_id},
                }
            },
        )

    async def set_thumbnail(self, video_id: str, image: Path) -> None:
        mime = "image/png" if image.suffix == ".png" else "image/jpeg"
        try:
            await self._api(
                "POST",
                "thumbnails/set",
                base=UPLOAD_API,
                params={"videoId": video_id, "uploadType": "media"},
                content=image.read_bytes(),
                headers={"Content-Type": mime},
            )
        except YouTubeError as err:
            if err.code != "yt_403":
                raise
            raise YouTubeError(
                ErrorKind.fatal, THUMB_FORBIDDEN, code="yt_thumb_forbidden", raw=err.raw
            ) from err


async def exchange_code(code: str, client_id: str, client_secret: str, redirect_uri: str) -> str:
    """Authorization code → refresh token."""
    async with httpx.AsyncClient(timeout=TIMEOUT_S) as http:
        res = await http.post(
            TOKEN_URL,
            data={
                "code": code,
                "client_id": client_id,
                "client_secret": client_secret,
                "redirect_uri": redirect_uri,
                "grant_type": "authorization_code",
            },
        )
    body = _json(res)
    if not res.is_success:
        raise classify(res.status_code, body)
    if not body.get("refresh_token"):
        human = (
            "Google nggak memberi izin offline. Hapus akses Schedler di akun Google, lalu ulangi."
        )
        raise YouTubeError(ErrorKind.fatal, human, code="yt_no_refresh_token", raw={})
    return str(body["refresh_token"])


def _json(res: httpx.Response) -> dict[str, Any]:
    try:
        body = res.json()
    except ValueError:
        return {"raw": res.text[:500]}
    return body if isinstance(body, dict) else {"raw": body}


class FakeYouTube:
    """DRY_RUN stand-in: reads give sample data, writes do nothing."""

    def __init__(self) -> None:
        self.calls: list[tuple[str, Any]] = []

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(self, *_exc: object) -> None:
        return None

    async def playlists(self) -> list[Playlist]:
        return [
            Playlist(id="PLfake0000000001", title="Contoh playlist (mode uji)", privacy="public")
        ]

    async def create_playlist(self, title: str, privacy: str) -> Playlist:
        self.calls.append(("create_playlist", title))
        return Playlist(id="PLfake0000000002", title=title, privacy=privacy)

    async def find_video(self, channel_id: str, title: str, since: datetime) -> str | None:
        return "fakeVideo01"

    async def set_tags(self, video_id: str, tags: list[str]) -> None:
        self.calls.append(("tags", tags))

    async def add_to_playlist(self, playlist_id: str, video_id: str) -> None:
        self.calls.append(("playlist", playlist_id))

    async def set_thumbnail(self, video_id: str, image: Path) -> None:
        self.calls.append(("thumbnail", image.name))
