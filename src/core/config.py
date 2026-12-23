# 读取环境变量
from pydantic_settings import BaseSettings
from functools import lru_cache

class Settings(BaseSettings):
    APP_NAME: str = "MyApp"
    APP_ENV: str = "development"
    APP_DEBUG: bool = True

    DB_HOST: str = "127.0.0.1"
    DB_PORT: int = 3306
    DB_USER: str = "root"
    DB_PASSWORD: str = ""
    DB_NAME: str = "myapp"

    # Redis
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379
    REDIS_PASSWORD: str = ""
    REDIS_DB: int = 0

    # MinIO
    MINIO_ENDPOINT: str = "localhost:9000"
    MINIO_ACCESS_KEY: str = "minioadmin"
    MINIO_SECRET_KEY: str = "minioadmin"
    MINIO_BUCKET: str = "knowledge-docs"
    MINIO_SECURE: bool = False


    # JWT 签名密钥与有效期（分钟）
    JWT_SECRET_KEY: str = "12af38e3ab85909849bfe0b89f89075d7677438a0f14c0304a46249ae513558d"
    JWT_EXPIRE_MINUTES: int = 30

    LOG_LEVEL: str = "DEBUG"
    LOG_DIR: str = "logs"

    # OpenAI（智能助手 MVP）—— 通用兜底
    OPENAI_API_KEY: str = ""
    OPENAI_BASE_URL: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"

    # 各厂商独立 key（智能助手模型选择用）
    DEEPSEEK_API_KEY: str = ""
    ZHIPU_API_KEY: str = ""
    DASHSCOPE_API_KEY: str = ""
    MOONSHOT_API_KEY: str = ""

    @property
    def DATABASE_URL(self) -> str:
        # 本地免 Docker 开发：直接使用 SQLite 文件库，无需安装 MySQL
        return "sqlite+aiosqlite:///./chenguang.db"

    # 指定环境变量文件
    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}

# 保存到内存缓存中。以后直接获取。
@lru_cache  # lru 把对象实例保存到内存中。这是一种单例的实现
def get_settings() -> Settings:
    return Settings()