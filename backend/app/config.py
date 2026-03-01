from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache
from typing import List


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    # ── Application ──────────────────────────────────────────
    APP_NAME: str = "Albion Economic Engine"
    DEBUG: bool = False
    API_PREFIX: str = "/api/v1"
    CORS_ORIGINS: List[str] = ["http://localhost:3000", "http://localhost:80"]

    # ── PostgreSQL ────────────────────────────────────────────
    POSTGRES_HOST: str = "postgres"
    POSTGRES_PORT: int = 5432
    POSTGRES_DB: str = "albion"
    POSTGRES_USER: str = "albion"
    POSTGRES_PASSWORD: str = "albion_secret"

    @property
    def DATABASE_URL(self) -> str:
        return (
            f"postgresql+asyncpg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
            f"@{self.POSTGRES_HOST}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )

    @property
    def DATABASE_URL_SYNC(self) -> str:
        return (
            f"postgresql://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
            f"@{self.POSTGRES_HOST}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )

    # ── Redis ─────────────────────────────────────────────────
    REDIS_HOST: str = "redis"
    REDIS_PORT: int = 6379
    REDIS_DB: int = 0

    @property
    def REDIS_URL(self) -> str:
        return f"redis://{self.REDIS_HOST}:{self.REDIS_PORT}/{self.REDIS_DB}"

    # ── Albion Online Data API ────────────────────────────────
    ALBION_DATA_BASE_URL: str = "https://www.albion-online-data.com/api/v2"
    ALBION_KILLBOARD_BASE_URL: str = "https://killboard.game.albiononline.com/api"
    ALBION_ITEMS_DUMP_URL: str = (
        "https://raw.githubusercontent.com/broderickhyman/ao-bin-dumps/master/formatted/items.json"
    )

    # ── Reddit API ────────────────────────────────────────────
    REDDIT_CLIENT_ID: str = ""
    REDDIT_CLIENT_SECRET: str = ""
    REDDIT_USER_AGENT: str = "AlbionEconomicEngine/1.0"
    REDDIT_SUBREDDIT: str = "albiononline"

    # ── Cache TTLs (seconds) ──────────────────────────────────
    MARKET_PRICE_TTL: int = 300        # 5 min
    ROUTE_RISK_TTL: int = 900          # 15 min
    SENTIMENT_TTL: int = 3600          # 1 hour
    KILL_ACTIVITY_TTL: int = 600       # 10 min
    PREDICTION_TTL: int = 1800         # 30 min
    OPPORTUNITY_TTL: int = 600         # 10 min

    # ── Rate limiting ─────────────────────────────────────────
    RATE_LIMIT_PER_MINUTE: int = 60

    # ── Albion cities ─────────────────────────────────────────
    CITIES: List[str] = [
        "Caerleon", "Bridgewatch", "Fort Sterling",
        "Lymhurst", "Martlock", "Thetford", "Brecilien",
        "Black Market",
    ]

    # ── Risk model constants ──────────────────────────────────
    CHOKEPOINT_WEIGHT: float = 0.25
    KILL_ACTIVITY_WEIGHT: float = 0.40
    REDDIT_SENTIMENT_WEIGHT: float = 0.20

    # ── Capital stage thresholds ──────────────────────────────
    STARTER_MAX: int = 1_000_000       # < 1M
    MID_MAX: int = 20_000_000          # 1M – 20M
    # Endgame = > 20M


@lru_cache
def get_settings() -> Settings:
    return Settings()
