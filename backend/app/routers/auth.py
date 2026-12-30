from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import PasswordResetToken, User
from app.schemas import (
    ChangePasswordRequest,
    ForgotPasswordRequest,
    GoogleAuthRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    UpdateProfileRequest,
    VerifyEmailRequest,
)
from app.security import (
    create_admin_token,
    create_user_token,
    generate_secure_token,
    get_current_user,
    hash_password,
    hash_token,
    require_admin,
    sanitize_text,
    verify_password,
)
from app.services.serializers import serialize_user

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", status_code=201)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="An account with this email already exists.")

    verify_token = generate_secure_token(24)
    user = User(
        name=sanitize_text(payload.name),
        email=email,
        password_hash=hash_password(payload.password),
        phone=sanitize_text(payload.phone),
        role="customer",
        email_verified=False,
        verification_token=verify_token,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_user_token(user)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": serialize_user(user),
        "verification_token_demo": verify_token,
        "message": "Account created! Please verify your email using the verification link.",
    }


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password.")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account has been suspended by admin.")
    if user.role == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator accounts must sign in through the dedicated Admin Portal (/admin/login).",
        )
    token = create_user_token(user)
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}


@router.post("/admin/login")
def admin_login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email, User.role == "admin").first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid administrator credentials.")
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Admin account is inactive.")
    token = create_admin_token(user)
    return {"access_token": token, "token_type": "bearer", "admin": serialize_user(user)}


@router.post("/google")
def google_login(payload: GoogleAuthRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if user:
        if user.role == "admin":
            raise HTTPException(status_code=403, detail="Admin accounts cannot use Google login.")
        if not user.is_active:
            raise HTTPException(status_code=403, detail="Account is disabled.")
        if not user.email_verified:
            user.email_verified = True
        if payload.avatar_url and not user.avatar_url:
            user.avatar_url = payload.avatar_url
        db.commit()
        db.refresh(user)
    else:
        user = User(
            name=sanitize_text(payload.name),
            email=email,
            password_hash=hash_password(generate_secure_token(24)),
            role="customer",
            email_verified=True,
            google_sub=payload.google_sub or f"google_{generate_secure_token(12)}",
            avatar_url=payload.avatar_url,
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    token = create_user_token(user)
    return {"access_token": token, "token_type": "bearer", "user": serialize_user(user)}


@router.post("/verify-email")
def verify_email(payload: VerifyEmailRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.verification_token == payload.token).first()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid or already used verification token.")
    user.email_verified = True
    user.verification_token = None
    db.commit()
    db.refresh(user)
    return {"message": "Email verified successfully!", "user": serialize_user(user)}


@router.post("/resend-verification")
def resend_verification(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.email_verified:
        return {"message": "Your email is already verified."}
    token = generate_secure_token(24)
    user.verification_token = token
    db.commit()
    return {"message": "Verification token regenerated.", "verification_token_demo": token}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user:
        return {"message": "If an account exists for that email, a password reset link has been issued."}

    raw_token = generate_secure_token(24)
    reset = PasswordResetToken(
        user_id=user.id,
        token_hash=hash_token(raw_token),
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
        used=False,
    )
    db.add(reset)
    db.commit()
    return {
        "message": "Password reset link created. Valid for 30 minutes.",
        "reset_token_demo": raw_token,
    }


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    hashed = hash_token(payload.token)
    record = db.query(PasswordResetToken).filter(PasswordResetToken.token_hash == hashed, PasswordResetToken.used == False).first()
    if not record:
        raise HTTPException(status_code=400, detail="Invalid or already used reset token.")
    exp = record.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Reset token has expired.")

    user = db.query(User).filter(User.id == record.user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    user.password_hash = hash_password(payload.new_password)
    record.used = True
    db.commit()
    return {"message": "Password updated successfully. You can now log in with your new password."}


@router.get("/me")
def get_me(user: User = Depends(get_current_user)):
    return {"user": serialize_user(user)}


@router.get("/admin/me")
def get_admin_me(admin: User = Depends(require_admin)):
    return {"admin": serialize_user(admin)}


@router.put("/profile")
def update_profile(payload: UpdateProfileRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.name is not None:
        user.name = sanitize_text(payload.name)
    if payload.phone is not None:
        user.phone = sanitize_text(payload.phone)
    if payload.bio is not None:
        user.bio = sanitize_text(payload.bio)
    if payload.avatar_url is not None:
        user.avatar_url = payload.avatar_url.strip()[:500]
    db.commit()
    db.refresh(user)
    return {"user": serialize_user(user), "message": "Profile updated successfully."}


@router.post("/change-password")
def change_password(payload: ChangePasswordRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password changed successfully."}


@router.post("/logout")
def logout():
    return {"message": "Logged out successfully."}
