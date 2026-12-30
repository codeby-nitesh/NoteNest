from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(180), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="customer")  # customer | seller | admin
    phone = Column(String(30), nullable=True)
    avatar_url = Column(String(500), nullable=True)
    bio = Column(Text, nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    email_verified = Column(Boolean, nullable=False, default=False)
    verification_token = Column(String(128), nullable=True, index=True)
    google_sub = Column(String(128), nullable=True, unique=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    seller_profile = relationship("SellerProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    products = relationship("Product", back_populates="uploader")
    cart_items = relationship("CartItem", back_populates="user", cascade="all, delete-orphan")
    wishlist_items = relationship("WishlistItem", back_populates="user", cascade="all, delete-orphan")
    orders = relationship("Order", back_populates="user")
    library_items = relationship("LibraryItem", back_populates="user", cascade="all, delete-orphan")
    reviews = relationship("Review", back_populates="user", cascade="all, delete-orphan")

    __table_args__ = (
        CheckConstraint("role IN ('customer', 'seller', 'admin')", name="ck_users_role"),
    )


class SellerProfile(Base):
    __tablename__ = "seller_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    store_name = Column(String(140), nullable=False)
    headline = Column(String(220), nullable=True)
    bio = Column(Text, nullable=True)
    university_or_org = Column(String(180), nullable=True)
    upi_id = Column(String(120), nullable=True)
    bank_account_info = Column(String(255), nullable=True)
    status = Column(String(20), nullable=False, default="pending")  # pending | approved | rejected | suspended
    commission_rate = Column(Float, nullable=False, default=0.15)  # 15% platform fee, 85% seller earning
    total_earnings = Column(Float, nullable=False, default=0.0)
    available_balance = Column(Float, nullable=False, default=0.0)
    admin_note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    approved_at = Column(DateTime(timezone=True), nullable=True)

    user = relationship("User", back_populates="seller_profile")
    withdrawals = relationship("WithdrawalRequest", back_populates="seller", cascade="all, delete-orphan")

    __table_args__ = (
        CheckConstraint("status IN ('pending', 'approved', 'rejected', 'suspended')", name="ck_seller_status"),
    )


class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), unique=True, nullable=False)
    slug = Column(String(140), unique=True, nullable=False, index=True)
    description = Column(String(300), nullable=True)
    icon = Column(String(60), nullable=True, default="BookOpen")
    accent_color = Column(String(40), nullable=True, default="purple")
    display_order = Column(Integer, nullable=False, default=0)

    products = relationship("Product", back_populates="category")


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(220), nullable=False, index=True)
    slug = Column(String(250), unique=True, nullable=False, index=True)
    product_type = Column(String(30), nullable=False, index=True)  # ebook | handwritten_notes
    author_name = Column(String(140), nullable=False, index=True)
    uploader_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    category_id = Column(Integer, ForeignKey("categories.id", ondelete="SET NULL"), nullable=True, index=True)

    subject = Column(String(120), nullable=True, index=True)
    course = Column(String(120), nullable=True, index=True)
    branch = Column(String(120), nullable=True, index=True)
    semester = Column(String(40), nullable=True, index=True)
    university_or_exam = Column(String(180), nullable=True)

    short_description = Column(String(320), nullable=True)
    description = Column(Text, nullable=False)

    original_price = Column(Float, nullable=False)
    discount_price = Column(Float, nullable=False)
    language = Column(String(60), nullable=False, default="English")
    num_pages = Column(Integer, nullable=False, default=1)
    tags_json = Column(Text, nullable=False, default="[]")

    cover_image_url = Column(String(500), nullable=True)
    pdf_storage_key = Column(String(500), nullable=True)
    pdf_file_name = Column(String(260), nullable=True)
    pdf_file_size = Column(Integer, nullable=True, default=0)
    sample_pdf_url = Column(String(500), nullable=True)

    status = Column(String(25), nullable=False, default="published", index=True)  # published | draft | pending_review | taken_down
    ownership_declared = Column(Boolean, nullable=False, default=True)

    is_featured = Column(Boolean, nullable=False, default=False)
    is_trending = Column(Boolean, nullable=False, default=False)
    is_bestseller = Column(Boolean, nullable=False, default=False)

    rating_avg = Column(Float, nullable=False, default=0.0)
    rating_count = Column(Integer, nullable=False, default=0)
    sales_count = Column(Integer, nullable=False, default=0)

    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    category = relationship("Category", back_populates="products")
    uploader = relationship("User", back_populates="products")
    preview_images = relationship(
        "ProductPreviewImage",
        back_populates="product",
        order_by="ProductPreviewImage.sort_order",
        cascade="all, delete-orphan",
    )
    reviews = relationship("Review", back_populates="product", cascade="all, delete-orphan")

    __table_args__ = (
        CheckConstraint("product_type IN ('ebook', 'handwritten_notes')", name="ck_product_type"),
        CheckConstraint("status IN ('published', 'draft', 'pending_review', 'taken_down')", name="ck_product_status"),
        CheckConstraint("original_price >= 0 AND discount_price >= 0", name="ck_product_prices"),
    )


class ProductPreviewImage(Base):
    __tablename__ = "product_preview_images"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    image_url = Column(String(500), nullable=False)
    caption = Column(String(200), nullable=True)
    sort_order = Column(Integer, nullable=False, default=0)

    product = relationship("Product", back_populates="preview_images")


class CartItem(Base):
    __tablename__ = "cart_items"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="cart_items")
    product = relationship("Product")

    __table_args__ = (UniqueConstraint("user_id", "product_id", name="uq_cart_user_product"),)


