"""Record review decisions, submission numbers and safety closures."""

import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"


def upgrade() -> None:
    op.execute("""DO $$ BEGIN
        IF EXISTS (SELECT FROM users WHERE role NOT IN ('participant','reviewer')) THEN
            RAISE EXCEPTION 'Every users.role must be participant or reviewer. '
                'Correct the other roles and run the migration again.';
        END IF;
    END $$""")
    op.create_check_constraint(
        "ck_user_role", "users", "role in ('participant','reviewer')"
    )
    # The default lets the previous application insert cards after a rollback.
    op.add_column(
        "cards",
        sa.Column("submission", sa.Integer(), server_default="1", nullable=False),
    )
    op.add_column("cards", sa.Column("resubmit_photo", sa.Boolean()))
    op.create_check_constraint("ck_card_submission", "cards", "submission >= 1")
    op.drop_constraint("cards_status_check", "cards", type_="check")
    op.create_check_constraint(
        "ck_card_status",
        "cards",
        "status in ('pending','published','rejected','archived','closed')",
    )
    op.create_table(
        "reviews",
        sa.Column("card_id", sa.Integer(), nullable=False),
        sa.Column("reviewer_id", sa.Integer(), nullable=False),
        sa.Column("submission", sa.Integer(), nullable=False),
        sa.Column("decision", sa.String(), nullable=False),
        sa.Column("reason", sa.String(), nullable=True),
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "decision in ('approved','rejected','closed')", name="ck_review_decision"
        ),
        sa.CheckConstraint(
            "case when decision = 'approved' then reason is null "
            "else reason is not null and char_length(btrim(reason)) between 1 and 500 "
            "end",
            name="ck_review_reason",
        ),
        sa.ForeignKeyConstraint(["card_id"], ["cards.id"], name="fk_review_card"),
        sa.ForeignKeyConstraint(
            ["reviewer_id"], ["users.id"], name="fk_review_reviewer"
        ),
        sa.PrimaryKeyConstraint("id", name="pk_reviews"),
    )
    op.create_index(
        "uq_review_submission",
        "reviews",
        ["card_id", "submission"],
        unique=True,
        postgresql_where=sa.text("decision != 'closed'"),
    )
    op.create_index(
        "uq_review_closure",
        "reviews",
        ["card_id"],
        unique=True,
        postgresql_where=sa.text("decision = 'closed'"),
    )


def downgrade() -> None:
    raise RuntimeError(
        "Suspend writes, roll back the application and retain the review records."
    )
