from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Settings from environment variables, or from .env in the repository root."""

    model_config = SettingsConfigDict(env_file=("../.env", ".env"), extra="ignore")

    database_url: str
    # Only used online, where one password protects the whole site.
    site_password: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()
