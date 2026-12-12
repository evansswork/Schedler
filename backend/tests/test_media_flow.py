import asyncio
import shutil
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
import respx
import time_machine
from fastapi.testclient import TestClient
from sqlmodel import Session, select

from app.cli import seed_accounts
from app.core.config import get_settings
from app.core.errors import DomainError
from app.jobs.process_media import process_media_job
from app.models import (
    EventLog,
    MediaAsset,
    MediaStatus,
    Platform,
    Route,
    TargetStatus,
)
from app.pipeline.download import Downloaded
from app.publishers import get_publisher
from app.publishers.buffer_client import BufferError
from app.publishers.errors import ErrorKind
from app.publishers.fake import FakePublisher
from app.services import media as media_service
from tests.clips import make_clip
from tests.factories import make_account, make_media, make_target

LINK = "https://www.tiktok.com/@owner/video/7300000000000000001"


@pytest.fixture(scope="module")
def vertical_clip(tmp_path_factory: pytest.TempPathFactory) -> Path:
    return make_clip(tmp_path_factory.mktemp("flow") / "v.mp4", "1080x1920")


@pytest.fixture
def fake_download(monkeypatch: pytest.MonkeyPatch, vertical_clip: Path) -> list[str]:
    """Replaces yt-dlp: copies a generated clip and reports progress. Returns called URLs."""
    calls: list[str] = []

    async def _download(url: str, dest: Path, on_progress: Callable[[int], None]) -> Downloaded:
        calls.append(url)
        on_progress(40)
        dest.parent.mkdir(parents=True, exist_ok=True)
        path = Path(shutil.copy(vertical_clip, dest.with_suffix(".mp4")))
        return Downloaded(path=path, caption="Caption dari TikTok #fyp")

    monkeypatch.setattr(media_service, "download_tiktok", _download)
    return calls


def _future(hours: int = 2) -> str:
    return (datetime.now(UTC) + timedelta(hours=hours)).isoformat()


def _schedule(client: TestClient, media_ids: list[str], account_ids: list[str]) -> Any:
    items = [
        {"media_id": m, "caption": "", "scheduled_at": _future(i + 1)}
        for i, m in enumerate(media_ids)
    ]
    return client.post("/api/v1/posts", json={"account_ids": account_ids, "items": items})


async def test_links_to_scheduled_end_to_end(
    auth_client: TestClient, session: Session, fake_download: list[str]
) -> None:
    seed_accounts(session)
    accounts = auth_client.get("/api/v1/accounts").json()
    ig = next(a["id"] for a in accounts if a["label"] == "IG #1")
    yt = next(a["id"] for a in accounts if a["label"] == "YT #1")
    links = [LINK, LINK.replace("01", "02"), LINK.replace("01", "03"), LINK]  # last one is a dupe

    res = auth_client.post("/api/v1/media/links", json={"urls": links})
    assert res.status_code == 201
    media_ids = [m["id"] for m in res.json()]
    assert len(media_ids) == 3

    # Scheduling before the download finishes is allowed; targets wait for the media.
    res = _schedule(auth_client, media_ids, [ig, yt])
    assert res.status_code == 201
    assert {t["status"] for t in res.json()} == {"waiting_media"}

    await process_media_job()

    media = auth_client.get("/api/v1/media", params={"ids": media_ids}).json()
    assert [m["status"] for m in media] == ["ready"] * 3
    assert all(m["orientation"] == "vertical" and m["yt_kind"] == "short" for m in media)
    assert media[0]["source_caption"] == "Caption dari TikTok #fyp"
    assert (
        auth_client.get(media[0]["public_url"].removeprefix("http://testserver")).status_code == 200
    )

    targets = auth_client.get("/api/v1/targets", params={"status": "queued_local"}).json()
    assert len(targets) == 6
    assert all(t["caption"] == "Caption dari TikTok #fyp" for t in targets)
    assert {t["yt_kind"] for t in targets if t["account"]["label"] == "YT #1"} == {"short"}
    assert not list((get_settings().media_dir / "incoming").iterdir())


async def test_upload_ready_media_schedules_directly_as_queued(
    auth_client: TestClient, session: Session, vertical_clip: Path
) -> None:
    account = make_account(session)
    with vertical_clip.open("rb") as f:
        res = auth_client.post(
            "/api/v1/media/upload", files=[("files", ("my video.MP4", f, "video/mp4"))]
        )
    assert res.status_code == 201
    media_id = res.json()[0]["id"]
    await process_media_job()
    res = _schedule(auth_client, [media_id], [account.id])
    assert [t["status"] for t in res.json()] == ["queued_local"]


def test_upload_rejects_non_mp4(auth_client: TestClient) -> None:
    res = auth_client.post(
        "/api/v1/media/upload", files=[("files", ("clip.mov", b"x", "video/quicktime"))]
    )
    assert res.status_code == 422
    assert res.json()["error"]["message"] == "clip.mov bukan file MP4. Cuma bisa upload MP4."


