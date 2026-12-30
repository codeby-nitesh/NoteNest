import json
import re
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc, func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Order, OrderItem, Product, ProductPreviewImage, SellerProfile, User, WithdrawalRequest
from app.schemas import ProductCreateUpdate, SellerApplyRequest, WithdrawalRequestCreate
from app.security import get_current_user, sanitize_text
from app.services.serializers import serialize_product, serialize_seller_profile

router = APIRouter(prefix="/api/seller", tags=["Seller Dashboard"])


def _make_unique_slug(db: Session, title: str, exclude_id: int | None = None) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:80] or "resource"
    slug = base
    while True:
        q = db.query(Product).filter(Product.slug == slug)
        if exclude_id is not None:
            q = q.filter(Product.id != exclude_id)
        if not q.first():
            return slug
        slug = f"{base}-{uuid.uuid4().hex[:5]}"


def _require_approved_seller(user: User) -> SellerProfile:
    if not user.seller_profile:
        raise HTTPException(status_code=403, detail="You have not applied as a seller yet.")
    if user.seller_profile.status != "approved":
        raise HTTPException(
            status_code=403,
            detail=f"Seller account is currently '{user.seller_profile.status}'. Admin approval is required before publishing.",
        )
    return user.seller_profile


@router.post("/apply", status_code=201)
def apply_as_seller(
    payload: SellerApplyRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if user.role == "admin":
        raise HTTPException(status_code=400, detail="Admin accounts cannot apply as sellers.")

    existing = db.query(SellerProfile).filter(SellerProfile.user_id == user.id).first()
    if existing:
        existing.store_name = sanitize_text(payload.store_name)
        existing.headline = sanitize_text(payload.headline)
        existing.bio = sanitize_text(payload.bio)
        existing.university_or_org = sanitize_text(payload.university_or_org)
        existing.upi_id = sanitize_text(payload.upi_id)
        existing.bank_account_info = sanitize_text(payload.bank_account_info)
        if existing.status == "rejected":
            existing.status = "pending"
        db.commit()
        db.refresh(existing)
        return {
            "seller_profile": serialize_seller_profile(existing),
            "message": "Seller profile updated.",
        }

    sp = SellerProfile(
        user_id=user.id,
        store_name=sanitize_text(payload.store_name),
        headline=sanitize_text(payload.headline),
        bio=sanitize_text(payload.bio),
        university_or_org=sanitize_text(payload.university_or_org),
        upi_id=sanitize_text(payload.upi_id),
        bank_account_info=sanitize_text(payload.bank_account_info),
        status="pending",
    )
    user.role = "seller"
    db.add(sp)
    db.commit()
    db.refresh(sp)
    return {
        "seller_profile": serialize_seller_profile(sp),
        "message": "Seller application submitted! You can start publishing once an admin approves your seller account.",
    }


@router.get("/dashboard")
def get_seller_dashboard(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sp = user.seller_profile
    if not sp:
        return {"applied": False, "seller_profile": None}

    products = db.query(Product).filter(Product.uploader_id == user.id).order_by(desc(Product.created_at)).all()
    paid_items = (
        db.query(OrderItem, Order)
        .join(Order, OrderItem.order_id == Order.id)
        .filter(OrderItem.seller_user_id == user.id, Order.status == "paid")
        .order_by(desc(Order.paid_at))
        .all()
    )
    withdrawals = (
        db.query(WithdrawalRequest)
        .filter(WithdrawalRequest.seller_id == sp.id)
        .order_by(desc(WithdrawalRequest.created_at))
        .all()
    )

    total_sales_count = len(paid_items)
    total_gross = round(sum(oi.price_paid for oi, _ in paid_items), 2)

    return {
        "applied": True,
        "seller_profile": serialize_seller_profile(sp),
        "stats": {
            "total_products": len(products),
            "published_products": sum(1 for p in products if p.status == "published"),
            "total_sales_count": total_sales_count,
            "total_gross_sales": total_gross,
            "total_earnings": round(sp.total_earnings or 0.0, 2),
            "available_balance": round(sp.available_balance or 0.0, 2),
        },
        "products": [serialize_product(p, include_private_meta=True) for p in products],
        "recent_sales": [
            {
                "order_number": order.order_number,
                "buyer_name": order.user.name if order.user else "Student",
                "product_title": oi.title_snapshot,
                "product_type": oi.product_type_snapshot,
                "price_paid": round(oi.price_paid, 2),
                "seller_earning": round(oi.seller_earning, 2),
                "platform_fee": round(oi.platform_fee, 2),
                "paid_at": order.paid_at.isoformat() if order.paid_at else None,
            }
            for oi, order in paid_items[:30]
        ],
        "withdrawals": [
            {
                "id": w.id,
                "amount": round(w.amount, 2),
                "payout_method": w.payout_method,
                "payout_details": w.payout_details,
                "status": w.status,
                "admin_note": w.admin_note,
                "created_at": w.created_at.isoformat() if w.created_at else None,
                "processed_at": w.processed_at.isoformat() if w.processed_at else None,
            }
            for w in withdrawals
        ],
    }


@router.post("/products", status_code=201)
def create_seller_product(
    payload: ProductCreateUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_approved_seller(user)
    if not payload.ownership_declared:
        raise HTTPException(
            status_code=400,
            detail="You must confirm that you own or are authorized to distribute this material.",
        )

    slug = _make_unique_slug(db, payload.title)
    prod_status = "draft" if payload.status == "draft" else "published"

    product = Product(
        title=sanitize_text(payload.title),
        slug=slug,
        product_type=payload.product_type,
        author_name=sanitize_text(payload.author_name),
        uploader_id=user.id,
        category_id=payload.category_id,
        subject=sanitize_text(payload.subject),
        course=sanitize_text(payload.course),
        branch=sanitize_text(payload.branch),
        semester=sanitize_text(payload.semester),
        university_or_exam=sanitize_text(payload.university_or_exam),
        short_description=sanitize_text(payload.short_description) or sanitize_text(payload.description)[:180],
        description=sanitize_text(payload.description),
        original_price=payload.original_price,
        discount_price=min(payload.discount_price, payload.original_price) if payload.original_price > 0 else payload.discount_price,
        language=sanitize_text(payload.language) or "English",
        num_pages=payload.num_pages,
        tags_json=json.dumps([sanitize_text(t) for t in payload.tags if t.strip()]),
        cover_image_url=payload.cover_image_url,
        pdf_storage_key=payload.pdf_storage_key,
        pdf_file_name=payload.pdf_file_name,
        pdf_file_size=payload.pdf_file_size or 0,
        sample_pdf_url=payload.sample_pdf_url,
        status=prod_status,
        ownership_declared=True,
    )
    db.add(product)
    db.flush()

    for idx, img in enumerate(payload.preview_images):
        db.add(
            ProductPreviewImage(
                product_id=product.id,
                image_url=img.image_url,
                caption=sanitize_text(img.caption) or f"Preview Page {idx + 1}",
                sort_order=img.sort_order if img.sort_order is not None else idx,
            )
        )

    db.commit()
    db.refresh(product)
    return {"product": serialize_product(product, include_private_meta=True), "message": "Product uploaded successfully!"}


@router.put("/products/{product_id}")
def update_seller_product(
    product_id: int,
    payload: ProductCreateUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_approved_seller(user)
    product = db.query(Product).filter(Product.id == product_id, Product.uploader_id == user.id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found in your seller catalog.")
    if product.status == "taken_down":
        raise HTTPException(status_code=403, detail="Taken-down products cannot be republished without admin review.")

    product.title = sanitize_text(payload.title)
    product.product_type = payload.product_type
    product.author_name = sanitize_text(payload.author_name)
    product.category_id = payload.category_id
    product.subject = sanitize_text(payload.subject)
    product.course = sanitize_text(payload.course)
    product.branch = sanitize_text(payload.branch)
    product.semester = sanitize_text(payload.semester)
    product.university_or_exam = sanitize_text(payload.university_or_exam)
    product.short_description = sanitize_text(payload.short_description) or sanitize_text(payload.description)[:180]
    product.description = sanitize_text(payload.description)
    product.original_price = payload.original_price
    product.discount_price = min(payload.discount_price, payload.original_price) if payload.original_price > 0 else payload.discount_price
    product.language = sanitize_text(payload.language) or "English"
    product.num_pages = payload.num_pages
    product.tags_json = json.dumps([sanitize_text(t) for t in payload.tags if t.strip()])
    if payload.cover_image_url is not None:
        product.cover_image_url = payload.cover_image_url
    if payload.pdf_storage_key is not None:
        product.pdf_storage_key = payload.pdf_storage_key
        product.pdf_file_name = payload.pdf_file_name
        product.pdf_file_size = payload.pdf_file_size or 0
    if payload.sample_pdf_url is not None:
        product.sample_pdf_url = payload.sample_pdf_url
    product.status = "draft" if payload.status == "draft" else "published"

    if payload.preview_images:
        db.query(ProductPreviewImage).filter(ProductPreviewImage.product_id == product.id).delete()
        for idx, img in enumerate(payload.preview_images):
            db.add(
                ProductPreviewImage(
                    product_id=product.id,
                    image_url=img.image_url,
                    caption=sanitize_text(img.caption) or f"Preview Page {idx + 1}",
                    sort_order=idx,
                )
            )

    db.commit()
    db.refresh(product)
    return {"product": serialize_product(product, include_private_meta=True), "message": "Product updated."}


@router.delete("/products/{product_id}")
def delete_seller_product(
    product_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_approved_seller(user)
    product = db.query(Product).filter(Product.id == product_id, Product.uploader_id == user.id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")
    db.delete(product)
    db.commit()
    return {"message": "Product deleted."}


@router.post("/withdrawals", status_code=201)
def request_withdrawal(
    payload: WithdrawalRequestCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sp = _require_approved_seller(user)
    if payload.amount > (sp.available_balance or 0.0):
        raise HTTPException(
            status_code=400,
            detail=f"Requested amount exceeds your available balance of ₹{round(sp.available_balance or 0.0, 2)}.",
        )
    sp.available_balance = round((sp.available_balance or 0.0) - payload.amount, 2)
    req = WithdrawalRequest(
        seller_id=sp.id,
        amount=round(payload.amount, 2),
        payout_method=sanitize_text(payload.payout_method) or "UPI",
        payout_details=sanitize_text(payload.payout_details),
        status="pending",
    )
    db.add(req)
    db.commit()
    db.refresh(req)
    return {
        "withdrawal": {
            "id": req.id,
            "amount": req.amount,
            "payout_method": req.payout_method,
            "payout_details": req.payout_details,
            "status": req.status,
            "created_at": req.created_at.isoformat(),
        },
        "available_balance": sp.available_balance,
        "message": "Withdrawal request submitted for admin payout processing.",
    }
