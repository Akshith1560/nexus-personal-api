from secrets import token_urlsafe
from typing import Literal, Self

from pydantic import Field, PositiveInt, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    storage_mode: Literal["memory", "sqlite", "postgres"] = "memory"
    cache_mode: Literal["memory", "redis"] = "memory"
    ai_provider: Literal["mock"] = "mock"
    rate_limit_rpm: PositiveInt = 120
    database_url: str = ""
    redis_url: str = ""

    @model_validator(mode="after")
    def validate_urls(self) -> Self:
        prefix = {
            "sqlite": "sqlite+aiosqlite:///",
            "postgres": "postgresql+asyncpg://",
        }.get(self.storage_mode)
        if prefix and not self.database_url.startswith(prefix):
            raise ValueError("DATABASE_URL must match storage mode")
        if self.cache_mode == "redis" and not self.redis_url.startswith(
            ("redis://", "rediss://")
        ):
            raise ValueError("REDIS_URL required")
        return self

    master_api_key: SecretStr | None = Field(default=None, min_length=32)
    jwt_secret: SecretStr = Field(
        default_factory=lambda: SecretStr(token_urlsafe(48)), min_length=32
    )
    cors_origins: list[str] = []
