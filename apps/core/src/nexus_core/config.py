from typing import Literal, Self

from pydantic import PositiveInt, model_validator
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
