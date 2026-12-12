import logging
import sqlite3
from contextlib import closing
from functools import lru_cache
from pathlib import Path
from typing import Literal

from cryptography.fernet import Fernet, InvalidToken
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[3]
logger = logging.getLogger(__name__)

_R2_FIELDS = (
    "r2_account_id",
    "r2_access_key_id",
    "r2_secret_access_key",
    "r2_bucket",
    "r2_public_base_url",
)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=REPO_ROOT / ".env", extra="ignore")

    app_env: Literal["local", "production"] = "local"
    dry_run: bool = True
    app_base_url: str = "http://localhost:8000"
    tz_default: str = "Asia/Jakarta"
    secret_key: str = ""
    fernet_key: str = ""
    admin_password_hash: str = ""
    database_url: str = "sqlite:///./data/schedler.db"
    scheduler_enabled: bool = True

    storage_backend: Literal["r2", "local_public"] = "r2"
    media_dir: Path = Path("./media")
    static_dir: Path = Path("./frontend/dist")  # built SPA; served at / when it exists
    public_media_base_url: str = ""
    r2_account_id: str = ""
    r2_access_key_id: str = ""
    r2_secret_access_key: str = ""
    r2_bucket: str = ""
    r2_public_base_url: str = ""

    # Platform limits change; verify against current docs (video-pipeline skill).
    ig_reels_max_seconds: int = 900
    tiktok_max_seconds: int = 600

    ig_graph_version: str = "v27.0"

    telegram_bot_token: str = ""
    telegram_chat_id: str = ""

    buffer_api_keys: str = ""  # comma-separated, one per legitimately owned Buffer organization

    # Google OAuth client for the YouTube Data API (playlists, tags, thumbnails; ADR-012)
    google_client_id: str = ""
    google_client_secret: str = ""

    @property
    def buffer_keys(self) -> list[str]:
        return [k.strip() for k in self.buffer_api_keys.split(",") if k.strip()]

    @model_validator(mode="after")
    def _check_and_resolve(self) -> Settings:
        missing = [f for f in ("secret_key", "fernet_key") if not getattr(self, f)]
        if self.storage_backend == "r2":
            missing += [f for f in _R2_FIELDS if not getattr(self, f)]
        elif not self.public_media_base_url:
            missing.append("public_media_base_url")
        if missing:
            names = ", ".join(f.upper() for f in missing)
            raise ValueError(f"Missing required settings in .env: {names}")
        try:
            Fernet(self.fernet_key)
        except ValueError as exc:
            raise ValueError("FERNET_KEY in .env is not a valid Fernet key") from exc

        # Relative paths in .env are relative to the repo root, not the process cwd.
        if not self.media_dir.is_absolute():
            self.media_dir = REPO_ROOT / self.media_dir
        if not self.static_dir.is_absolute():
            self.static_dir = REPO_ROOT / self.static_dir
        prefix = "sqlite:///"
        db_path = Path(self.database_url.removeprefix(prefix))
        if self.database_url.startswith(prefix) and not db_path.is_absolute():
            self.database_url = f"{prefix}{REPO_ROOT / db_path}"
        return self


# Settings the owner may change in Pengaturan. Stored Fernet-encrypted in the `setting`
# table as "env.<field>"; a stored value wins over .env. Everything else stays in .env.
WEB_EDITABLE = (
    "dry_run",
    "telegram_bot_token",
    "telegram_chat_id",
    "buffer_api_keys",
    "admin_password_hash",
    "google_client_id",
    "google_client_secret",
)
WEB_PREFIX = "env."


def _web_overrides(base: Settings) -> dict[str, object]:
    """Read overrides with plain sqlite3: the SQLModel engine itself needs these settings."""
    prefix = "sqlite:///"
    if not base.database_url.startswith(prefix):
        return {}
    path = base.database_url.removeprefix(prefix)
    if not Path(path).exists():
        return {}
    try:
        with closing(sqlite3.connect(f"file:{path}?mode=ro", uri=True)) as db:
            rows = db.execute(
                "SELECT key, value_enc FROM setting WHERE key LIKE ?", (WEB_PREFIX + "%",)
            ).fetchall()
    except sqlite3.Error:
        return {}  # table not migrated yet
    fernet = Fernet(base.fernet_key)
    out: dict[str, object] = {}
    for key, value_enc in rows:
        field = key.removeprefix(WEB_PREFIX)
        if field not in WEB_EDITABLE or value_enc is None:
            continue
        try:
            value = fernet.decrypt(value_enc.encode()).decode()
        except InvalidToken:
            logger.warning("setting %s could not be decrypted (FERNET_KEY changed?)", key)
            continue
        out[field] = value == "true" if field == "dry_run" else value
    return out


@lru_cache
def get_settings() -> Settings:
    base = Settings()
    return base.model_copy(update=_web_overrides(base))
