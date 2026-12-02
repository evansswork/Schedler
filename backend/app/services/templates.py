"""Caption templates: saved text blocks (often hashtag sets) the owner reuses."""

from pydantic import BaseModel, Field, field_validator
from sqlmodel import Session, col, func, select

from app.core.errors import DomainError
from app.models import CaptionTemplate

MAX_TEMPLATES = 50


class TemplateIn(BaseModel):
    name: str = Field(max_length=40)
    text: str = Field(max_length=2200)

    @field_validator("name", "text")
    @classmethod
    def _filled(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Nama dan isi template wajib diisi.")
        return v.strip()


def list_templates(session: Session) -> list[CaptionTemplate]:
    return list(session.exec(select(CaptionTemplate).order_by(col(CaptionTemplate.name))))


def create_template(session: Session, body: TemplateIn) -> CaptionTemplate:
    if session.exec(select(func.count()).select_from(CaptionTemplate)).one() >= MAX_TEMPLATES:
        raise DomainError(
            "too_many_templates",
            f"Maksimal {MAX_TEMPLATES} template. Hapus yang nggak dipakai dulu.",
            status_code=409,
        )
    template = CaptionTemplate(name=body.name, text=body.text)
    session.add(template)
    session.commit()
    session.refresh(template)
    return template


def delete_template(session: Session, template_id: str) -> None:
    template = session.get(CaptionTemplate, template_id)
    if template is None:
        raise DomainError("template_not_found", "Template nggak ditemukan.", status_code=404)
    session.delete(template)
    session.commit()
