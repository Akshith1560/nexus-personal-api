from secrets import token_urlsafe
from typing import Literal, Self

from pydantic import Field, NonNegativeInt, PositiveInt, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    environment: Literal["development", "production"] = "development"
    storage_mode: Literal["memory", "sqlite", "postgres"] = "memory"
    cache_mode: Literal["memory", "redis"] = "memory"
    cache_namespace: str = Field(default="nexus", min_length=1, max_length=64)
    ai_provider: Literal["disabled", "mock", "openai", "ollama"] = "mock"
    ai_base_url: str = ""
    ai_api_key: SecretStr | None = None
    ai_default_model: str = "nexus-mock-1"
    rate_limit_rpm: PositiveInt = 120
    trusted_proxy_hops: NonNegativeInt = 0
    max_request_bytes: PositiveInt = 1_048_576
    db_pool_size: PositiveInt = 5
    db_max_overflow: NonNegativeInt = 10
    db_pool_recycle: PositiveInt = 300
    database_url: str = ""
    redis_url: str = ""
    webhook_encryption_key: SecretStr | None = Field(default=None, min_length=32)
    webhook_allow_loopback_for_tests: bool = False
    webhook_max_attempts: PositiveInt = 5
    webhook_timeout_seconds: PositiveInt = 5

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
        if self.environment == "production":
            if self.storage_mode == "memory":
                raise ValueError("STORAGE_MODE cannot be 'memory' in production")
            if "jwt_secret" not in self.model_fields_set:
                raise ValueError("JWT_SECRET must be explicitly set in production")
            if self.webhook_allow_loopback_for_tests:
                raise ValueError(
                    "WEBHOOK_ALLOW_LOOPBACK_FOR_TESTS cannot be enabled in production"
                )
            if not self.cors_origins or any(
                origin.strip() == "*" for origin in self.cors_origins
            ):
                raise ValueError(
                    "CORS_ORIGINS must list explicit trusted origins in production"
                )
        return self

    master_api_key: SecretStr | None = Field(default=None, min_length=32)
    jwt_secret: SecretStr = Field(
        default_factory=lambda: SecretStr(token_urlsafe(48)), min_length=32
    )
    cors_origins: list[str] = []