def test_links_rejects_non_tiktok_lines(auth_client: TestClient) -> None:
    res = auth_client.post("/api/v1/media/links", json={"urls": [LINK, "https://youtu.be/x"]})
    assert res.status_code == 422
    assert res.json()["error"]["detail"] == {"invalid": ["https://youtu.be/x"]}


async def test_download_failure_marks_media_and_targets_failed(
    monkeypatch: pytest.MonkeyPatch, session: Session
) -> None:
    async def _private(*_: Any) -> Downloaded:
        raise DomainError("ytdlp_private", "Videonya private atau sudah dihapus dari TikTok.")

    monkeypatch.setattr(media_service, "download_tiktok", _private)
    media = make_media(session)
    target = make_target(session, media, make_account(session))
    await process_media_job()

    session.expire_all()
    assert session.get_one(MediaAsset, media.id).status is MediaStatus.failed
    failed = session.get_one(type(target), target.id)
    assert failed.status is TargetStatus.failed
    assert failed.last_error_human == "Videonya private atau sudah dihapus dari TikTok."
    event = session.exec(select(EventLog).where(EventLog.entity_id == media.id)).one()
    assert event.message == "ytdlp_private"


async def test_concurrent_job_runs_process_each_media_once(
    session: Session, fake_download: list[str]
) -> None:
    make_media(session)
    await asyncio.gather(process_media_job(), process_media_job())
    assert fake_download == ["https://www.tiktok.com/@owner/video/1"]


async def test_two_workers_process_every_pending_video(
    session: Session, fake_download: list[str]
) -> None:
    """Both workers drain the queue in one run, each video processed once."""
    for i in range(3):
        make_media(session, source_url=f"https://www.tiktok.com/@owner/video/{i}")
    await process_media_job()
    assert sorted(fake_download) == [f"https://www.tiktok.com/@owner/video/{i}" for i in range(3)]
    statuses = session.exec(select(MediaAsset.status)).all()
    assert statuses == [MediaStatus.ready] * 3


