from datetime import datetime
from uuid import UUID

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    id: Mapped[int] = mapped_column(primary_key=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )


class User(Base):
    __tablename__ = "users"
    name: Mapped[str]
    role: Mapped[str] = mapped_column(default="participant")


class Invite(Base):
    __tablename__ = "invites"
    digest: Mapped[str] = mapped_column(unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))


class Login(Base):
    __tablename__ = "sessions"
    digest: Mapped[str] = mapped_column(unique=True)
    csrf: Mapped[str]
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Card(Base):
    __tablename__ = "cards"
    __table_args__ = (
        CheckConstraint("octet_length(photo_sha256) = 32", name="ck_card_digest"),
        UniqueConstraint("author_id", "request_id"),
        CheckConstraint("category in ('food','life_hacks')"),
        CheckConstraint("status in ('pending','published','rejected','archived')"),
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
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Bookmark(Base):
    __tablename__ = "bookmarks"
    __table_args__ = (UniqueConstraint("user_id", "card_id"),)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    card_id: Mapped[int] = mapped_column(ForeignKey("cards.id"))


class Trial(Base):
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
