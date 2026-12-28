from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    ValidationInfo,
    field_validator,
)
from pydantic_core import PydanticCustomError

UNSTORABLE = "unstorable_id"


def storable(value: int) -> int:
    # PostgreSQL raises an error for a number that does not fit the column.
    if not 0 < value < 2**31:
        raise PydanticCustomError(UNSTORABLE, "No record has this ID")
    return value


# A path ID outside the column is missing, so it is answered with 404.
RecordId = Annotated[int, AfterValidator(storable)]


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


class CardFields(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    category: Category
    title: str = Field(min_length=1, max_length=80)
    difference: str = Field(min_length=1, max_length=240)
    steps: str = Field(min_length=1, max_length=800)
    materials: str | None = Field(default=None, max_length=300)
    minutes: int | None = Field(default=None, ge=1, le=2147483647)
    photo_equivalent: bool
    photo_alt: str | None = Field(default=None, max_length=350)


class CardInput(CardFields):
    request_id: UUID


class ResubmissionInput(CardFields):
    submission: int = Field(ge=1, le=2147483647)


class AuthorCard(BaseModel):
    id: int
    category: Category
    title: str
    difference: str
    materials: str | None
    steps: str
    minutes: int | None
    photo: str
    photo_equivalent: bool | None
    photo_alt: str | None
    status: Literal["pending", "published", "rejected", "archived"]
    published_at: datetime | None
    submission: int
    reason: str | None


class PendingCard(AuthorCard):
    author: str
    previous_reason: str | None


class DecisionInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    submission: int = Field(ge=1, le=2147483647)
    decision: Literal["approved", "rejected"]
    reason: str | None = Field(
        default=None,
        min_length=1,
        max_length=500,
        pattern=r"^[^\x00]+$",
        validate_default=True,
    )

    @field_validator("reason", mode="before")
    @classmethod
    def match_decision(cls, value: object, info: ValidationInfo) -> object:
        # A model validator would lose the location that the field error needs.
        decision = info.data.get("decision")
        if decision == "rejected" and value is None:
            raise PydanticCustomError("missing", "Reason required")
        if decision == "approved" and value is not None:
            raise PydanticCustomError("unexpected_reason", "Reason not allowed")
        return value


class CloseInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    reason: str = Field(min_length=1, max_length=500, pattern=r"^[^\x00]+$")


class ReviewView(BaseModel):
    card_id: int
    submission: int
    decision: Literal["approved", "rejected", "closed"]
    reason: str | None
    created_at: datetime


class Preview(BaseModel):
    id: int
    title: str
    category: Category
    author: str
    photo_alt: str | None
    photo_equivalent: bool | None
    photo: str
    published_at: datetime
    is_saved: bool


class TrialView(BaseModel):
    id: int
    outcome: Outcome
    note: str
    author: str
    is_owner: bool
    photo: str | None
    photo_alt: str | None
    photo_equivalent: bool | None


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
    status: Literal["published", "archived"]
    can_close: bool
    count_view: bool


class TrialInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    outcome: Outcome
    note: str = Field(min_length=1, max_length=500, pattern=r"^[^\x00]+$")
    request_id: UUID


class TrialPhotoInput(TrialInput):
    photo_equivalent: bool
    photo_alt: str | None = Field(default=None, max_length=350)


class BookmarkState(BaseModel):
    is_saved: bool


class ViewState(BaseModel):
    is_viewed: Literal[True]


class FieldIssue(BaseModel):
    model_config = ConfigDict(extra="forbid")
    field: Literal[
        "note",
        "outcome",
        "request_id",
        "card_id",
        "token",
        "name",
        "request",
        "title",
        "category",
        "difference",
        "steps",
        "materials",
        "minutes",
        "photo",
        "photo_alt",
        "photo_equivalent",
        "submission",
        "decision",
        "reason",
    ]
    code: Literal["required", "too_short", "too_long", "invalid"]


class ValidationResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")
    detail: list[FieldIssue] = Field(min_length=1)


class InviteNameError(BaseModel):
    detail: str