async def test_tikwm_calls_are_spaced(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.pipeline import download

    waits: list[float] = []

    async def fake_sleep(s: float) -> None:
        waits.append(s)

    monkeypatch.setattr(download, "sleep", fake_sleep)
    monkeypatch.setattr(download, "API_GAP_S", 1.5)
    monkeypatch.setattr(download, "_api_last", 0.0)
    await download._api_turn()
    await download._api_turn()
    assert len(waits) == 1
    assert 1.4 < waits[0] <= 1.5


def test_reset_stuck_media_after_restart(session: Session) -> None:
    stuck = make_media(session, status=MediaStatus.downloading, progress_pct=60)
    done = make_media(session, status=MediaStatus.ready)
    assert media_service.reset_stuck_media() == 1
    session.expire_all()
    assert session.get_one(MediaAsset, stuck.id).status is MediaStatus.pending
    assert session.get_one(MediaAsset, done.id).status is MediaStatus.ready


@pytest.mark.parametrize(
    ("payload", "code"),
    [
        ({"account_ids": [], "items": []}, "no_accounts"),
        ({"account_ids": ["ACC"], "items": []}, "no_videos"),
    ],
)
def test_schedule_validation(auth_client: TestClient, payload: dict[str, Any], code: str) -> None:
    res = auth_client.post("/api/v1/posts", json=payload)
    assert res.status_code == 422
    assert res.json()["error"]["code"] == code


def test_schedule_rejects_past_time_and_failed_media(
    auth_client: TestClient, session: Session
) -> None:
    account = make_account(session)
    ready = make_media(session, status=MediaStatus.ready)
    past = (datetime.now(UTC) - timedelta(hours=1)).isoformat()
    res = auth_client.post(
        "/api/v1/posts",
        json={"account_ids": [account.id], "items": [{"media_id": ready.id, "scheduled_at": past}]},
    )
    assert res.json()["error"]["code"] == "time_in_past"
    failed = make_media(session, status=MediaStatus.failed)
    res = _schedule(auth_client, [failed.id], [account.id])
    assert res.json()["error"]["code"] == "media_unusable"


async def test_fake_publisher_contract(session: Session) -> None:
    media = make_media(session, status=MediaStatus.ready)
    ig = make_account(session)
    buffer = make_account(session, label="YT #1", route=Route.buffer)
    target = make_target(session, media, ig)
    publisher = get_publisher(ig, get_settings())
    assert isinstance(publisher, FakePublisher)
    assert await publisher.validate(target, media) == []
    assert (await publisher.submit(target, media)).status is TargetStatus.publishing
    with time_machine.travel(target.scheduled_at - timedelta(minutes=1), tick=False):
        assert (await publisher.sync(target)).status is target.status
    with time_machine.travel(target.scheduled_at, tick=False):
        assert (await publisher.sync(target)).status is TargetStatus.published
    buffered = await get_publisher(buffer, get_settings()).submit(target, media)
    assert buffered.status is TargetStatus.sent_to_buffer
    assert buffered.provider_ref == f"fake-{target.id}"


def test_unlinked_buffer_account_asks_to_connect_outside_dry_run(
    monkeypatch: pytest.MonkeyPatch, session: Session
) -> None:
    monkeypatch.setenv("DRY_RUN", "false")
    get_settings.cache_clear()
    yt = make_account(session, label="YT #1", platform=Platform.youtube, route=Route.buffer)
    with pytest.raises(BufferError) as exc:
        get_publisher(yt, get_settings())
    assert exc.value.kind is ErrorKind.reconnect
    assert exc.value.human == "YT #1 belum tersambung ke Buffer. Pilih channel di Akun & slot."


def test_recent_lists_live_tiktok_downloads_newest_first(
    auth_client: TestClient, session: Session
) -> None:
    res = auth_client.post("/api/v1/media/links", json={"urls": [LINK, LINK.replace("01", "02")]})
    first, second = (m["id"] for m in res.json())
    session.get_one(MediaAsset, first).status = MediaStatus.deleted
    session.commit()
    recent = auth_client.get("/api/v1/media/recent").json()
    assert [m["id"] for m in recent] == [second]


def test_library_lists_videos_with_post_counts(auth_client: TestClient, session: Session) -> None:
    from app.models import Platform, Route, TargetStatus
    from tests.factories import make_account, make_media, make_target

    account = make_account(session, platform=Platform.youtube, label="YT #1", route=Route.buffer)
    fresh = make_media(session, status=MediaStatus.ready)
    used = make_media(session, status=MediaStatus.ready)
    make_target(session, used, account, status=TargetStatus.queued_local)
    make_target(session, used, account, status=TargetStatus.cancelled)
    make_media(session, status=MediaStatus.deleted)
    make_media(session, status=MediaStatus.failed)

    res = auth_client.get("/api/v1/media/library")
    assert res.status_code == 200
    posts = {m["id"]: m["posts"] for m in res.json()}
    assert posts == {fresh.id: 0, used.id: 1}


def test_delete_media_refuses_while_a_post_still_needs_it(
    auth_client: TestClient, session: Session
) -> None:
    from app.models import Platform, Route, TargetStatus

    account = make_account(session, platform=Platform.youtube, label="YT #1", route=Route.buffer)
    used = make_media(session, status=MediaStatus.ready)
    make_target(session, used, account, status=TargetStatus.queued_local)
    done = make_media(session, status=MediaStatus.ready)
    make_target(session, done, account, status=TargetStatus.published)
    busy = make_media(session, status=MediaStatus.processing)

    assert auth_client.delete(f"/api/v1/media/{used.id}").status_code == 409
    assert auth_client.delete(f"/api/v1/media/{busy.id}").status_code == 409
    assert auth_client.delete(f"/api/v1/media/{done.id}").status_code == 204
    assert auth_client.delete(f"/api/v1/media/{done.id}").status_code == 404

    library = {m["id"] for m in auth_client.get("/api/v1/media/library").json()}
    assert library == {used.id, busy.id}


def test_same_link_twice_reuses_the_video(auth_client: TestClient, session: Session) -> None:
    link = "https://www.tiktok.com/@owner/video/7300000000000000001"
    first = auth_client.post("/api/v1/media/links", json={"urls": [link]}).json()
    again = auth_client.post(
        "/api/v1/media/links",
        json={"urls": [link, "https://www.tiktok.com/@owner/video/7300000000000000002"]},
    ).json()
    assert again[0]["id"] == first[0]["id"]
    assert again[1]["id"] != first[0]["id"]
    assert len(session.exec(select(MediaAsset)).all()) == 2


def test_same_video_in_another_link_form_reuses_it(
    auth_client: TestClient, session: Session, http: respx.MockRouter
) -> None:
    old = make_media(
        session,
        status=MediaStatus.ready,
        source_url="https://www.tiktok.com/@owner/video/7300000000000000009?is_from_webapp=1",
    )
    http.head("https://vt.tiktok.com/ZSabc/").respond(
        301, headers={"location": "https://www.tiktok.com/@owner/video/7300000000000000009?_r=1"}
    )
    res = auth_client.post(
        "/api/v1/media/links",
        json={
            "urls": [
                "https://vt.tiktok.com/ZSabc/",
                "https://m.tiktok.com/@owner/video/7300000000000000009?lang=id",
                "https://www.tiktok.com/@owner/video/73000000000000000091",
            ]
        },
    )
    assert res.status_code == 201, res.text
    ids = [m["id"] for m in res.json()]
    assert ids[0] == ids[1] == old.id
    assert ids[2] != old.id
    assert res.json()[2]["source_url"] == "https://www.tiktok.com/@owner/video/73000000000000000091"