class WishlistItem(Base):
    __tablename__ = "wishlist_items"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="wishlist_items")
    product = relationship("Product")

    __table_args__ = (UniqueConstraint("user_id", "product_id", name="uq_wishlist_user_product"),)


class Coupon(Base):
    __tablename__ = "coupons"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(40), unique=True, nullable=False, index=True)
    description = Column(String(200), nullable=True)
    discount_type = Column(String(20), nullable=False, default="percent")  # percent | flat
    discount_value = Column(Float, nullable=False)
    min_order_amount = Column(Float, nullable=False, default=0.0)
    max_discount = Column(Float, nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)
    usage_count = Column(Integer, nullable=False, default=0)
    expires_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    order_number = Column(String(40), unique=True, nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    subtotal = Column(Float, nullable=False)
    discount_amount = Column(Float, nullable=False, default=0.0)
    total_amount = Column(Float, nullable=False)
    coupon_code = Column(String(40), nullable=True)

    status = Column(String(20), nullable=False, default="pending", index=True)  # pending | paid | failed | refunded
    payment_method = Column(String(30), nullable=False, default="razorpay")  # razorpay | upi | card | netbanking
    razorpay_order_id = Column(String(120), unique=True, nullable=True, index=True)
    razorpay_payment_id = Column(String(120), nullable=True, index=True)
    razorpay_signature = Column(String(255), nullable=True)
    gateway_verified = Column(Boolean, nullable=False, default=False)

    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    paid_at = Column(DateTime(timezone=True), nullable=True)

    user = relationship("User", back_populates="orders")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    payment_records = relationship("PaymentRecord", back_populates="order", cascade="all, delete-orphan")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="SET NULL"), nullable=True, index=True)
    seller_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    title_snapshot = Column(String(220), nullable=False)
    product_type_snapshot = Column(String(30), nullable=False)
    cover_snapshot = Column(String(500), nullable=True)
    price_paid = Column(Float, nullable=False)
    seller_earning = Column(Float, nullable=False, default=0.0)
    platform_fee = Column(Float, nullable=False, default=0.0)

    order = relationship("Order", back_populates="items")
    product = relationship("Product")


class PaymentRecord(Base):
    __tablename__ = "payment_records"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False, index=True)
    gateway = Column(String(40), nullable=False, default="razorpay")
    gateway_order_id = Column(String(120), nullable=True, index=True)
    gateway_payment_id = Column(String(120), nullable=True, index=True)
    amount = Column(Float, nullable=False)
    currency = Column(String(10), nullable=False, default="INR")
    method = Column(String(40), nullable=True)
    status = Column(String(30), nullable=False, default="created")  # created | verified | webhook_captured | failed | refunded
    webhook_verified = Column(Boolean, nullable=False, default=False)
    raw_payload_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    order = relationship("Order", back_populates="payment_records")


class LibraryItem(Base):
    __tablename__ = "library_items"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    order_id = Column(Integer, ForeignKey("orders.id", ondelete="SET NULL"), nullable=True)
    granted_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    last_downloaded_at = Column(DateTime(timezone=True), nullable=True)
    download_count = Column(Integer, nullable=False, default=0)

    user = relationship("User", back_populates="library_items")
    product = relationship("Product")
    order = relationship("Order")

    __table_args__ = (UniqueConstraint("user_id", "product_id", name="uq_library_user_product"),)


class DownloadLog(Base):
    __tablename__ = "download_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    library_item_id = Column(Integer, ForeignKey("library_items.id", ondelete="SET NULL"), nullable=True)
    ip_address = Column(String(64), nullable=True)
    user_agent = Column(String(300), nullable=True)
    downloaded_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    product = relationship("Product")


class Review(Base):
    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    rating = Column(Integer, nullable=False)
    title = Column(String(160), nullable=True)
    comment = Column(Text, nullable=False)
    is_verified_purchase = Column(Boolean, nullable=False, default=False)
    is_approved = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="reviews")
    product = relationship("Product", back_populates="reviews")

    __table_args__ = (
        CheckConstraint("rating >= 1 AND rating <= 5", name="ck_review_rating"),
        UniqueConstraint("user_id", "product_id", name="uq_review_user_product"),
    )


class WithdrawalRequest(Base):
    __tablename__ = "withdrawal_requests"

    id = Column(Integer, primary_key=True, index=True)
    seller_id = Column(Integer, ForeignKey("seller_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    amount = Column(Float, nullable=False)
    payout_method = Column(String(40), nullable=False, default="UPI")
    payout_details = Column(String(255), nullable=False)
    status = Column(String(20), nullable=False, default="pending")  # pending | approved | paid | rejected
    admin_note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    processed_at = Column(DateTime(timezone=True), nullable=True)

    seller = relationship("SellerProfile", back_populates="withdrawals")


class CopyrightReport(Base):
    __tablename__ = "copyright_reports"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="CASCADE"), nullable=False, index=True)
    reporter_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    reporter_name = Column(String(120), nullable=False)
    reporter_email = Column(String(180), nullable=False)
    reason = Column(Text, nullable=False)
    proof_url = Column(String(500), nullable=True)
    status = Column(String(30), nullable=False, default="open")  # open | under_review | takedown_executed | dismissed
    admin_note = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    product = relationship("Product")


class ContactMessage(Base):
    __tablename__ = "contact_messages"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(180), nullable=False)
    subject = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    status = Column(String(20), nullable=False, default="new")
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class NewsletterSubscriber(Base):
    __tablename__ = "newsletter_subscribers"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(180), unique=True, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash = Column(String(128), unique=True, nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    used = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)


Index("ix_products_catalog_filter", Product.product_type, Product.status, Product.category_id)
