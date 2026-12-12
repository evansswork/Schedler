"""Per-post platform options. Buffer fields keep Buffer's names so they pass straight through
(whitelisted in publishers/buffer.OPTION_KEYS); the YouTube API fields are applied by
services/youtube.py after the post is live."""

import re
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

_IG_USERNAME = re.compile(r"^[A-Za-z0-9._]{1,30}$")
_PLAYLIST_ID = re.compile(r"^[A-Za-z0-9_-]{10,64}$")
YT_TAGS_MAX = 500


class PostOptions(BaseModel):
    """Every field is optional: None means the platform's own default."""

    model_config = ConfigDict(extra="forbid")

    # all platforms
    isAiGenerated: bool | None = None
    thumbnailOffset: int | None = Field(default=None, ge=0)  # cover frame, ms (IG, YouTube)
    # YouTube
    privacy: Literal["public", "unlisted", "private"] | None = None
    madeForKids: bool | None = None
    notifySubscribers: bool | None = None
    license: Literal["youtube", "creativeCommon"] | None = None
    embeddable: bool | None = None
    # YouTube Data API, applied after Buffer publishes (ADR-012); never sent to Buffer
    tags: list[str] | None = Field(default=None, max_length=60)
    playlists: dict[str, list[str]] | None = None  # account id → playlist ids (per channel)
    thumbnailId: str | None = Field(default=None, pattern=r"^[A-Za-z0-9_-]{16,64}\.(jpg|png)$")
    # Instagram
    firstComment: str | None = Field(default=None, max_length=2200)
    collaborators: list[str] | None = Field(default=None, max_length=5)
    shouldShareToFeed: bool | None = None
    trialReelGraduationStrategy: Literal["automatic", "manual"] | None = None
    # TikTok
    isBrandedContent: bool | None = None
    isBrandOrganic: bool | None = None

    @field_validator("collaborators")
    @classmethod
    def _usernames(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        names = [v.strip().removeprefix("@") for v in value if v.strip()]
        if bad := [n for n in names if not _IG_USERNAME.match(n)]:
            raise ValueError(f"Username Instagram nggak valid: {bad[0]}")
        return names

    @field_validator("tags")
    @classmethod
    def _tags(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        tags = list(dict.fromkeys(t.strip().lstrip("#") for t in value if t.strip()))
        # YouTube counts quotes around tags with spaces toward its 500-character limit.
        size = sum(len(t) + (2 if " " in t else 0) for t in tags) + max(len(tags) - 1, 0)
        if size > YT_TAGS_MAX:
            raise ValueError(f"Tag YouTube maksimal {YT_TAGS_MAX} karakter total.")
        return tags

    @field_validator("playlists")
    @classmethod
    def _playlists(cls, value: dict[str, list[str]] | None) -> dict[str, list[str]] | None:
        if value is None:
            return None
        for ids in value.values():
            if len(ids) > 10 or not all(_PLAYLIST_ID.match(i) for i in ids):
                raise ValueError("Playlist YouTube nggak valid.")
        return {k: v for k, v in value.items() if v}

    def dump(self) -> dict[str, Any]:
        return self.model_dump(exclude_none=True)
