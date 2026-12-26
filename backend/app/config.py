from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Settings from environment variables, or from .env in the repository root."""

    model_config = SettingsConfigDict(env_file=("../.env", ".env"), extra="ignore")

    database_url: str
    # Folder with our copy of Swiss-Prot, made by app/blast_library.py.
    blast_library: str = "/blast"
    # Only used online, where one password protects the whole site.
    site_password: str = ""
    # Without a key the rest of the site works, but the AI does not.
    gemini_api_key: str = ""
    # Google replaces its models often, and not every model is free.
    gemini_model: str = "gemini-3.6-flash"
    # The practice AI has its own address.
    gemini_base_url: str = "https://generativelanguage.googleapis.com"
    # The most questions for the AI, for the whole site, over 24 hours.
    ai_calls_per_day: int = 200
    ai_calls_per_person: int = 20
    # Send the login cookie only over https. For the real website, not for localhost.
    https_only: bool = False


@lru_cache
def get_settings() -> Settings:
    return Settings()
