from datetime import datetime, timezone
import json
import re
import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy import desc, func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    Category,
    ContactMessage,
    CopyrightReport,
    Coupon,
    Order,
    OrderItem,
    PaymentRecord,
    Product,
    ProductPreviewImage,
    Review,
    SellerProfile,
    User,
    WithdrawalRequest,
)
from app.routers.products import _recalculate_product_rating
from app.schemas import (
    AdminCopyrightDecisionRequest,
    AdminCouponCreateRequest,
    AdminOrderVerifyRequest,
    AdminSellerDecisionRequest,
    AdminWithdrawalDecisionRequest,
    ProductCreateUpdate,
)
from app.security import require_admin, sanitize_text
from app.services.payment import fulfill_verified_order
from app.services.storage import resolve_private_pdf_path
from app.services.serializers import (
    serialize_order,
    serialize_product,
    serialize_review,
    serialize_seller_profile,
    serialize_user,
)

router = APIRouter(prefix="/api/admin", tags=["Admin Dashboard"])


def _unique_slug(db: Session, title: str, exclude_id: Optional[int] = None) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:80] or "product"
    slug = base
    while True:
        q = db.query(Product).filter(Product.slug == slug)
        if exclude_id is not None:
            q = q.filter(Product.id != exclude_id)
        if not q.first():
            return slug
        slug = f"{base}-{uuid.uuid4().hex[:5]}"


