from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class Acceptance(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    token: str = Field(min_length=1)
    name: str | None = None


class Identity(BaseModel):
    id: int
    name: str
    csrf: str


Category = Literal["food", "life_hacks"]
Outcome = Literal["positive", "mixed", "negative"]


class Preview(BaseModel):
    id: int
    title: str
    category: Category
    author: str
    photo: str
    published_at: datetime
    is_saved: bool


class TrialView(BaseModel):
    id: int
    outcome: Outcome
    note: str
    author: str
    is_owner: bool


class Page[T](BaseModel):
    items: list[T]
    next_cursor: str | None


class Detail(Preview):
    difference: str
    materials: str | None
    minutes: int | None
    steps: str
    has_tried: bool
    trials: Page[TrialView]


class TrialInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    outcome: Outcome
    note: str = Field(min_length=1, max_length=500, pattern=r"^[^\x00]+$")
    request_id: UUID


class BookmarkState(BaseModel):
    is_saved: bool


class FieldIssue(BaseModel):
    model_config = ConfigDict(extra="forbid")
    field: Literal[
        "note", "outcome", "request_id", "card_id", "token", "name", "request"
    ]
    code: Literal["required", "too_short", "too_long", "invalid"]


class ValidationResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    detail: list[FieldIssue] = Field(min_length=1)


class InviteNameError(BaseModel):
    detail: str
