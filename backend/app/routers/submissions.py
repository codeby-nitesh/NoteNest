"""
User PDF Submission Router — allows any registered student/user to post their own PDF
(E-book or Handwritten Notes) for Admin review. No separate seller account is created.
All user-posted PDFs enter `status = 'pending_review'` and are ONLY added to live
Admin Products & Storefront after explicit Admin approval.
"""
import json
import re
import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Product, ProductPreviewImage, User
from app.schemas import ProductCreateUpdate
from app.security import get_current_user, sanitize_text
from app.services.serializers import serialize_product

router = APIRouter(prefix="/api/submissions", tags=["PDF Submissions"])


def _unique_slug(db: Session, title: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:80] or "pdf-submission"
    slug = base
    while db.query(Product).filter(Product.slug == slug).first():
        slug = f"{base}-{uuid.uuid4().hex[:5]}"
    return slug


@router.post("", status_code=201)
def submit_pdf_for_review(
    payload: ProductCreateUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not payload.ownership_declared:
        raise HTTPException(
            status_code=400,
            detail="You must confirm that you own or are authorized to share this PDF.",
        )
    if not payload.pdf_storage_key:
        raise HTTPException(
            status_code=400,
            detail="Please upload a PDF file (or combine handwritten page images into a PDF) before submitting.",
        )

    slug = _unique_slug(db, payload.title)
    orig = max(0.0, float(payload.original_price or 0))
    disc = max(0.0, float(payload.discount_price or orig))
    if orig > 0:
        disc = min(disc, orig)

    product = Product(
        title=sanitize_text(payload.title),
        slug=slug,
        product_type=payload.product_type,
        author_name=sanitize_text(payload.author_name) or user.name,
        uploader_id=user.id,
        category_id=payload.category_id,
        subject=sanitize_text(payload.subject),
        course=sanitize_text(payload.course),
        branch=sanitize_text(payload.branch),
        semester=sanitize_text(payload.semester),
        university_or_exam=sanitize_text(payload.university_or_exam),
        short_description=sanitize_text(payload.short_description) or sanitize_text(payload.description)[:180],
        description=sanitize_text(payload.description),
        original_price=orig,
        discount_price=disc,
        language=sanitize_text(payload.language) or "English",
        num_pages=payload.num_pages,
        tags_json=json.dumps([sanitize_text(t) for t in payload.tags if t.strip()]),
        cover_image_url=payload.cover_image_url,
        pdf_storage_key=payload.pdf_storage_key,
        pdf_file_name=payload.pdf_file_name,
        pdf_file_size=payload.pdf_file_size or 0,
        sample_pdf_url=payload.sample_pdf_url,
        # Strictly pending_review until Admin inspects & approves!
        status="pending_review",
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
    return {
        "submission": serialize_product(product, include_private_meta=True),
        "message": "Your PDF has been submitted for Admin review! Once approved, it will be added to NoteNest products.",
    }


@router.get("/mine")
def list_my_submissions(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = (
        db.query(Product)
        .filter(Product.uploader_id == user.id)
        .order_by(desc(Product.created_at))
        .all()
    )
    return {"submissions": [serialize_product(p, include_private_meta=True) for p in items]}


@router.delete("/{product_id}")
def withdraw_pending_submission(
    product_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = (
        db.query(Product)
        .filter(Product.id == product_id, Product.uploader_id == user.id, Product.status == "pending_review")
        .first()
    )
    if not product:
        raise HTTPException(
            status_code=404,
            detail="Pending submission not found (already approved items can only be modified by Admin).",
        )
    db.delete(product)
    db.commit()
    return {"message": "Submission withdrawn."}
