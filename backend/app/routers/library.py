from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from fastapi.responses import Response
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import DownloadLog, LibraryItem, Product, User
from app.security import create_download_token, get_current_user, verify_download_token
from app.services.serializers import serialize_product
from app.services.storage import resolve_private_pdf_path

router = APIRouter(prefix="/api", tags=["Digital Library & View-Only Web Reader"])


@router.get("/library")
def get_my_library(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = (
        db.query(LibraryItem)
        .filter(LibraryItem.user_id == user.id)
        .order_by(desc(LibraryItem.granted_at))
        .all()
    )
    results = []
    for li in items:
        if not li.product:
            continue
        results.append(
            {
                "library_item_id": li.id,
                "order_id": li.order_id,
                "order_number": li.order.order_number if li.order else None,
                "granted_at": li.granted_at.isoformat() if li.granted_at else None,
                "last_viewed_at": li.last_downloaded_at.isoformat() if li.last_downloaded_at else None,
                "view_count": li.download_count or 0,
                "product": serialize_product(li.product),
            }
        )
    return {"items": results}


@router.post("/library/{product_id}/view-session")
def create_secure_view_session(
    product_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Issues a short-lived view-only token bound to the logged-in owner.
    Never exposes a public or directly downloadable PDF link.
    """
    li = (
        db.query(LibraryItem)
        .filter(LibraryItem.user_id == user.id, LibraryItem.product_id == product_id)
        .first()
    )
    if not li:
        raise HTTPException(
            status_code=403,
            detail="Access denied. Purchase this item to read it inside the NoteNest Web Reader.",
        )
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product or not product.pdf_storage_key:
        raise HTTPException(status_code=404, detail="Digital PDF is currently unavailable.")

    token, ttl = create_download_token(user_id=user.id, product_id=product.id, library_item_id=li.id)
    return {
        "view_token": token,
        "stream_url": f"/api/library/{product.id}/stream",
        "expires_in_seconds": ttl,
        "view_only": True,
        "watermark": f"VIEW ONLY • Licensed to {user.name} ({user.email}) • NoteNest",
        "product": serialize_product(product),
    }


@router.get("/library/{product_id}/stream")
def stream_protected_pdf_inline(
    product_id: int,
    request: Request,
    x_view_token: str = Header(default=""),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Streams the PDF strictly INLINE to the authenticated NoteNest Web Reader only.
    - Requires BOTH valid Bearer JWT AND valid short-lived X-View-Token header (cannot be opened publicly by URL).
    - Uses Content-Disposition: inline (never attachment) and strict no-store headers.
    """
    if not x_view_token:
        raise HTTPException(
            status_code=403,
            detail="Direct access blocked. Open this resource inside the NoteNest Web Reader.",
        )

    claims = verify_download_token(x_view_token)
    if int(claims["uid"]) != user.id or int(claims["pid"]) != product_id:
        raise HTTPException(status_code=403, detail="View token does not match current user or document.")

    li = (
        db.query(LibraryItem)
        .filter(
            LibraryItem.id == int(claims["lid"]),
            LibraryItem.user_id == user.id,
            LibraryItem.product_id == product_id,
        )
        .first()
    )
    if not li:
        raise HTTPException(status_code=403, detail="Unauthorized reading attempt.")

    product = db.query(Product).filter(Product.id == product_id).first()
    if not product or not product.pdf_storage_key:
        raise HTTPException(status_code=404, detail="PDF file not found.")

    pdf_path = resolve_private_pdf_path(product.pdf_storage_key)

    li.download_count = (li.download_count or 0) + 1
    li.last_downloaded_at = datetime.now(timezone.utc)
    db.add(
        DownloadLog(
            user_id=user.id,
            product_id=product_id,
            library_item_id=li.id,
            ip_address=request.client.host if request.client else None,
            user_agent=(request.headers.get("user-agent") or "")[:300],
        )
    )
    db.commit()

    return Response(
        content=pdf_path.read_bytes(),
        media_type="application/pdf",
        headers={
            "Content-Disposition": "inline",
            "Cache-Control": "no-store, no-cache, must-revalidate, private",
            "Pragma": "no-cache",
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "SAMEORIGIN",
            "Content-Security-Policy": "frame-ancestors 'self'",
        },
    )


@router.get("/library/reading-history")
@router.get("/downloads/history")
def get_reading_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    logs = (
        db.query(DownloadLog)
        .filter(DownloadLog.user_id == user.id)
        .order_by(desc(DownloadLog.downloaded_at))
        .limit(50)
        .all()
    )
    return {
        "history": [
            {
                "id": log.id,
                "product_id": log.product_id,
                "product_title": log.product.title if log.product else "Deleted Item",
                "product_slug": log.product.slug if log.product else None,
                "product_type": log.product.product_type if log.product else None,
                "cover_image_url": log.product.cover_image_url if log.product else None,
                "viewed_at": log.downloaded_at.isoformat() if log.downloaded_at else None,
                "downloaded_at": log.downloaded_at.isoformat() if log.downloaded_at else None,
            }
            for log in logs
        ]
    }
