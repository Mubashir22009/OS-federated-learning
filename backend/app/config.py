"""Application configuration"""
from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    """Application settings"""
    
    # API Settings
    api_title: str = "CKD Health Assistant API"
    api_version: str = "1.0.0"
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    debug: bool = True
    
    # Database Settings
    database_url: str = "sqlite:///./ckd_health.db"  # SQLite for now, can switch to PostgreSQL
    
    # Model Settings
    model_name: str = "google/medgemma-27b-it"
    lora_adapter: str = "MedVita/medgemma-27b-lora-swift"
    model_cache_dir: str = "./model_cache"
    use_4bit_quantization: bool = True  # For memory efficiency
    
    # File Upload Settings
    max_upload_size: int = 10 * 1024 * 1024  # 10MB
    upload_dir: str = "./uploads"
    allowed_extensions: list = [".jpg", ".jpeg", ".png", ".pdf"]
    
    # API Keys
    google_api_key: str = ""
    openrouter_api_key: str = ""
    tavily_api_key: str = ""
    
    class Config:
        env_file = ".env"
        case_sensitive = False
        extra = "ignore"


_settings = None


def get_settings() -> Settings:
    """Get cached settings instance"""
    return Settings()
