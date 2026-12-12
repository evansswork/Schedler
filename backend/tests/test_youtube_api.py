"""YouTube Data API: connect, playlists, thumbnails and the after-publish steps (ADR-012)."""

import json
from urllib.parse import parse_qs, urlparse

import httpx
import pytest
import respx
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.core.config import get_settings
from app.core.crypto import decrypt, encrypt
from app.models import (
    Account,
    MediaStatus,
    Notification,
    Platform,
    PostTarget,
    Route,
    TargetStatus,
)
from app.publishers.youtube_client import API, TOKEN_URL, UPLOAD_API
from app.services.youtube import save_thumbnail, video_id_from_url, youtube_extras
from tests.factories import make_account, make_media, make_target

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 64
PLAYLIST = "PLabcdefghij0123"


@pytest.fixture
def google(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "client-123.apps.googleusercontent.com")
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "secret-xyz")
    get_settings.cache_clear()


@pytest.fixture
def live(monkeypatch: pytest.MonkeyPatch, google: None) -> None:
    monkeypatch.setenv("DRY_RUN", "false")
    get_settings.cache_clear()


def yt_account(session: Session, connected: bool = True) -> Account:
    extra = {"yt_refresh_enc": encrypt("refresh-1"), "yt_channel_id": "UC1"} if connected else {}
    return make_account(
        session,
        label="YT #1",
        platform=Platform.youtube,
        route=Route.buffer,
        buffer_channel_id="ch-1",
        **extra,
    )


def published(session: Session, account: Account, options: dict, url: str | None) -> PostTarget:
    media = make_media(session, status=MediaStatus.ready)
    return make_target(
        session,
        media,
        account,
        caption="Judul video\nisi",
        status=TargetStatus.published,
        published_url=url,
        options=options,
    )


def token_mock(http: respx.MockRouter) -> respx.Route:
    def answer(request: httpx.Request) -> httpx.Response:
        form = parse_qs(request.content.decode())
        if form["grant_type"] == ["authorization_code"]:
            return httpx.Response(200, json={"access_token": "a0", "refresh_token": "refresh-new"})
        assert form["refresh_token"][0] in ("refresh-1", "refresh-new")
        return httpx.Response(200, json={"access_token": "a1", "expires_in": 3599})

    return http.post(TOKEN_URL).mock(side_effect=answer)


def test_video_id_from_buffer_links() -> None:
    assert video_id_from_url("https://youtube.com/shorts/abcdefghijk") == "abcdefghijk"
    assert video_id_from_url("https://www.youtube.com/watch?v=abcdefghijk&t=1") == "abcdefghijk"
    assert video_id_from_url("https://youtu.be/abcdefghijk") == "abcdefghijk"
    assert video_id_from_url(None) is None


def test_connect_needs_google_client(auth_client: TestClient, session: Session) -> None:
    account = yt_account(session, connected=False)
    res = auth_client.get(f"/api/v1/youtube/connect/{account.id}")
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "google_not_configured"


@pytest.mark.usefixtures("google")
def test_connect_flow_stores_channel(
    auth_client: TestClient, session: Session, http: respx.MockRouter
) -> None:
    account = yt_account(session, connected=False)
    url = auth_client.get(f"/api/v1/youtube/connect/{account.id}").json()["url"]
    params = parse_qs(urlparse(url).query)
    assert params["client_id"] == ["client-123.apps.googleusercontent.com"]
    assert params["redirect_uri"] == ["http://localhost:8000/api/v1/youtube/callback"]
    assert params["access_type"] == ["offline"]

    token_mock(http)
    http.get(f"{API}/channels").respond(
        json={"items": [{"id": "UCkoko", "snippet": {"title": "Koko Parfum"}}]}
    )
    res = auth_client.get(
        "/api/v1/youtube/callback",
        params={"state": params["state"][0], "code": "c0de"},
        follow_redirects=False,
    )
    assert res.status_code == 303
    assert res.headers["location"] == "http://localhost:8000/?youtube=Koko+Parfum#/akun"
    session.refresh(account)
    assert account.yt_channel_id == "UCkoko"
    assert decrypt(account.yt_refresh_enc or "") == "refresh-new"
    listed = auth_client.get("/api/v1/accounts").json()
    assert listed[0]["yt_channel_title"] == "Koko Parfum"
    assert "yt_refresh_enc" not in listed[0]

    res = auth_client.delete(f"/api/v1/youtube/connect/{account.id}")
    assert res.json()["yt_channel_title"] is None


