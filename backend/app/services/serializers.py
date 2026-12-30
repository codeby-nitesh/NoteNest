import json
from typing import Optional
from app.models import Category, Order, Product, Review, SellerProfile, User


def serialize_user(user: User) -> dict:
    sp = user.seller_profile
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "phone": user.phone,
        "avatar_url": user.avatar_url,
        "bio": user.bio,
        "is_active": user.is_active,
        "email_verified": user.email_verified,
        "created_at": user.created_at.isoformat() if user.created_at else None,
        "seller_profile": serialize_seller_profile(sp) if sp else None,
    }


def serialize_seller_profile(sp: SellerProfile) -> dict:
    return {
        "id": sp.id,
        "user_id": sp.user_id,
        "user_name": sp.user.name if sp.user else None,
        "user_email": sp.user.email if sp.user else None,
        "store_name": sp.store_name,
        "headline": sp.headline,
        "bio": sp.bio,
        "university_or_org": sp.university_or_org,
        "upi_id": sp.upi_id,
        "bank_account_info": sp.bank_account_info,
        "status": sp.status,
        "commission_rate": sp.commission_rate,
        "total_earnings": round(sp.total_earnings or 0.0, 2),
        "available_balance": round(sp.available_balance or 0.0, 2),
        "admin_note": sp.admin_note,
        "created_at": sp.created_at.isoformat() if sp.created_at else None,
        "approved_at": sp.approved_at.isoformat() if sp.approved_at else None,
    }


def serialize_category(cat: Category, product_count: Optional[int] = None) -> dict:
    data = {
        "id": cat.id,
        "name": cat.name,
        "slug": cat.slug,
        "description": cat.description,
        "icon": cat.icon,
        "accent_color": cat.accent_color,
        "display_order": cat.display_order,
    }
    if product_count is not None:
        data["product_count"] = product_count
    return data


def serialize_product(p: Product, include_private_meta: bool = False) -> dict:
    try:
        tags = json.loads(p.tags_json or "[]")
    except Exception:
        tags = []
    discount_pct = 0
    if p.original_price and p.original_price > 0 and p.discount_price < p.original_price:
        discount_pct = int(round(((p.original_price - p.discount_price) / p.original_price) * 100))

    data = {
        "id": p.id,
        "title": p.title,
        "slug": p.slug,
        "product_type": p.product_type,
        "author_name": p.author_name,
        "uploader_id": p.uploader_id,
        "category_id": p.category_id,
        "category_name": p.category.name if p.category else "General",
        "category_slug": p.category.slug if p.category else "general",
        "subject": p.subject,
        "course": p.course,
        "branch": p.branch,
        "semester": p.semester,
        "university_or_exam": p.university_or_exam,
        "short_description": p.short_description,
        "description": p.description,
        "original_price": round(p.original_price, 2),
        "discount_price": round(p.discount_price, 2),
        "discount_percent": discount_pct,
        "language": p.language,
        "num_pages": p.num_pages,
        "tags": tags,
        "cover_image_url": p.cover_image_url,
        "sample_pdf_url": p.sample_pdf_url,
        "has_pdf": bool(p.pdf_storage_key),
        "preview_images": [
            {"id": img.id, "image_url": img.image_url, "caption": img.caption, "sort_order": img.sort_order}
            for img in (p.preview_images or [])
        ],
        "status": p.status,
        "is_featured": p.is_featured,
        "is_trending": p.is_trending,
        "is_bestseller": p.is_bestseller,
        "rating_avg": round(p.rating_avg or 0.0, 1),
        "rating_count": p.rating_count or 0,
        "sales_count": p.sales_count or 0,
        "created_at": p.created_at.isoformat() if p.created_at else None,
        "updated_at": p.updated_at.isoformat() if p.updated_at else None,
    }
    if include_private_meta:
        data["pdf_storage_key"] = p.pdf_storage_key
        data["pdf_file_name"] = p.pdf_file_name
        data["pdf_file_size"] = p.pdf_file_size
    return data


def serialize_review(r: Review) -> dict:
    return {
        "id": r.id,
        "user_id": r.user_id,
        "user_name": r.user.name if r.user else "Student",
        "product_id": r.product_id,
        "product_title": r.product.title if r.product else None,
        "product_slug": r.product.slug if r.product else None,
        "rating": r.rating,
        "title": r.title,
        "comment": r.comment,
        "is_verified_purchase": r.is_verified_purchase,
        "is_approved": r.is_approved,
        "created_at": r.created_at.isoformat() if r.created_at else None,
    }


def serialize_order(o: Order) -> dict:
    return {
        "id": o.id,
        "order_number": o.order_number,
        "user_id": o.user_id,
        "customer_name": o.user.name if o.user else None,
        "customer_email": o.user.email if o.user else None,
        "subtotal": round(o.subtotal, 2),
        "discount_amount": round(o.discount_amount, 2),
        "total_amount": round(o.total_amount, 2),
        "coupon_code": o.coupon_code,
        "status": o.status,
        "payment_method": o.payment_method,
        "razorpay_order_id": o.razorpay_order_id,
        "razorpay_payment_id": o.razorpay_payment_id,
        "gateway_verified": o.gateway_verified,
        "created_at": o.created_at.isoformat() if o.created_at else None,
        "paid_at": o.paid_at.isoformat() if o.paid_at else None,
        "items": [
            {
                "id": it.id,
                "product_id": it.product_id,
                "title": it.title_snapshot,
                "product_type": it.product_type_snapshot,
                "cover_image_url": it.cover_snapshot,
                "price_paid": round(it.price_paid, 2),
                "seller_earning": round(it.seller_earning, 2),
                "platform_fee": round(it.platform_fee, 2),
            }
            for it in (o.items or [])
        ],
    }
