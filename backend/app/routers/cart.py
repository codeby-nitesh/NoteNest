from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import CartItem, Coupon, LibraryItem, Product, User, WishlistItem
from app.schemas import CartAddRequest, CouponValidateRequest
from app.security import get_current_user
from app.services.serializers import serialize_product

router = APIRouter(prefix="/api", tags=["Cart & Wishlist"])


def evaluate_coupon(db: Session, code: Optional[str], subtotal: float) -> tuple[Optional[Coupon], float, Optional[str]]:
    if not code:
        return None, 0.0, None
    clean = code.strip().upper()
    coupon = db.query(Coupon).filter(Coupon.code == clean, Coupon.is_active == True).first()
    if not coupon:
        return None, 0.0, "Invalid or inactive coupon code."
    if coupon.expires_at:
        exp = coupon.expires_at if coupon.expires_at.tzinfo else coupon.expires_at.replace(tzinfo=timezone.utc)
        if exp < datetime.now(timezone.utc):
            return None, 0.0, "This coupon code has expired."
    if subtotal < (coupon.min_order_amount or 0):
        return None, 0.0, f"Minimum order amount of ₹{int(coupon.min_order_amount)} required for {clean}."

    if coupon.discount_type == "percent":
        discount = round(subtotal * (coupon.discount_value / 100.0), 2)
        if coupon.max_discount is not None:
            discount = min(discount, coupon.max_discount)
    else:
        discount = min(subtotal, coupon.discount_value)
    return coupon, round(discount, 2), None


@router.get("/cart")
def get_cart(coupon_code: Optional[str] = None, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(CartItem).filter(CartItem.user_id == user.id).all()
    items = []
    subtotal = 0.0
    original_total = 0.0
    for row in rows:
        p = row.product
        if not p or p.status != "published":
            continue
        subtotal += p.discount_price
        original_total += p.original_price
        items.append({"cart_item_id": row.id, "product": serialize_product(p)})

    coupon, discount, coupon_error = evaluate_coupon(db, coupon_code, subtotal)
    total = max(0.0, round(subtotal - discount, 2))
    return {
        "items": items,
        "count": len(items),
        "original_total": round(original_total, 2),
        "subtotal": round(subtotal, 2),
        "discount_amount": discount,
        "total_amount": total,
        "coupon_code": coupon.code if coupon else None,
        "coupon_error": coupon_error,
    }


@router.post("/cart/add", status_code=201)
def add_to_cart(payload: CartAddRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == payload.product_id, Product.status == "published").first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")

    already_owned = (
        db.query(LibraryItem)
        .filter(LibraryItem.user_id == user.id, LibraryItem.product_id == product.id)
        .first()
    )
    if already_owned:
        raise HTTPException(status_code=400, detail="You already own this digital item! Find it in My Library.")

    existing = db.query(CartItem).filter(CartItem.user_id == user.id, CartItem.product_id == product.id).first()
    if not existing:
        db.add(CartItem(user_id=user.id, product_id=product.id))
        db.commit()
    return {"message": "Added to cart.", "cart": get_cart(user=user, db=db)}


@router.delete("/cart/remove/{product_id}")
def remove_from_cart(product_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(CartItem).filter(CartItem.user_id == user.id, CartItem.product_id == product_id).delete()
    db.commit()
    return {"message": "Removed from cart.", "cart": get_cart(user=user, db=db)}


@router.delete("/cart/clear")
def clear_cart(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(CartItem).filter(CartItem.user_id == user.id).delete()
    db.commit()
    return {"message": "Cart cleared."}


@router.post("/cart/apply-coupon")
def apply_coupon(payload: CouponValidateRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cart = get_cart(coupon_code=payload.code, user=user, db=db)
    if cart["coupon_error"]:
        raise HTTPException(status_code=400, detail=cart["coupon_error"])
    return cart


@router.get("/coupons/active")
def list_active_coupons(db: Session = Depends(get_db)):
    coupons = db.query(Coupon).filter(Coupon.is_active == True).all()
    return {
        "coupons": [
            {
                "code": c.code,
                "description": c.description,
                "discount_type": c.discount_type,
                "discount_value": c.discount_value,
                "min_order_amount": c.min_order_amount,
                "max_discount": c.max_discount,
            }
            for c in coupons
        ]
    }


@router.get("/wishlist")
def get_wishlist(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(WishlistItem).filter(WishlistItem.user_id == user.id).all()
    return {"items": [serialize_product(r.product) for r in rows if r.product and r.product.status == "published"]}


@router.post("/wishlist/toggle/{product_id}")
def toggle_wishlist(product_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    product = db.query(Product).filter(Product.id == product_id, Product.status == "published").first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")
    existing = db.query(WishlistItem).filter(WishlistItem.user_id == user.id, WishlistItem.product_id == product_id).first()
    if existing:
        db.delete(existing)
        db.commit()
        return {"wishlisted": False, "message": "Removed from wishlist."}
    db.add(WishlistItem(user_id=user.id, product_id=product_id))
    db.commit()
    return {"wishlisted": True, "message": "Added to wishlist."}
