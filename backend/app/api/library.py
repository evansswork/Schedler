import html
import re
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlmodel import Session, col, select

from app.core.db import get_session
from app.models import CaptionTemplate, Notification
from app.services.templates import TemplateIn, create_template, delete_template, list_templates

router = APIRouter()


@router.get("/templates")
def get_templates(session: Annotated[Session, Depends(get_session)]) -> list[CaptionTemplate]:
    return list_templates(session)


@router.post("/templates", status_code=201)
def post_template(
    body: TemplateIn, session: Annotated[Session, Depends(get_session)]
) -> CaptionTemplate:
    return create_template(session, body)


@router.delete("/templates/{template_id}", status_code=204)
def remove_template(template_id: str, session: Annotated[Session, Depends(get_session)]) -> None:
    delete_template(session, template_id)


class ActivityRead(BaseModel):
    id: str
    at: datetime
    text: str


_TAG = re.compile(r"<[^>]+>")


@router.get("/activity")
def activity(
    session: Annotated[Session, Depends(get_session)],
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
) -> list[ActivityRead]:
    """What happened, newest first: the same messages Telegram gets, as plain text."""
    rows = session.exec(
        select(Notification).order_by(col(Notification.created_at).desc()).limit(limit)
    )
    return [
        ActivityRead(id=n.id, at=n.created_at, text=html.unescape(_TAG.sub("", n.text)))
        for n in rows
    ]
