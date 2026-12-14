from pydantic import BaseModel, ConfigDict, Field


class Acceptance(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    token: str = Field(min_length=1)
    name: str | None = None


class Identity(BaseModel):
    id: int
    name: str
    csrf: str
