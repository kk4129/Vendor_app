"""
Core configuration module for ShopInStreet backend.
Loads settings from environment variables.
"""

from functools import lru_cache
from typing import List
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )
    
    # Application
    APP_NAME: str = "ShopInStreet"
    DEBUG: bool = True
    SECRET_KEY: str = "your-secret-key-change-in-production"
    API_V1_PREFIX: str = "/api/v1"
    
    # Database
    DATABASE_URL: str = "postgresql://postgres:122333@localhost:5432/merge_db"
    SYNC_DATABASE_URL: str = "postgresql://postgres:122333@localhost:5432/merge_db"
    
    # JWT
    JWT_SECRET_KEY: str = "your-jwt-secret-key"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    
    # CORS
    CORS_ORIGINS: str = "http://localhost:8081"
    
    #RazorPay
    RAZORPAY_KEY_ID: str = "rzp_live_RyFAarspI0HCPF"
    RAZORPAY_KEY_SECRET: str = "vULqf5LRz54s1NRo1oTMwgnr"
    
    @field_validator("CORS_ORIGINS")
    @classmethod
    def parse_cors_origins(cls, v: str) -> List[str]:
        """Parse comma-separated CORS origins."""
        return [origin.strip() for origin in v.split(",")]
    
    @property
    def DATABASE_URL_ASYNC(self) -> str:
        """Get async database URL."""
        return self.DATABASE_URL
    
    @property
    def DATABASE_URL_SYNC(self) -> str:
        """Get sync database URL for Alembic."""
        return self.SYNC_DATABASE_URL


@lru_cache()
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()


# Export settings instance
settings = get_settings()