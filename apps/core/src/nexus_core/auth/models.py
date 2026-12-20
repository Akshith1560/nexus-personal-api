from typing import Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

type Scope = Literal[
    "profile:write",
    "hub:read",
    "hub:write",
    "ai:exec",
    "ai:admin",
    "catalog:write",
    "system:read",
    "admin:*",
]


class NewKey(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=100)
    scopes: list[Scope] = Field(min_length=1, max_length=8)
    rate_limit_rpm: int = Field(default=120, ge=1, le=10000, strict=True)
    expires_at: AwareDatetime | None = None


class Refresh(BaseModel):
    model_config = ConfigDict(extra="forbid")
    refresh_token: str = Field(min_length=32, max_length=256)
