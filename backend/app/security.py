from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import secrets
from typing import Optional
import bleach
import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import User

ph = PasswordHasher()
bearer_scheme = HTTPBearer(auto_error=False)


def sanitize_text(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = bleach.clean(value, tags=[], attributes={}, strip=True)
    return cleaned.strip()


def hash_password(password: str) -> str:
    return ph.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return ph.verify(password_hash, password)
    except VerifyMismatchError:
        return False
    except Exception:
        return False


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def generate_secure_token(nbytes: int = 32) -> str:
    return secrets.token_urlsafe(nbytes)


def create_user_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "email": user.email,
        "role": user.role,
        "aud": "notenest-user",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=settings.JWT_EXPIRE_HOURS)).timestamp()),
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm="HS256")


def create_admin_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "email": user.email,
        "role": "admin",
        "aud": "notenest-admin",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=settings.ADMIN_JWT_EXPIRE_HOURS)).timestamp()),
    }
    return jwt.encode(payload, settings.ADMIN_JWT_SECRET, algorithm="HS256")


def create_download_token(user_id: int, product_id: int, library_item_id: int) -> tuple[str, int]:
    now = datetime.now(timezone.utc)
    exp = int((now + timedelta(seconds=settings.DOWNLOAD_LINK_TTL_SECONDS)).timestamp())
    payload = {
        "uid": user_id,
        "pid": product_id,
        "lid": library_item_id,
        "aud": "notenest-download",
        "exp": exp,
    }
    token = jwt.encode(payload, settings.DOWNLOAD_TOKEN_SECRET, algorithm="HS256")
    return token, settings.DOWNLOAD_LINK_TTL_SECONDS


def verify_download_token(token: str) -> dict:
    try:
        return jwt.decode(
            token,
            settings.DOWNLOAD_TOKEN_SECRET,
            algorithms=["HS256"],
            audience="notenest-download",
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=403, detail="Download link has expired. Please request a fresh link from My Library.")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=403, detail="Invalid or tampered download link.")


def verify_hmac_signature(message: str, signature: str, secret: str) -> bool:
    expected = hmac.new(secret.encode("utf-8"), message.encode("utf-8"), hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature or "")


def compute_hmac_signature(message: str, secret: str) -> str:
    return hmac.new(secret.encode("utf-8"), message.encode("utf-8"), hashlib.sha256).hexdigest()


def _decode_user_from_credentials(
    credentials: Optional[HTTPAuthorizationCredentials],
    db: Session,
    required: bool = True,
) -> Optional[User]:
    if not credentials or not credentials.credentials:
        if required:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")
        return None
    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.JWT_SECRET,
            algorithms=["HS256"],
            audience="notenest-user",
        )
        user_id = int(payload["sub"])
    except Exception:
        if required:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session token.")
        return None

    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.is_active:
        if required:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account is disabled or not found.")
        return None
    return user


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    return _decode_user_from_credentials(credentials, db, required=True)


def get_optional_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:
    return _decode_user_from_credentials(credentials, db, required=False)


def require_admin(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Admin authentication required.")
    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.ADMIN_JWT_SECRET,
            algorithms=["HS256"],
            audience="notenest-admin",
        )
        user_id = int(payload["sub"])
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired admin session.")

    user = db.query(User).filter(User.id == user_id, User.role == "admin", User.is_active == True).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin privileges required.")
    return user


def require_approved_seller_or_admin(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Allows either an Admin JWT or an approved Seller User JWT."""
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authorization required.")
    token = credentials.credentials
    # Try admin token first
    try:
        payload = jwt.decode(token, settings.ADMIN_JWT_SECRET, algorithms=["HS256"], audience="notenest-admin")
        admin = db.query(User).filter(User.id == int(payload["sub"]), User.role == "admin", User.is_active == True).first()
        if admin:
            return admin
    except Exception:
        pass

    # Fallback to user token (must be approved seller)
    user = _decode_user_from_credentials(credentials, db, required=True)
    if user.role == "seller" and user.seller_profile and user.seller_profile.status == "approved":
        return user
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Only approved sellers or admins can upload products.",
    )


def require_authenticated_or_admin(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Allows either an Admin JWT or any active authenticated User JWT (for posting PDFs for admin review)."""
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")
    token = credentials.credentials
    try:
        payload = jwt.decode(token, settings.ADMIN_JWT_SECRET, algorithms=["HS256"], audience="notenest-admin")
        admin = db.query(User).filter(User.id == int(payload["sub"]), User.role == "admin", User.is_active == True).first()
        if admin:
            return admin
    except Exception:
        pass
    return _decode_user_from_credentials(credentials, db, required=True)
