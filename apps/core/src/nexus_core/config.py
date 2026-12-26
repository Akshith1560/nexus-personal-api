from secrets import token_urlsafe
from typing import Literal, Self

from pydantic import Field, PositiveInt, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    storage_mode: Literal["memory", "sqlite", "postgres"] = "memory"
    cache_mode: Literal["memory", "redis"] = "memory"
    ai_provider: Literal[
        "mock", "openai", "anthropic", "gemini", "openai_compatible"
    ] = "mock"
    ai_api_key: SecretStr | None = None
    ai_model: str = Field(default="", max_length=128)
    ai_base_url: str = ""
    allow_external_ai: bool = False
    webhook_secret: SecretStr | None = Field(default=None, min_length=32)
    inbound_secret: SecretStr | None = Field(default=None, min_length=32)
    cron_secret: SecretStr | None = Field(default=None, min_length=32)
    backup_secret: SecretStr | None = Field(default=None, min_length=32)
    allow_webhook_delivery: bool = False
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
        if self.ai_provider != "mock":
            if not (
                self.allow_external_ai
                and self.ai_api_key
                and self.ai_api_key.get_secret_value()
                and self.ai_model.strip()
            ):
                raise ValueError("External AI requires explicit opt-in, model and key")
            if self.ai_provider == "openai_compatible":
                from urllib.parse import urlsplit

                url = urlsplit(self.ai_base_url)
                if (
                    url.scheme != "https"
                    or not url.hostname
                    or url.username
                    or url.password
                    or url.query
                    or url.fragment
                ):
                    raise ValueError("Use an HTTPS compatible provider base URL")
        if self.allow_webhook_delivery and not self.webhook_secret:
            raise ValueError("Webhook delivery needs a signing secret")
        return self

    master_api_key: SecretStr | None = Field(default=None, min_length=32)
    jwt_secret: SecretStr = Field(
        default_factory=lambda: SecretStr(token_urlsafe(48)), min_length=32
    )
    cors_origins: list[str] = []
