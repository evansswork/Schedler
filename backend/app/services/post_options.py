"""Per-post platform options, named like Buffer's metadata fields so they pass straight through."""

import re
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

_IG_USERNAME = re.compile(r"^[A-Za-z0-9._]{1,30}$")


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

    def dump(self) -> dict[str, Any]:
        return self.model_dump(exclude_none=True)
