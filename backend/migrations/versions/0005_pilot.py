"""Record pilots, their members and the first opening of each card."""

import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"


def upgrade() -> None:
    op.create_table(
        "pilots",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_pilots"),
    )
    op.create_table(
        "pilot_members",
        sa.Column("pilot_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(
            ["pilot_id"], ["pilots.id"], name="fk_pilot_member_pilot"
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], name="fk_pilot_member_user"),
        sa.PrimaryKeyConstraint("pilot_id", "user_id", name="pk_pilot_members"),
    )
    op.create_table(
        "card_views",
        sa.Column("pilot_id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("card_id", sa.Integer(), nullable=False),
        sa.Column("first_viewed_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(
            ["pilot_id", "user_id"],
            ["pilot_members.pilot_id", "pilot_members.user_id"],
            name="fk_card_view_member",
        ),
        sa.ForeignKeyConstraint(["card_id"], ["cards.id"], name="fk_card_view_card"),
        sa.PrimaryKeyConstraint("pilot_id", "user_id", "card_id", name="pk_card_views"),
    )


def downgrade() -> None:
    raise RuntimeError(
        "Suspend writes, roll back the application and retain the pilot records."
    )
