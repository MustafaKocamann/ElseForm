from datetime import datetime
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    String,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Record(Base):
    __abstract__ = True
    id: Mapped[int] = mapped_column(primary_key=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class User(Record):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint("role in ('participant','reviewer')", name="ck_user_role"),
    )
    name: Mapped[str]
    role: Mapped[str] = mapped_column(default="participant")


class Invite(Record):
    __tablename__ = "invites"
    digest: Mapped[str] = mapped_column(unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))


class Login(Record):
    __tablename__ = "sessions"
    digest: Mapped[str] = mapped_column(unique=True)
    csrf: Mapped[str]
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Card(Record):
    __tablename__ = "cards"
    __table_args__ = (
        CheckConstraint("octet_length(photo_sha256) = 32", name="ck_card_digest"),
        UniqueConstraint("author_id", "request_id"),
        CheckConstraint("category in ('food','life_hacks')"),
        CheckConstraint(
            "status in ('pending','published','rejected','archived','closed')",
            name="ck_card_status",
        ),
        CheckConstraint("submission >= 1", name="ck_card_submission"),
        CheckConstraint("status != 'published' or published_at is not null"),
    )
    author_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    request_id: Mapped[UUID]
    category: Mapped[str]
    title: Mapped[str]
    difference: Mapped[str]
    materials: Mapped[str | None]
    steps: Mapped[str]
    minutes: Mapped[int | None]
    photo_key: Mapped[str]
    photo_alt: Mapped[str | None] = mapped_column(String(350))
    photo_equivalent: Mapped[bool | None]
    photo_sha256: Mapped[bytes | None]
    status: Mapped[str] = mapped_column(default="pending")
    submission: Mapped[int] = mapped_column(server_default="1")
    resubmit_photo: Mapped[bool | None]
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Review(Record):
    __tablename__ = "reviews"
    __table_args__ = (
        CheckConstraint(
            "decision in ('approved','rejected','closed')", name="ck_review_decision"
        ),
        CheckConstraint(
            "case when decision = 'approved' then reason is null "
            "else reason is not null and char_length(btrim(reason)) between 1 and 500 "
            "end",
            name="ck_review_reason",
        ),
        Index(
            "uq_review_submission",
            "card_id",
            "submission",
            unique=True,
            postgresql_where=text("decision != 'closed'"),
        ),
        Index(
            "uq_review_closure",
            "card_id",
            unique=True,
            postgresql_where=text("decision = 'closed'"),
        ),
    )
    card_id: Mapped[int] = mapped_column(ForeignKey("cards.id", name="fk_review_card"))
    reviewer_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", name="fk_review_reviewer")
    )
    submission: Mapped[int]
    decision: Mapped[str]
    reason: Mapped[str | None]


class Bookmark(Record):
    __tablename__ = "bookmarks"
    __table_args__ = (UniqueConstraint("user_id", "card_id"),)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    card_id: Mapped[int] = mapped_column(ForeignKey("cards.id"))


class Trial(Record):
    __tablename__ = "trials"
    __table_args__ = (
        UniqueConstraint("user_id", "request_id"),
        CheckConstraint("octet_length(photo_sha256) = 32", name="ck_trial_digest"),
        CheckConstraint("outcome in ('positive','mixed','negative')"),
        CheckConstraint("char_length(btrim(note)) between 1 and 500"),
    )
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    card_id: Mapped[int] = mapped_column(ForeignKey("cards.id"))
    outcome: Mapped[str]
    note: Mapped[str]
    photo_key: Mapped[str | None]
    photo_alt: Mapped[str | None] = mapped_column(String(350))
    photo_equivalent: Mapped[bool | None]
    photo_sha256: Mapped[bytes | None]
    request_id: Mapped[UUID]


class Pilot(Base):
    __tablename__ = "pilots"
    id: Mapped[int] = mapped_column(primary_key=True)
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class PilotMember(Base):
    __tablename__ = "pilot_members"
    pilot_id: Mapped[int] = mapped_column(
        ForeignKey("pilots.id", name="fk_pilot_member_pilot"), primary_key=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", name="fk_pilot_member_user"), primary_key=True
    )


class CardView(Base):
    __tablename__ = "card_views"
    __table_args__ = (
        ForeignKeyConstraint(
            ["pilot_id", "user_id"],
            ["pilot_members.pilot_id", "pilot_members.user_id"],
            name="fk_card_view_member",
        ),
    )
    pilot_id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(primary_key=True)
    card_id: Mapped[int] = mapped_column(
        ForeignKey("cards.id", name="fk_card_view_card"), primary_key=True
    )
    first_viewed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
