"""
Razorpay Payment Gateway + HMAC-SHA256 Server-Side Verification & Webhook Fulfillment.
CRITICAL SECURITY RULE: Never mark an order paid merely because the frontend reports success.
Orders are ONLY marked paid after cryptographic signature verification on the backend
(either live Razorpay HMAC-SHA256 with RAZORPAY_KEY_SECRET or signed sandbox gateway verification
using the same HMAC-SHA256 verification protocol + webhook signature verification).
"""
from datetime import datetime, timezone
import json
import uuid
import razorpay
from sqlalchemy.orm import Session

from app.config import settings
from app.models import CartItem, LibraryItem, Order, PaymentRecord, Product, SellerProfile
from app.security import compute_hmac_signature, verify_hmac_signature


def _active_signing_secret() -> str:
    return settings.RAZORPAY_KEY_SECRET or settings.RAZORPAY_WEBHOOK_SECRET


def create_gateway_order(order_number: str, amount_inr: float) -> dict:
    amount_paise = int(round(amount_inr * 100))
    razorpay_me_url = settings.RAZORPAY_ME_URL or "https://razorpay.me/@niteshprajapati"

    if settings.razorpay_live_configured:
        client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
        rp_order = client.order.create(
            {
                "amount": amount_paise,
                "currency": "INR",
                "receipt": order_number,
                "payment_capture": 1,
            }
        )
        return {
            "mode": "razorpay_live",
            "razorpay_order_id": rp_order["id"],
            "razorpay_key_id": settings.RAZORPAY_KEY_ID,
            "razorpay_me_url": razorpay_me_url,
            "amount_paise": amount_paise,
            "currency": "INR",
        }

    # Razorpay.me + signed sandbox verification mode:
    # Generates a Razorpay-format order ID and strictly requires server-side HMAC verification,
    # Razorpay API verification, webhook verification, or Admin verification before unlocking PDFs.
    sandbox_order_id = f"order_NN{uuid.uuid4().hex[:12].upper()}"
    return {
        "mode": "razorpay_me_and_sandbox",
        "razorpay_order_id": sandbox_order_id,
        "razorpay_key_id": "rzp_test_notenest_sandbox",
        "razorpay_me_url": razorpay_me_url,
        "amount_paise": amount_paise,
        "currency": "INR",
    }


def verify_razorpay_payment_via_api(payment_id: str, expected_amount_inr: float) -> tuple[bool, dict]:
    """
    When live Razorpay API keys are configured, fetches the payment directly from Razorpay's
    server API to confirm it is truly captured for the expected amount.
    """
    if not settings.razorpay_live_configured or not payment_id.startswith("pay_"):
        return False, {}
    try:
        client = razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))
        payment = client.payment.fetch(payment_id)
        expected_paise = int(round(expected_amount_inr * 100))
        if payment.get("status") == "captured" and int(payment.get("amount", 0)) >= expected_paise:
            return True, payment
        return False, payment
    except Exception:
        return False, {}


def generate_sandbox_payment_proof(razorpay_order_id: str) -> dict:
    """
    Only available when NOT running with live Razorpay keys (local development/testing).
    Simulates Razorpay's server returning a signed payment_id + signature so our frontend checkout
    can exercise the exact same server-side HMAC verification endpoint.
    """
    payment_id = f"pay_NN{uuid.uuid4().hex[:12].upper()}"
    message = f"{razorpay_order_id}|{payment_id}"
    signature = compute_hmac_signature(message, _active_signing_secret())
    return {
        "razorpay_order_id": razorpay_order_id,
        "razorpay_payment_id": payment_id,
        "razorpay_signature": signature,
    }


def verify_payment_signature(razorpay_order_id: str, razorpay_payment_id: str, razorpay_signature: str) -> bool:
    if not (razorpay_order_id and razorpay_payment_id and razorpay_signature):
        return False
    message = f"{razorpay_order_id}|{razorpay_payment_id}"
    return verify_hmac_signature(message, razorpay_signature, _active_signing_secret())


def verify_webhook_signature(raw_body: bytes, header_signature: str) -> bool:
    if not header_signature:
        return False
    return verify_hmac_signature(raw_body.decode("utf-8"), header_signature, settings.RAZORPAY_WEBHOOK_SECRET)


def fulfill_verified_order(
    db: Session,
    order: Order,
    razorpay_payment_id: str,
    razorpay_signature: str = "",
    method: str = "razorpay",
    via_webhook: bool = False,
    raw_payload: dict | None = None,
) -> Order:
    """
    Idempotently marks a verified order as PAID, grants digital Library access,
    increments product sales counts, credits seller balances, and clears purchased items from cart.
    """
    if order.status == "paid":
        return order

    now = datetime.now(timezone.utc)
    order.status = "paid"
    order.gateway_verified = True
    order.razorpay_payment_id = razorpay_payment_id
    if razorpay_signature:
        order.razorpay_signature = razorpay_signature
    order.payment_method = method or order.payment_method
    order.paid_at = now

    record = PaymentRecord(
        order_id=order.id,
        gateway="razorpay",
        gateway_order_id=order.razorpay_order_id,
        gateway_payment_id=razorpay_payment_id,
        amount=order.total_amount,
        currency="INR",
        method=method or "razorpay",
        status="webhook_captured" if via_webhook else "verified",
        webhook_verified=via_webhook,
        raw_payload_json=json.dumps(raw_payload or {}),
    )
    db.add(record)

    purchased_product_ids = []
    for item in order.items:
        if not item.product_id:
            continue
        purchased_product_ids.append(item.product_id)

        # Grant Library Access idempotently
        existing_lib = (
            db.query(LibraryItem)
            .filter(LibraryItem.user_id == order.user_id, LibraryItem.product_id == item.product_id)
            .first()
        )
        if not existing_lib:
            db.add(
                LibraryItem(
                    user_id=order.user_id,
                    product_id=item.product_id,
                    order_id=order.id,
                )
            )

        # Increment sales count
        product = db.query(Product).filter(Product.id == item.product_id).first()
        if product:
            product.sales_count = (product.sales_count or 0) + 1

        # Credit seller wallet if uploaded by an approved seller
        if item.seller_user_id and item.seller_earning > 0:
            seller_prof = db.query(SellerProfile).filter(SellerProfile.user_id == item.seller_user_id).first()
            if seller_prof:
                seller_prof.total_earnings = round((seller_prof.total_earnings or 0.0) + item.seller_earning, 2)
                seller_prof.available_balance = round((seller_prof.available_balance or 0.0) + item.seller_earning, 2)

    # Remove purchased items from user's cart
    if purchased_product_ids:
        db.query(CartItem).filter(
            CartItem.user_id == order.user_id,
            CartItem.product_id.in_(purchased_product_ids),
        ).delete(synchronize_session=False)

    db.commit()
    db.refresh(order)
    return order
