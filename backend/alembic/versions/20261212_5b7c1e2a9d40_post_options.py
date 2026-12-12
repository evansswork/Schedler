"""post options

Revision ID: 5b7c1e2a9d40
Revises: 938bafcb396d
Create Date: 2026-12-12 20:00:00
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "5b7c1e2a9d40"
down_revision: str | None = "938bafcb396d"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("account", schema=None) as batch_op:
        batch_op.add_column(
            sa.Column("post_options", sa.JSON(), nullable=False, server_default="{}")
        )
    with op.batch_alter_table("posttarget", schema=None) as batch_op:
        batch_op.add_column(sa.Column("options", sa.JSON(), nullable=False, server_default="{}"))


def downgrade() -> None:
    with op.batch_alter_table("posttarget", schema=None) as batch_op:
        batch_op.drop_column("options")
    with op.batch_alter_table("account", schema=None) as batch_op:
        batch_op.drop_column("post_options")
