from typing import List, Optional
from pydantic import BaseModel, EmailStr, Field


# --- Auth ---
class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    phone: Optional[str] = Field(None, max_length=30)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class GoogleAuthRequest(BaseModel):
    email: EmailStr
    name: str = Field(..., min_length=2, max_length=120)
    google_sub: Optional[str] = None
    avatar_url: Optional[str] = None


class VerifyEmailRequest(BaseModel):
    token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(..., min_length=6, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=6, max_length=128)


class UpdateProfileRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    phone: Optional[str] = Field(None, max_length=30)
    bio: Optional[str] = Field(None, max_length=600)
    avatar_url: Optional[str] = Field(None, max_length=500)


# --- Products ---
class PreviewImageInput(BaseModel):
    image_url: str
    caption: Optional[str] = None
    sort_order: int = 0


class ProductCreateUpdate(BaseModel):
    title: str = Field(..., min_length=3, max_length=220)
    product_type: str = Field(..., pattern="^(ebook|handwritten_notes)$")
    author_name: str = Field(..., min_length=2, max_length=140)
    category_id: Optional[int] = None
    subject: Optional[str] = Field(None, max_length=120)
    course: Optional[str] = Field(None, max_length=120)
    branch: Optional[str] = Field(None, max_length=120)
    semester: Optional[str] = Field(None, max_length=40)
    university_or_exam: Optional[str] = Field(None, max_length=180)
    short_description: Optional[str] = Field(None, max_length=320)
    description: str = Field(..., min_length=10)
    original_price: float = Field(..., ge=0)
    discount_price: float = Field(..., ge=0)
    language: str = Field("English", max_length=60)
    num_pages: int = Field(1, ge=1)
    tags: List[str] = Field(default_factory=list)
    cover_image_url: Optional[str] = None
    pdf_storage_key: Optional[str] = None
    pdf_file_name: Optional[str] = None
    pdf_file_size: Optional[int] = 0
    sample_pdf_url: Optional[str] = None
    preview_images: List[PreviewImageInput] = Field(default_factory=list)
    status: str = Field("published", pattern="^(published|draft|pending_review|taken_down)$")
    ownership_declared: bool = True
    is_featured: bool = False
    is_trending: bool = False
    is_bestseller: bool = False


class ReviewCreateRequest(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    title: Optional[str] = Field(None, max_length=160)
    comment: str = Field(..., min_length=4, max_length=1500)


class CopyrightReportRequest(BaseModel):
    product_id: int
    reporter_name: str = Field(..., min_length=2, max_length=120)
    reporter_email: EmailStr
    reason: str = Field(..., min_length=10, max_length=2000)
    proof_url: Optional[str] = Field(None, max_length=500)


# --- Cart & Checkout ---
class CartAddRequest(BaseModel):
    product_id: int


class CouponValidateRequest(BaseModel):
    code: str


class CheckoutCreateOrderRequest(BaseModel):
    coupon_code: Optional[str] = None
    payment_method: str = Field("razorpay_me", pattern="^(razorpay_me|razorpay|upi|card|netbanking)$")
    product_ids: Optional[List[int]] = None  # optional for Buy Now single item


class PaymentVerifyRequest(BaseModel):
    order_id: int
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    method: Optional[str] = "razorpay"


class RazorpayMeReferenceRequest(BaseModel):
    order_id: int
    payment_reference: str = Field(..., min_length=5, max_length=120)
    payer_note: Optional[str] = Field(None, max_length=200)


class AdminOrderVerifyRequest(BaseModel):
    payment_reference: Optional[str] = Field(None, max_length=120)
    note: Optional[str] = Field(None, max_length=300)


# --- Seller ---
class SellerApplyRequest(BaseModel):
    store_name: str = Field(..., min_length=2, max_length=140)
    headline: Optional[str] = Field(None, max_length=220)
    bio: Optional[str] = Field(None, max_length=1000)
    university_or_org: Optional[str] = Field(None, max_length=180)
    upi_id: Optional[str] = Field(None, max_length=120)
    bank_account_info: Optional[str] = Field(None, max_length=255)


class WithdrawalRequestCreate(BaseModel):
    amount: float = Field(..., gt=0)
    payout_method: str = Field("UPI", max_length=40)
    payout_details: str = Field(..., min_length=3, max_length=255)


# --- Admin ---
class AdminSellerDecisionRequest(BaseModel):
    status: str = Field(..., pattern="^(approved|rejected|suspended|pending)$")
    admin_note: Optional[str] = None


class AdminWithdrawalDecisionRequest(BaseModel):
    status: str = Field(..., pattern="^(approved|paid|rejected)$")
    admin_note: Optional[str] = None


class AdminCopyrightDecisionRequest(BaseModel):
    status: str = Field(..., pattern="^(under_review|takedown_executed|dismissed)$")
    admin_note: Optional[str] = None


class AdminCouponCreateRequest(BaseModel):
    code: str = Field(..., min_length=3, max_length=40)
    description: Optional[str] = None
    discount_type: str = Field("percent", pattern="^(percent|flat)$")
    discount_value: float = Field(..., gt=0)
    min_order_amount: float = Field(0, ge=0)
    max_discount: Optional[float] = Field(None, ge=0)
    is_active: bool = True


# --- Public ---
class ContactRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    subject: str = Field(..., min_length=3, max_length=200)
    message: str = Field(..., min_length=10, max_length=3000)


class NewsletterRequest(BaseModel):
    email: EmailStr
