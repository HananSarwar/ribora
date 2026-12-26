from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Settings from environment variables, or from .env in the repository root."""

    model_config = SettingsConfigDict(env_file=("../.env", ".env"), extra="ignore")

    database_url: str
    # Only used online, where one password protects the whole site.
    site_password: str = ""
    # Without a key the rest of the site works, but the AI does not.
    anthropic_api_key: str = ""
    # The practice AI has its own address.
    anthropic_base_url: str = "https://api.anthropic.com"
    # Every call costs money. This is for the whole site, over 24 hours.
    ai_calls_per_day: int = 200


@lru_cache
def get_settings() -> Settings:
    return Settings()
