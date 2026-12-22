"""Keep the original digest and accessibility fields on the card."""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"


def upgrade() -> None:
    op.add_column("cards", sa.Column("photo_alt", sa.String(350)))
    op.add_column("cards", sa.Column("photo_equivalent", sa.Boolean()))
    op.add_column("cards", sa.Column("photo_sha256", sa.LargeBinary()))
    op.create_check_constraint(
        "ck_card_digest", "cards", "octet_length(photo_sha256) = 32"
    )


def downgrade() -> None:
    raise RuntimeError("Roll back the application and retain the photo columns.")