@router.get("/overview")
def admin_overview(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    total_products = db.query(func.count(Product.id)).scalar() or 0
    total_ebooks = db.query(func.count(Product.id)).filter(Product.product_type == "ebook").scalar() or 0
    total_notes = db.query(func.count(Product.id)).filter(Product.product_type == "handwritten_notes").scalar() or 0
    total_customers = db.query(func.count(User.id)).filter(User.role != "admin").scalar() or 0
    total_sellers = db.query(func.count(SellerProfile.id)).scalar() or 0
    pending_sellers = db.query(func.count(SellerProfile.id)).filter(SellerProfile.status == "pending").scalar() or 0
    pending_submissions = db.query(func.count(Product.id)).filter(Product.status == "pending_review").scalar() or 0
    total_orders = db.query(func.count(Order.id)).filter(Order.status == "paid").scalar() or 0
    total_revenue = round(float(db.query(func.coalesce(func.sum(Order.total_amount), 0.0)).filter(Order.status == "paid").scalar() or 0.0), 2)
    open_reports = db.query(func.count(CopyrightReport.id)).filter(CopyrightReport.status == "open").scalar() or 0
    pending_withdrawals = db.query(func.count(WithdrawalRequest.id)).filter(WithdrawalRequest.status == "pending").scalar() or 0

    # Category revenue breakdown
    cat_rev_rows = (
        db.query(Category.name, func.coalesce(func.sum(OrderItem.price_paid), 0.0), func.count(OrderItem.id))
        .join(Product, Product.category_id == Category.id)
        .join(OrderItem, OrderItem.product_id == Product.id)
        .join(Order, OrderItem.order_id == Order.id)
        .filter(Order.status == "paid")
        .group_by(Category.name)
        .all()
    )
    category_revenue = [
        {"category": name, "revenue": round(float(rev), 2), "sales": int(cnt)}
        for name, rev, cnt in cat_rev_rows
    ]

    # Product type revenue breakdown
    type_rev_rows = (
        db.query(OrderItem.product_type_snapshot, func.coalesce(func.sum(OrderItem.price_paid), 0.0), func.count(OrderItem.id))
        .join(Order, OrderItem.order_id == Order.id)
        .filter(Order.status == "paid")
        .group_by(OrderItem.product_type_snapshot)
        .all()
    )
    type_revenue = [
        {
            "type": "E-Books" if t == "ebook" else "Handwritten Notes",
            "revenue": round(float(rev), 2),
            "sales": int(cnt),
        }
        for t, rev, cnt in type_rev_rows
    ]

    # Daily revenue for recent paid orders
    paid_orders = db.query(Order).filter(Order.status == "paid").order_by(Order.created_at.asc()).all()
    daily_map: dict[str, float] = {}
    for o in paid_orders:
        day = (o.paid_at or o.created_at).strftime("%d %b")
        daily_map[day] = round(daily_map.get(day, 0.0) + o.total_amount, 2)
    revenue_trend = [{"date": k, "revenue": v} for k, v in list(daily_map.items())[-14:]]

    recent_orders = db.query(Order).order_by(desc(Order.created_at)).limit(8).all()
    top_products = db.query(Product).order_by(desc(Product.sales_count)).limit(6).all()

    return {
        "stats": {
            "total_products": total_products,
            "total_ebooks": total_ebooks,
            "total_handwritten_notes": total_notes,
            "total_customers": total_customers,
            "total_sellers": total_sellers,
            "pending_sellers": pending_sellers,
            "pending_submissions": pending_submissions,
            "total_orders": total_orders,
            "total_revenue": total_revenue,
            "open_copyright_reports": open_reports,
            "pending_withdrawals": pending_withdrawals,
        },
        "category_revenue": category_revenue,
        "type_revenue": type_revenue,
        "revenue_trend": revenue_trend,
        "recent_orders": [serialize_order(o) for o in recent_orders],
        "top_products": [serialize_product(p) for p in top_products],
    }


# --- Products CRUD ---
@router.get("/products")
def admin_list_products(
    product_type: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    q = db.query(Product)
    if product_type:
        q = q.filter(Product.product_type == product_type)
    if status:
        q = q.filter(Product.status == status)
    if search:
        term = f"%{search.strip()}%"
        q = q.filter((Product.title.ilike(term)) | (Product.author_name.ilike(term)) | (Product.subject.ilike(term)))
    items = q.order_by(desc(Product.created_at)).all()
    return {"products": [serialize_product(p, include_private_meta=True) for p in items]}


@router.post("/products", status_code=201)
def admin_create_product(
    payload: ProductCreateUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    slug = _unique_slug(db, payload.title)
    product = Product(
        title=sanitize_text(payload.title),
        slug=slug,
        product_type=payload.product_type,
        author_name=sanitize_text(payload.author_name),
        uploader_id=admin.id,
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
        status=payload.status,
        ownership_declared=payload.ownership_declared,
        is_featured=payload.is_featured,
        is_trending=payload.is_trending,
        is_bestseller=payload.is_bestseller,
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
    return {"product": serialize_product(product, include_private_meta=True), "message": "Product created successfully."}


@router.put("/products/{product_id}")
def admin_update_product(
    product_id: int,
    payload: ProductCreateUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")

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
    product.status = payload.status
    product.is_featured = payload.is_featured
    product.is_trending = payload.is_trending
    product.is_bestseller = payload.is_bestseller

    if payload.cover_image_url is not None:
        product.cover_image_url = payload.cover_image_url
    if payload.pdf_storage_key is not None:
        product.pdf_storage_key = payload.pdf_storage_key
        product.pdf_file_name = payload.pdf_file_name
        product.pdf_file_size = payload.pdf_file_size or 0
    if payload.sample_pdf_url is not None:
        product.sample_pdf_url = payload.sample_pdf_url

    if payload.preview_images is not None:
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
    return {"product": serialize_product(product, include_private_meta=True), "message": "Product updated successfully."}


@router.patch("/products/{product_id}/status")
def admin_toggle_product_status(
    product_id: int,
    status: str = Query(..., pattern="^(published|draft|pending_review|taken_down)$"),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")
    product.status = status
    db.commit()
    return {"product": serialize_product(product, include_private_meta=True), "message": f"Status updated to {status}."}


@router.delete("/products/{product_id}")
def admin_delete_product(product_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")
    db.delete(product)
    db.commit()
    return {"message": "Product permanently deleted."}


# --- User PDF Submissions Review Queue ---
@router.get("/submissions")
def admin_list_submissions(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    """
    Lists user-posted PDFs awaiting Admin review (status = 'pending_review')
    as well as recently approved/rejected community submissions.
    """
    rows = (
        db.query(Product)
        .join(User, Product.uploader_id == User.id)
        .filter(User.role != "admin")
        .order_by(desc(Product.status == "pending_review"), desc(Product.created_at))
        .all()
    )
    out = []
    for p in rows:
        d = serialize_product(p, include_private_meta=True)
        d["submitter_name"] = p.uploader.name if p.uploader else p.author_name
        d["submitter_email"] = p.uploader.email if p.uploader else None
        out.append(d)
    return {"submissions": out}


@router.get("/submissions/{product_id}/preview-pdf")
def admin_preview_submitted_pdf(
    product_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Allows Admin to inspect any user-submitted private PDF inline before approving."""
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product or not product.pdf_storage_key:
        raise HTTPException(status_code=404, detail="Submitted PDF file not found.")
    pdf_path = resolve_private_pdf_path(product.pdf_storage_key)
    return Response(
        content=pdf_path.read_bytes(),
        media_type="application/pdf",
        headers={"Content-Disposition": "inline", "Cache-Control": "no-store, private"},
    )


@router.post("/submissions/{product_id}/approve")
def admin_approve_submission(
    product_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Approves a user-submitted PDF and adds it straight to live Admin Products & Storefront."""
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Submission not found.")
    product.status = "published"
    db.commit()
    db.refresh(product)
    return {
        "product": serialize_product(product, include_private_meta=True),
        "message": f"Approved! '{product.title}' is now added to NoteNest Products and live in the store.",
    }


@router.post("/submissions/{product_id}/reject")
def admin_reject_submission(
    product_id: int,
    delete_submission: bool = Query(False),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Submission not found.")
    if delete_submission:
        db.delete(product)
        db.commit()
        return {"message": "Submission rejected and removed."}
    product.status = "draft"
    db.commit()
    return {"message": f"Submission '{product.title}' rejected (kept as hidden draft)."}


# --- Customers ---
@router.get("/customers")
def admin_list_customers(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    users = db.query(User).filter(User.role != "admin").order_by(desc(User.created_at)).all()
    results = []
    for u in users:
        order_cnt, total_spend = (
            db.query(func.count(Order.id), func.coalesce(func.sum(Order.total_amount), 0.0))
            .filter(Order.user_id == u.id, Order.status == "paid")
            .first()
        )
        data = serialize_user(u)
        data["order_count"] = int(order_cnt or 0)
        data["total_spend"] = round(float(total_spend or 0.0), 2)
        results.append(data)
    return {"customers": results}


@router.patch("/customers/{user_id}/toggle-active")
def admin_toggle_customer(user_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.id == user_id, User.role != "admin").first()
    if not user:
        raise HTTPException(status_code=404, detail="Customer not found.")
    user.is_active = not user.is_active
    db.commit()
    return {"user": serialize_user(user), "message": f"Account {'activated' if user.is_active else 'suspended'}."}


# --- Sellers & Withdrawals ---
@router.get("/sellers")
def admin_list_sellers(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    sellers = db.query(SellerProfile).order_by(desc(SellerProfile.created_at)).all()
    out = []
    for sp in sellers:
        d = serialize_seller_profile(sp)
        d["product_count"] = db.query(func.count(Product.id)).filter(Product.uploader_id == sp.user_id).scalar() or 0
        out.append(d)
    withdrawals = db.query(WithdrawalRequest).order_by(desc(WithdrawalRequest.created_at)).all()
    return {
        "sellers": out,
        "withdrawals": [
            {
                "id": w.id,
                "seller_id": w.seller_id,
                "store_name": w.seller.store_name if w.seller else None,
                "seller_email": w.seller.user.email if (w.seller and w.seller.user) else None,
                "amount": round(w.amount, 2),
                "payout_method": w.payout_method,
                "payout_details": w.payout_details,
                "status": w.status,
                "admin_note": w.admin_note,
                "created_at": w.created_at.isoformat() if w.created_at else None,
            }
            for w in withdrawals
        ],
    }


@router.patch("/sellers/{seller_id}/decision")
def admin_seller_decision(
    seller_id: int,
    payload: AdminSellerDecisionRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    sp = db.query(SellerProfile).filter(SellerProfile.id == seller_id).first()
    if not sp:
        raise HTTPException(status_code=404, detail="Seller not found.")
    sp.status = payload.status
    sp.admin_note = sanitize_text(payload.admin_note)
    if payload.status == "approved":
        sp.approved_at = datetime.now(timezone.utc)
        if sp.user:
            sp.user.role = "seller"
    db.commit()
    db.refresh(sp)
    return {"seller": serialize_seller_profile(sp), "message": f"Seller status updated to {payload.status}."}


@router.patch("/withdrawals/{withdrawal_id}/decision")
def admin_withdrawal_decision(
    withdrawal_id: int,
    payload: AdminWithdrawalDecisionRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    w = db.query(WithdrawalRequest).filter(WithdrawalRequest.id == withdrawal_id).first()
    if not w:
        raise HTTPException(status_code=404, detail="Withdrawal request not found.")
    prev = w.status
    w.status = payload.status
    w.admin_note = sanitize_text(payload.admin_note)
    w.processed_at = datetime.now(timezone.utc)
    if payload.status == "rejected" and prev != "rejected" and w.seller:
        w.seller.available_balance = round((w.seller.available_balance or 0.0) + w.amount, 2)
    db.commit()
    return {"message": f"Withdrawal marked as {payload.status}."}


# --- Orders & Payments ---
@router.get("/orders")
def admin_list_orders(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    orders = db.query(Order).order_by(desc(Order.created_at)).limit(100).all()
    payments = db.query(PaymentRecord).order_by(desc(PaymentRecord.created_at)).limit(100).all()
    return {
        "orders": [serialize_order(o) for o in orders],
        "payments": [
            {
                "id": p.id,
                "order_id": p.order_id,
                "order_number": p.order.order_number if p.order else None,
                "gateway": p.gateway,
                "gateway_order_id": p.gateway_order_id,
                "gateway_payment_id": p.gateway_payment_id,
                "amount": round(p.amount, 2),
                "currency": p.currency,
                "method": p.method,
                "status": p.status,
                "webhook_verified": p.webhook_verified,
                "created_at": p.created_at.isoformat() if p.created_at else None,
            }
            for p in payments
        ],
    }


@router.post("/orders/{order_id}/verify-payment")
def admin_verify_order_payment(
    order_id: int,
    payload: AdminOrderVerifyRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """
    Allows an Admin who has confirmed receipt of funds in Razorpay (`razorpay.me/@niteshprajapati`)
    to mark a pending/pending_verification order as PAID and unlock the customer's digital PDF Library.
    """
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    if order.status == "paid":
        return {"order": serialize_order(order), "message": "Order is already marked paid."}

    ref = sanitize_text(payload.payment_reference) or order.razorpay_payment_id or f"admin_verified_{order.order_number}"
    fulfilled = fulfill_verified_order(
        db=db,
        order=order,
        razorpay_payment_id=ref,
        method=order.payment_method or "razorpay_me",
        via_webhook=False,
        raw_payload={"verified_by_admin": admin.email, "note": sanitize_text(payload.note)},
    )
    return {
        "order": serialize_order(fulfilled),
        "message": f"Order {fulfilled.order_number} verified! Digital PDFs unlocked in customer's Library.",
    }


@router.post("/orders/{order_id}/reject-payment")
def admin_reject_order_payment(
    order_id: int,
    payload: AdminOrderVerifyRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    if order.status == "paid":
        raise HTTPException(status_code=400, detail="Paid orders cannot be rejected here.")
    order.status = "failed"
    db.add(
        PaymentRecord(
            order_id=order.id,
            gateway="razorpay_me",
            gateway_order_id=order.razorpay_order_id,
            gateway_payment_id=order.razorpay_payment_id,
            amount=order.total_amount,
            currency="INR",
            method=order.payment_method,
            status="failed",
            webhook_verified=False,
            raw_payload_json=json.dumps({"rejected_by_admin": admin.email, "note": sanitize_text(payload.note)}),
        )
    )
    db.commit()
    db.refresh(order)
    return {"order": serialize_order(order), "message": f"Order {order.order_number} marked as failed."}


# --- Reviews ---
@router.get("/reviews")
def admin_list_reviews(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    reviews = db.query(Review).order_by(desc(Review.created_at)).all()
    return {"reviews": [serialize_review(r) for r in reviews]}


@router.patch("/reviews/{review_id}/toggle")
def admin_toggle_review(review_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    r = db.query(Review).filter(Review.id == review_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Review not found.")
    r.is_approved = not r.is_approved
    db.commit()
    _recalculate_product_rating(db, r.product_id)
    return {"review": serialize_review(r)}


@router.delete("/reviews/{review_id}")
def admin_delete_review(review_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    r = db.query(Review).filter(Review.id == review_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Review not found.")
    pid = r.product_id
    db.delete(r)
    db.commit()
    _recalculate_product_rating(db, pid)
    return {"message": "Review deleted."}


# --- Copyright & DMCA Reports ---
@router.get("/copyright-reports")
def admin_list_copyright_reports(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    reports = db.query(CopyrightReport).order_by(desc(CopyrightReport.created_at)).all()
    return {
        "reports": [
            {
                "id": r.id,
                "product_id": r.product_id,
                "product_title": r.product.title if r.product else "Deleted",
                "product_status": r.product.status if r.product else None,
                "reporter_name": r.reporter_name,
                "reporter_email": r.reporter_email,
                "reason": r.reason,
                "proof_url": r.proof_url,
                "status": r.status,
                "admin_note": r.admin_note,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in reports
        ]
    }


@router.patch("/copyright-reports/{report_id}")
def admin_handle_copyright(
    report_id: int,
    payload: AdminCopyrightDecisionRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    report = db.query(CopyrightReport).filter(CopyrightReport.id == report_id).first()
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")
    report.status = payload.status
    report.admin_note = sanitize_text(payload.admin_note)
    if payload.status == "takedown_executed" and report.product:
        report.product.status = "taken_down"
    db.commit()
    return {"message": f"Copyright report updated to {payload.status}."}


# --- Coupons ---
@router.get("/coupons")
def admin_list_coupons(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    coupons = db.query(Coupon).order_by(desc(Coupon.created_at)).all()
    return {
        "coupons": [
            {
                "id": c.id,
                "code": c.code,
                "description": c.description,
                "discount_type": c.discount_type,
                "discount_value": c.discount_value,
                "min_order_amount": c.min_order_amount,
                "max_discount": c.max_discount,
                "is_active": c.is_active,
                "usage_count": c.usage_count,
            }
            for c in coupons
        ]
    }


@router.post("/coupons", status_code=201)
def admin_create_coupon(
    payload: AdminCouponCreateRequest,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    code = payload.code.strip().upper()
    if db.query(Coupon).filter(Coupon.code == code).first():
        raise HTTPException(status_code=400, detail="Coupon code already exists.")
    c = Coupon(
        code=code,
        description=sanitize_text(payload.description),
        discount_type=payload.discount_type,
        discount_value=payload.discount_value,
        min_order_amount=payload.min_order_amount,
        max_discount=payload.max_discount,
        is_active=payload.is_active,
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    return {"message": "Coupon created.", "id": c.id, "code": c.code}


@router.delete("/coupons/{coupon_id}")
def admin_delete_coupon(coupon_id: int, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    c = db.query(Coupon).filter(Coupon.id == coupon_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Coupon not found.")
    db.delete(c)
    db.commit()
    return {"message": "Coupon deleted."}


@router.get("/messages")
def admin_list_contact_messages(admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    msgs = db.query(ContactMessage).order_by(desc(ContactMessage.created_at)).limit(50).all()
    return {
        "messages": [
            {
                "id": m.id,
                "name": m.name,
                "email": m.email,
                "subject": m.subject,
                "message": m.message,
                "status": m.status,
                "created_at": m.created_at.isoformat() if m.created_at else None,
            }
            for m in msgs
        ]
    }