@pytest.mark.usefixtures("google")
def test_callback_with_forged_state_reports_error(
    auth_client: TestClient, session: Session
) -> None:
    res = auth_client.get(
        "/api/v1/youtube/callback",
        params={"state": "forged", "code": "c0de"},
        follow_redirects=False,
    )
    assert "youtube_error=" in res.headers["location"]


def test_google_client_saved_from_settings(auth_client: TestClient) -> None:
    res = auth_client.put(
        "/api/v1/settings/google",
        json={
            "client_id": "client-123.apps.googleusercontent.com",
            "client_secret": "s3cret-value",
        },
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["google_client_id"] == "client-123.apps.googleusercontent.com"
    assert body["google_secret_hint"] == "…alue"
    assert body["google_source"] == "web"
    assert "s3cret-value" not in res.text


@pytest.mark.usefixtures("live")
def test_playlists_listed_and_created(
    auth_client: TestClient, session: Session, http: respx.MockRouter
) -> None:
    account = yt_account(session)
    token_mock(http)
    http.get(f"{API}/playlists").respond(
        json={"items": [{"id": PLAYLIST, "snippet": {"title": "Review"}, "status": {}}]}
    )
    created = http.post(f"{API}/playlists").respond(json={"id": "PLnew000000001"})
    listed = auth_client.get(f"/api/v1/youtube/playlists/{account.id}").json()
    assert listed == [{"id": PLAYLIST, "title": "Review", "privacy": "public"}]
    res = auth_client.post(
        f"/api/v1/youtube/playlists/{account.id}", json={"title": "Parfum", "privacy": "unlisted"}
    )
    assert res.status_code == 201
    sent = json.loads(created.calls.last.request.content)
    assert sent == {"snippet": {"title": "Parfum"}, "status": {"privacyStatus": "unlisted"}}


def test_thumbnail_upload_checks_the_file(auth_client: TestClient) -> None:
    res = auth_client.post("/api/v1/youtube/thumbnails", files={"file": ("a.png", PNG)})
    assert res.status_code == 201
    name = res.json()["id"]
    assert name.endswith(".png")
    assert auth_client.get(f"/api/v1/youtube/thumbnails/{name}").content == PNG
    bad = auth_client.post("/api/v1/youtube/thumbnails", files={"file": ("a.png", b"<svg>")})
    assert bad.status_code == 422


@pytest.mark.parametrize(
    "options",
    [{"tags": ["x" * 501]}, {"playlists": {"acc": ["bad id!"]}}, {"thumbnailId": "../etc"}],
)
def test_bad_youtube_options_rejected(
    auth_client: TestClient, session: Session, options: dict
) -> None:
    account = yt_account(session)
    res = auth_client.patch(f"/api/v1/accounts/{account.id}", json={"post_options": options})
    assert res.status_code == 422


async def _thumb() -> str:
    class Upload:
        async def read(self, n: int) -> bytes:
            return PNG

    return await save_thumbnail(Upload())  # type: ignore[arg-type]


@pytest.mark.usefixtures("live")
async def test_extras_applied_after_publish(session: Session, http: respx.MockRouter) -> None:
    account = yt_account(session)
    thumb = await _thumb()
    options = {"tags": ["parfum", "wangi tahan lama"], "playlists": {account.id: [PLAYLIST]}}
    target = published(
        session, account, options | {"thumbnailId": thumb}, "https://youtube.com/shorts/abcdefghijk"
    )
    token_mock(http)
    snippet = {"title": "Judul video", "description": "isi", "categoryId": "26", "tags": []}
    http.get(f"{API}/videos").respond(json={"items": [{"snippet": snippet}]})
    update = http.put(f"{API}/videos").respond(json={})
    add = http.post(f"{API}/playlistItems").respond(json={})
    thumb_set = http.post(f"{UPLOAD_API}/thumbnails/set").respond(json={})

    assert await youtube_extras() == 1
    session.refresh(target)
    assert target.yt_extras["state"] == "done"
    assert target.yt_extras["done"] == ["tags", f"playlist:{PLAYLIST}", "thumbnail"]
    body = json.loads(update.calls.last.request.content)
    assert body["id"] == "abcdefghijk"
    assert body["snippet"]["description"] == "isi"  # kept, videos.update replaces the snippet
    assert body["snippet"]["tags"] == ["parfum", "wangi tahan lama"]
    assert json.loads(add.calls.last.request.content)["snippet"]["playlistId"] == PLAYLIST
    assert thumb_set.calls.last.request.url.params["videoId"] == "abcdefghijk"
    assert thumb_set.calls.last.request.content == PNG
    assert await youtube_extras() == 0  # done once, never again


@pytest.mark.usefixtures("live")
async def test_extras_find_video_without_link(session: Session, http: respx.MockRouter) -> None:
    account = yt_account(session)
    target = published(session, account, {"playlists": {account.id: [PLAYLIST]}}, None)
    token_mock(http)
    http.get(f"{API}/channels").respond(
        json={"items": [{"contentDetails": {"relatedPlaylists": {"uploads": "UU1"}}}]}
    )
    item = {
        "title": "Judul video",
        "publishedAt": "2026-11-24T12:01:30Z",
        "resourceId": {"videoId": "zyxwvutsrqp"},
    }
    http.get(f"{API}/playlistItems").respond(json={"items": [{"snippet": item}]})
    add = http.post(f"{API}/playlistItems").respond(json={})
    await youtube_extras()
    session.refresh(target)
    assert target.yt_extras["state"] == "done"
    assert json.loads(add.calls.last.request.content)["snippet"]["resourceId"]["videoId"] == (
        "zyxwvutsrqp"
    )


@pytest.mark.usefixtures("live")
async def test_deleted_playlist_fails_once_and_tells_owner(
    session: Session, http: respx.MockRouter
) -> None:
    account = yt_account(session)
    target = published(
        session, account, {"playlists": {account.id: [PLAYLIST]}}, "https://youtu.be/abcdefghijk"
    )
    token_mock(http)
    error = {"error": {"code": 404, "errors": [{"reason": "playlistNotFound"}]}}
    http.post(f"{API}/playlistItems").respond(404, json=error)
    await youtube_extras()
    session.refresh(target)
    assert target.yt_extras["state"] == "failed"
    assert "Playlist nggak ketemu" in target.yt_extras["error"]
    assert session.exec(select(Notification)).one().text.startswith("⚠️ <b>YT #1</b>")


@pytest.mark.usefixtures("live")
async def test_quota_waits_without_counting(session: Session, http: respx.MockRouter) -> None:
    account = yt_account(session)
    target = published(session, account, {"tags": ["a"]}, "https://youtu.be/abcdefghijk")
    token_mock(http)
    error = {"error": {"code": 403, "errors": [{"reason": "quotaExceeded"}]}}
    http.get(f"{API}/videos").respond(403, json=error)
    await youtube_extras()
    session.refresh(target)
    assert "state" not in target.yt_extras
    assert target.yt_extras["attempts"] == 0
    assert target.yt_extras["next_at"]
    assert await youtube_extras() == 0  # waits until next_at


@pytest.mark.usefixtures("live")
async def test_not_connected_fails_with_hint(session: Session) -> None:
    account = yt_account(session, connected=False)
    target = published(session, account, {"tags": ["a"]}, "https://youtu.be/abcdefghijk")
    await youtube_extras()
    session.refresh(target)
    assert target.yt_extras["state"] == "failed"
    assert "Sambungkan di Akun & slot" in target.yt_extras["error"]


async def test_dry_run_uses_fake(session: Session) -> None:
    account = yt_account(session)
    target = published(session, account, {"tags": ["a"]}, None)
    await youtube_extras()
    session.refresh(target)
    assert target.yt_extras["state"] == "done"


async def test_posts_without_youtube_options_are_skipped(session: Session) -> None:
    published(session, yt_account(session), {"privacy": "unlisted"}, None)
    assert await youtube_extras() == 0
