from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_ROOT / '.env',
        env_file_encoding='utf-8',
        extra='ignore',
    )

    cors_origins: str = 'http://127.0.0.1:5173,http://localhost:5173'
    max_hommes: int = 20
    max_femmes: int = 30
    google_sheet_id: str = ''
    google_sheet_tab: str = 'inscriptions'
    google_service_account_file: str = ''
    local_data_file: str = str(BACKEND_ROOT / 'data' / 'inscriptions.json')
    host: str = '127.0.0.1'
    port: int = 8000

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(',') if o.strip()]

    @property
    def use_google_sheet(self) -> bool:
        return bool(self.google_sheet_id and self.google_service_account_file)


@lru_cache
def get_settings() -> Settings:
    return Settings()
