import httpx
import pytest
import respx
from fastapi.testclient import TestClient
from sqlmodel import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.models import Setting
from app.publishers.buffer_client import ENDPOINT
from app.services import config
from tests.test_buffer_client import fixture

TOKEN = "123456:ABCDEFghijklmnop"


@pytest.fixture(autouse=True)
def fresh_settings() -> None:
    get_settings.cache_clear()


def test_web_value_overrides_env_and_is_encrypted(session: Session) -> None:
    assert get_settings().telegram_chat_id == ""
    config.save(session, "telegram_chat_id", "987")
    assert get_settings().telegram_chat_id == "987"
    row = session.get(Setting, "env.telegram_chat_id")
    assert row is not None and row.value is None and "987" not in (row.value_enc or "")
    config.save(session, "telegram_chat_id", None)
    assert get_settings().telegram_chat_id == ""


def test_dry_run_toggle(auth_client: TestClient, session: Session) -> None:
    from app.models import TargetStatus
    from tests.factories import make_account, make_media, make_target

    media, account = make_media(session), make_account(session)
    pretend = make_target(
        session, media, account, status=TargetStatus.sent_to_buffer, provider_ref="fake-x"
    )
    real = make_target(
        session, media, account, status=TargetStatus.sent_to_buffer, provider_ref="bp-1"
    )
    res = auth_client.put("/api/v1/settings/dry-run", json={"enabled": False})
    assert res.status_code == 200, res.text
    assert (res.json()["dry_run"], res.json()["dry_run_source"]) == (False, "web")
    assert get_settings().dry_run is False
    session.refresh(pretend)
    session.refresh(real)
    assert (pretend.status, pretend.provider_ref) == (TargetStatus.queued_local, None)
    assert real.status is TargetStatus.sent_to_buffer
    auth_client.put("/api/v1/settings/dry-run", json={"enabled": True})
    assert get_settings().dry_run is True


def test_telegram_is_checked_before_saving(auth_client: TestClient, http: respx.MockRouter) -> None:
    me = http.get(f"https://api.telegram.org/bot{TOKEN}/getMe").mock(
        return_value=httpx.Response(200, json={"ok": True, "result": {"username": "schedlerbot"}})
    )
    res = auth_client.put("/api/v1/settings/telegram", json={"bot_token": TOKEN, "chat_id": "42"})
    assert res.status_code == 200, res.text
    assert me.called and res.json()["bot"] == "schedlerbot"
    body = res.json()["config"]
    assert body["telegram_chat_id"] == "42" and body["telegram_token_hint"] == "…mnop"
    assert TOKEN not in res.text


def test_bad_telegram_token_is_not_saved(auth_client: TestClient, http: respx.MockRouter) -> None:
    http.get(f"https://api.telegram.org/bot{TOKEN}/getMe").mock(
        return_value=httpx.Response(401, json={"ok": False, "description": "Unauthorized"})
    )
    res = auth_client.put("/api/v1/settings/telegram", json={"bot_token": TOKEN, "chat_id": "42"})
    assert res.status_code == 422
    assert get_settings().telegram_bot_token == ""


def test_buffer_key_is_checked_then_used(auth_client: TestClient, http: respx.MockRouter) -> None:
    http.post(ENDPOINT).mock(
        side_effect=lambda req: httpx.Response(
            200,
            json=fixture("organizations.json")
            if b"organizations" in req.content
            else fixture("channels.json"),
        )
    )
    res = auth_client.put("/api/v1/settings/buffer", json={"api_key": "buffer-key-123456"})
    assert res.status_code == 200, res.text
    assert res.json()["channels"] == 4
    assert get_settings().buffer_keys == ["buffer-key-123456"]
    assert auth_client.get("/api/v1/accounts/buffer-channels").status_code == 200


def test_password_change(auth_client: TestClient, session: Session) -> None:
    config.save(session, "admin_password_hash", hash_password("lama-12345"))
    bad = auth_client.put("/api/v1/settings/password", json={"current": "x", "new": "baru-12345"})
    assert bad.status_code == 422
    ok = auth_client.put(
        "/api/v1/settings/password", json={"current": "lama-12345", "new": "baru-12345"}
    )
    assert ok.status_code == 204
    from argon2 import PasswordHasher

    assert PasswordHasher().verify(get_settings().admin_password_hash, "baru-12345")
