from datetime import datetime, timezone
import json
import uuid
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import CartItem, LibraryItem, Order, OrderItem, PaymentRecord, Product, SellerProfile, User
from app.routers.cart import evaluate_coupon
from app.schemas import CheckoutCreateOrderRequest, PaymentVerifyRequest, RazorpayMeReferenceRequest
from app.security import get_current_user, sanitize_text
from app.services.payment import (
    create_gateway_order,
    fulfill_verified_order,
    generate_sandbox_payment_proof,
    verify_payment_signature,
    verify_razorpay_payment_via_api,
    verify_webhook_signature,
)
from app.services.serializers import serialize_order

router = APIRouter(prefix="/api", tags=["Checkout & Payments"])


@router.get("/payments/config")
def get_public_payment_config():
    return {
        "razorpay_me_url": settings.RAZORPAY_ME_URL,
        "razorpay_live_configured": settings.razorpay_live_configured,
    }


@router.post("/checkout/create-order")
def create_checkout_order(
    payload: CheckoutCreateOrderRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.product_ids:
        products = (
            db.query(Product)
            .filter(Product.id.in_(payload.product_ids), Product.status == "published")
            .all()
        )
    else:
        cart_rows = db.query(CartItem).filter(CartItem.user_id == user.id).all()
        products = [r.product for r in cart_rows if r.product and r.product.status == "published"]

    if not products:
        raise HTTPException(status_code=400, detail="Your cart is empty.")

    # Filter out items already owned by user
    owned_ids = {
        r.product_id
        for r in db.query(LibraryItem).filter(LibraryItem.user_id == user.id).all()
    }
    purchasable = [p for p in products if p.id not in owned_ids]
    if not purchasable:
        raise HTTPException(status_code=400, detail="You already own all selected items in My Library.")

    subtotal = round(sum(p.discount_price for p in purchasable), 2)
    coupon, discount_amount, coupon_error = evaluate_coupon(db, payload.coupon_code, subtotal)
    if payload.coupon_code and coupon_error:
        raise HTTPException(status_code=400, detail=coupon_error)

    total_amount = max(0.0, round(subtotal - discount_amount, 2))
    order_number = f"NN-{datetime.now(timezone.utc).strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"

    gateway_info = create_gateway_order(order_number=order_number, amount_inr=total_amount)

    order = Order(
        order_number=order_number,
        user_id=user.id,
        subtotal=subtotal,
        discount_amount=discount_amount,
        total_amount=total_amount,
        coupon_code=coupon.code if coupon else None,
        status="pending",
        payment_method=payload.payment_method,
        razorpay_order_id=gateway_info["razorpay_order_id"],
        gateway_verified=False,
    )
    db.add(order)
    db.flush()

    # Pro-rate coupon discount across items cleanly for seller payouts
    discount_ratio = (discount_amount / subtotal) if subtotal > 0 else 0.0
    for p in purchasable:
        net_price = round(p.discount_price * (1.0 - discount_ratio), 2)
        seller_earning = 0.0
        platform_fee = net_price
        seller_uid = None
        if p.uploader_id:
            sp = db.query(SellerProfile).filter(SellerProfile.user_id == p.uploader_id, SellerProfile.status == "approved").first()
            if sp:
                seller_uid = p.uploader_id
                platform_fee = round(net_price * (sp.commission_rate or 0.15), 2)
                seller_earning = round(net_price - platform_fee, 2)
        db.add(
            OrderItem(
                order_id=order.id,
                product_id=p.id,
                seller_user_id=seller_uid,
                title_snapshot=p.title,
                product_type_snapshot=p.product_type,
                cover_snapshot=p.cover_image_url,
                price_paid=net_price,
                seller_earning=seller_earning,
                platform_fee=platform_fee,
            )
        )

    if coupon:
        coupon.usage_count = (coupon.usage_count or 0) + 1

    db.add(
        PaymentRecord(
            order_id=order.id,
            gateway="razorpay",
            gateway_order_id=gateway_info["razorpay_order_id"],
            amount=total_amount,
            currency="INR",
            method=payload.payment_method,
            status="created",
            webhook_verified=False,
        )
    )
    db.commit()
    db.refresh(order)

    return {
        "order": serialize_order(order),
        "gateway": gateway_info,
    }


@router.post("/payments/razorpay/sandbox-authorize/{order_id}")
def sandbox_authorize_payment(
    order_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Development/sandbox helper ONLY active when live Razorpay keys are NOT configured.
    Simulates Razorpay gateway authorization returning a cryptographically signed proof
    that must still be submitted to `/api/payments/verify` for server-side HMAC validation.
    """
    if settings.razorpay_live_configured:
        raise HTTPException(status_code=403, detail="Sandbox helper is disabled in live Razorpay mode.")
    order = db.query(Order).filter(Order.id == order_id, Order.user_id == user.id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    if order.status == "paid":
        raise HTTPException(status_code=400, detail="Order is already paid.")
    return generate_sandbox_payment_proof(order.razorpay_order_id)


@router.post("/payments/verify")
def verify_payment(
    payload: PaymentVerifyRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = db.query(Order).filter(Order.id == payload.order_id, Order.user_id == user.id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    if order.razorpay_order_id != payload.razorpay_order_id:
        raise HTTPException(status_code=400, detail="Razorpay order ID mismatch.")

    if not verify_payment_signature(
        payload.razorpay_order_id,
        payload.razorpay_payment_id,
        payload.razorpay_signature,
    ):
        db.add(
            PaymentRecord(
                order_id=order.id,
                gateway="razorpay",
                gateway_order_id=payload.razorpay_order_id,
                gateway_payment_id=payload.razorpay_payment_id,
                amount=order.total_amount,
                status="failed",
                method=payload.method,
                raw_payload_json=json.dumps({"reason": "invalid_hmac_signature"}),
            )
        )
        order.status = "failed"
        db.commit()
        raise HTTPException(
            status_code=400,
            detail="Payment signature verification failed. Order cannot be marked as paid.",
        )

    fulfilled = fulfill_verified_order(
        db=db,
        order=order,
        razorpay_payment_id=payload.razorpay_payment_id,
        razorpay_signature=payload.razorpay_signature,
        method=payload.method or order.payment_method,
        via_webhook=False,
        raw_payload=payload.model_dump(),
    )
    return {
        "verified": True,
        "message": "Payment verified securely! Purchased items are now unlocked in My Library.",
        "order": serialize_order(fulfilled),
    }


@router.post("/payments/razorpay-me/submit-reference")
def submit_razorpay_me_reference(
    payload: RazorpayMeReferenceRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Handles payment references (Razorpay Payment ID `pay_...` or UPI UTR) submitted after paying via
    the personalised Razorpay.me link (`razorpay.me/@niteshprajapati`).
    SECURITY: Never blindly marks an order paid from user input alone.
    - If Razorpay API keys are configured and Razorpay confirms the payment is captured for >= order total,
      the order is verified and unlocked automatically.
    - Otherwise, the order is placed in `pending_verification` until confirmed by Razorpay Webhook or Admin.
    """
    order = db.query(Order).filter(Order.id == payload.order_id, Order.user_id == user.id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    if order.status == "paid":
        return {
            "verified": True,
            "status": "paid",
            "message": "Order is already verified and unlocked in My Library.",
            "order": serialize_order(order),
        }

    ref = sanitize_text(payload.payment_reference)
    note = sanitize_text(payload.payer_note)

    # Attempt live server-side verification with Razorpay Payments API if keys are configured
    api_verified, api_payload = verify_razorpay_payment_via_api(ref, order.total_amount)
    if api_verified:
        fulfilled = fulfill_verified_order(
            db=db,
            order=order,
            razorpay_payment_id=ref,
            method=api_payload.get("method", "razorpay_me"),
            via_webhook=False,
            raw_payload={"source": "razorpay_me_api_verified", "payment": api_payload},
        )
        return {
            "verified": True,
            "status": "paid",
            "message": "Payment verified with Razorpay API! Purchased PDFs are now unlocked in My Library.",
            "order": serialize_order(fulfilled),
        }

    # Otherwise record reference and wait for Razorpay webhook or Admin verification (never auto-unlock!)
    order.status = "pending_verification"
    order.payment_method = "razorpay_me"
    order.razorpay_payment_id = ref
    db.add(
        PaymentRecord(
            order_id=order.id,
            gateway="razorpay_me",
            gateway_order_id=order.razorpay_order_id,
            gateway_payment_id=ref,
            amount=order.total_amount,
            currency="INR",
            method="razorpay_me",
            status="awaiting_verification",
            webhook_verified=False,
            raw_payload_json=json.dumps({"payment_reference": ref, "payer_note": note, "link": settings.RAZORPAY_ME_URL}),
        )
    )
    db.commit()
    db.refresh(order)
    return {
        "verified": False,
        "status": "pending_verification",
        "message": "Payment reference received! Your order is awaiting backend/admin verification against razorpay.me/@niteshprajapati before unlocking PDF downloads.",
        "order": serialize_order(order),
    }


@router.post("/payments/razorpay/webhook")
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: str = Header(default=""),
    db: Session = Depends(get_db),
):
    """
    Razorpay Server-to-Server Webhook endpoint.
    Validates X-Razorpay-Signature using HMAC-SHA256 before fulfilling payment.captured / order.paid events.
    """
    raw_body = await request.body()
    if not verify_webhook_signature(raw_body, x_razorpay_signature):
        raise HTTPException(status_code=400, detail="Invalid Razorpay webhook signature.")

    try:
        event_data = json.loads(raw_body.decode("utf-8"))
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON payload.")

    event_name = event_data.get("event", "")
    payment_entity = event_data.get("payload", {}).get("payment", {}).get("entity", {})
    rp_order_id = payment_entity.get("order_id")
    rp_payment_id = payment_entity.get("id")
    method = payment_entity.get("method", "razorpay")

    if event_name in ("payment.captured", "order.paid") and rp_order_id and rp_payment_id:
        order = db.query(Order).filter(Order.razorpay_order_id == rp_order_id).first()
        if order:
            fulfill_verified_order(
                db=db,
                order=order,
                razorpay_payment_id=rp_payment_id,
                method=method,
                via_webhook=True,
                raw_payload=event_data,
            )
            return {"status": "ok", "fulfilled_order": order.order_number}

    return {"status": "ignored", "event": event_name}


@router.get("/orders")
def list_my_orders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    orders = db.query(Order).filter(Order.user_id == user.id).order_by(desc(Order.created_at)).all()
    return {"orders": [serialize_order(o) for o in orders]}


@router.get("/orders/{order_number}")
def get_order_detail(order_number: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.order_number == order_number, Order.user_id == user.id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    return {"order": serialize_order(order)}
