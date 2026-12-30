import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings:
    APP_NAME: str = os.getenv("APP_NAME", "NoteNest")
    APP_ENV: str = os.getenv("APP_ENV", "development")
    APP_URL: str = os.getenv("APP_URL", "http://localhost:5173")
    API_URL: str = os.getenv("API_URL", "http://127.0.0.1:8001")

    DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{(BASE_DIR / 'notenest.db').as_posix()}")

    JWT_SECRET: str = os.getenv("JWT_SECRET", "notenest-dev-user-jwt-secret")
    ADMIN_JWT_SECRET: str = os.getenv("ADMIN_JWT_SECRET", "notenest-dev-admin-jwt-secret")
    DOWNLOAD_TOKEN_SECRET: str = os.getenv("DOWNLOAD_TOKEN_SECRET", "notenest-dev-download-secret")
    JWT_EXPIRE_HOURS: int = int(os.getenv("JWT_EXPIRE_HOURS", "72"))
    ADMIN_JWT_EXPIRE_HOURS: int = int(os.getenv("ADMIN_JWT_EXPIRE_HOURS", "12"))
    DOWNLOAD_LINK_TTL_SECONDS: int = int(os.getenv("DOWNLOAD_LINK_TTL_SECONDS", "300"))

    CORS_ORIGINS: list[str] = [
        o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",") if o.strip()
    ]

    RAZORPAY_ME_URL: str = os.getenv("RAZORPAY_ME_URL", "https://razorpay.me/@niteshprajapati").strip()
    RAZORPAY_KEY_ID: str = os.getenv("RAZORPAY_KEY_ID", "").strip()
    RAZORPAY_KEY_SECRET: str = os.getenv("RAZORPAY_KEY_SECRET", "").strip()
    RAZORPAY_WEBHOOK_SECRET: str = os.getenv("RAZORPAY_WEBHOOK_SECRET", "notenest-dev-webhook-secret").strip()

    STORAGE_PROVIDER: str = os.getenv("STORAGE_PROVIDER", "local").lower()
    STORAGE_ROOT: Path = BASE_DIR / "storage"
    PUBLIC_STORAGE_DIR: Path = STORAGE_ROOT / "public"
    PRIVATE_STORAGE_DIR: Path = STORAGE_ROOT / "private"
    MAX_PDF_SIZE_BYTES: int = int(os.getenv("MAX_PDF_SIZE_MB", "50")) * 1024 * 1024
    MAX_IMAGE_SIZE_BYTES: int = int(os.getenv("MAX_IMAGE_SIZE_MB", "10")) * 1024 * 1024

    SUPABASE_URL: str = os.getenv("SUPABASE_URL", "").strip()
    SUPABASE_SERVICE_KEY: str = os.getenv("SUPABASE_SERVICE_KEY", "").strip()
    SUPABASE_PUBLIC_BUCKET: str = os.getenv("SUPABASE_PUBLIC_BUCKET", "notenest-public")
    SUPABASE_PRIVATE_BUCKET: str = os.getenv("SUPABASE_PRIVATE_BUCKET", "notenest-private")

    AWS_ACCESS_KEY_ID: str = os.getenv("AWS_ACCESS_KEY_ID", "").strip()
    AWS_SECRET_ACCESS_KEY: str = os.getenv("AWS_SECRET_ACCESS_KEY", "").strip()
    AWS_REGION: str = os.getenv("AWS_REGION", "ap-south-1")
    AWS_PUBLIC_BUCKET: str = os.getenv("AWS_PUBLIC_BUCKET", "")
    AWS_PRIVATE_BUCKET: str = os.getenv("AWS_PRIVATE_BUCKET", "")

    GOOGLE_CLIENT_ID: str = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    SEED_ADMIN_EMAIL: str = os.getenv("SEED_ADMIN_EMAIL", "rb601173@gmail.com").strip()
    SEED_ADMIN_PASSWORD: str = os.getenv("SEED_ADMIN_PASSWORD", "Nitesh273203@")

    @property
    def razorpay_live_configured(self) -> bool:
        return bool(self.RAZORPAY_KEY_ID and self.RAZORPAY_KEY_SECRET)


settings = Settings()

# Ensure storage directories exist
for sub in ("covers", "previews", "samples"):
    (settings.PUBLIC_STORAGE_DIR / sub).mkdir(parents=True, exist_ok=True)
(settings.PRIVATE_STORAGE_DIR / "pdfs").mkdir(parents=True, exist_ok=True)
