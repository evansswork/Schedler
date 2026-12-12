"""youtube api

Revision ID: 7d2e4f1a6c88
Revises: 5b7c1e2a9d40
Create Date: 2026-12-12 22:00:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
import sqlmodel

from alembic import op

revision: str = "7d2e4f1a6c88"
down_revision: str | None = "5b7c1e2a9d40"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("account", schema=None) as batch_op:
        batch_op.add_column(
            sa.Column("yt_refresh_enc", sqlmodel.sql.sqltypes.AutoString(), nullable=True)
        )
        batch_op.add_column(
            sa.Column("yt_channel_id", sqlmodel.sql.sqltypes.AutoString(), nullable=True)
        )
        batch_op.add_column(
            sa.Column("yt_channel_title", sqlmodel.sql.sqltypes.AutoString(), nullable=True)
        )
    with op.batch_alter_table("posttarget", schema=None) as batch_op:
        batch_op.add_column(sa.Column("yt_extras", sa.JSON(), nullable=False, server_default="{}"))


def downgrade() -> None:
    with op.batch_alter_table("posttarget", schema=None) as batch_op:
        batch_op.drop_column("yt_extras")
    with op.batch_alter_table("account", schema=None) as batch_op:
        batch_op.drop_column("yt_channel_title")
        batch_op.drop_column("yt_channel_id")
        batch_op.drop_column("yt_refresh_enc")
