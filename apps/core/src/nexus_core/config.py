from typing import Literal

from pydantic import PositiveInt
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    storage_mode: Literal["memory"] = "memory"
    cache_mode: Literal["memory"] = "memory"
    ai_provider: Literal["mock"] = "mock"
    rate_limit_rpm: PositiveInt = 120
