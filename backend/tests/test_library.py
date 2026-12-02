from fastapi.testclient import TestClient
from sqlmodel import Session

from app.services.notifications import notify


def test_templates_crud(auth_client: TestClient) -> None:
    res = auth_client.post(
        "/api/v1/templates", json={"name": " Hashtag parfum ", "text": "#parfum"}
    )
    assert res.status_code == 201, res.text
    created = res.json()
    assert created["name"] == "Hashtag parfum"
    assert [t["name"] for t in auth_client.get("/api/v1/templates").json()] == ["Hashtag parfum"]
    assert auth_client.delete(f"/api/v1/templates/{created['id']}").status_code == 204
    assert auth_client.get("/api/v1/templates").json() == []
    assert auth_client.delete(f"/api/v1/templates/{created['id']}").status_code == 404


def test_template_needs_text(auth_client: TestClient) -> None:
    res = auth_client.post("/api/v1/templates", json={"name": "Kosong", "text": "   "})
    assert res.status_code == 422
    assert res.json()["error"]["message"] == "Nama dan isi template wajib diisi."


def test_activity_is_plain_text_newest_first(auth_client: TestClient, session: Session) -> None:
    notify(session, "✅ Tayang di <b>IG #1</b> &amp; YT #1")
    session.commit()
    notify(session, "❌ Gagal di <b>YT #2</b>")
    session.commit()
    texts = [a["text"] for a in auth_client.get("/api/v1/activity").json()]
    assert texts == ["❌ Gagal di YT #2", "✅ Tayang di IG #1 & YT #1"]
