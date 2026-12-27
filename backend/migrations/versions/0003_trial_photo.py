"""Store the original photo digest and accessibility fields on the trial."""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"


def upgrade() -> None:
    op.add_column("trials", sa.Column("photo_alt", sa.String(350)))
    op.add_column("trials", sa.Column("photo_equivalent", sa.Boolean()))
    op.add_column("trials", sa.Column("photo_sha256", sa.LargeBinary()))
    op.create_check_constraint(
        "ck_trial_digest", "trials", "octet_length(photo_sha256) = 32"
    )


def downgrade() -> None:
    raise RuntimeError("Suspend trial writes and retain the photo columns and files.")
