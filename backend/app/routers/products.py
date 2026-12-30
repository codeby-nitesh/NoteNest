from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import desc, func, or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Category, CopyrightReport, LibraryItem, Product, Review, User
from app.schemas import CopyrightReportRequest, ReviewCreateRequest
from app.security import get_current_user, get_optional_user, sanitize_text
from app.services.serializers import serialize_category, serialize_product, serialize_review

router = APIRouter(prefix="/api", tags=["Catalog"])


def _recalculate_product_rating(db: Session, product_id: int) -> None:
    avg_val, count_val = (
        db.query(func.avg(Review.rating), func.count(Review.id))
        .filter(Review.product_id == product_id, Review.is_approved == True)
        .first()
    )
    prod = db.query(Product).filter(Product.id == product_id).first()
    if prod:
        prod.rating_avg = round(float(avg_val or 0.0), 1)
        prod.rating_count = int(count_val or 0)
        db.commit()


@router.get("/categories")
def list_categories(db: Session = Depends(get_db)):
    cats = db.query(Category).order_by(Category.display_order.asc(), Category.name.asc()).all()
    counts = dict(
        db.query(Product.category_id, func.count(Product.id))
        .filter(Product.status == "published")
        .group_by(Product.category_id)
        .all()
    )
    return {"categories": [serialize_category(c, product_count=counts.get(c.id, 0)) for c in cats]}


@router.get("/home")
def get_homepage_data(db: Session = Depends(get_db)):
    base = db.query(Product).filter(Product.status == "published")

    featured = base.filter(Product.is_featured == True).order_by(desc(Product.sales_count)).limit(8).all()
    bestsellers = base.filter(Product.product_type == "ebook").order_by(desc(Product.sales_count)).limit(6).all()
    latest_notes = (
        base.filter(Product.product_type == "handwritten_notes").order_by(desc(Product.created_at)).limit(6).all()
    )
    trending = base.filter(Product.is_trending == True).order_by(desc(Product.sales_count)).limit(6).all()
    top_rated_ebooks = (
        base.filter(Product.product_type == "ebook").order_by(desc(Product.rating_avg), desc(Product.rating_count)).limit(6).all()
    )

    cats = db.query(Category).order_by(Category.display_order.asc()).all()
    counts = dict(
        db.query(Product.category_id, func.count(Product.id))
        .filter(Product.status == "published")
        .group_by(Product.category_id)
        .all()
    )

    testimonials = [
        {
            "id": 1,
            "name": "Ananya Sharma",
            "role": "B.Tech CSE, 6th Sem — AKTU",
            "rating": 5,
            "quote": "The Operating Systems and DBMS handwritten notes saved my entire semester! Crystal clear diagrams and exam-oriented derivations.",
        },
        {
            "id": 2,
            "name": "Rohan Verma",
            "role": "MCA Student — Pune University",
            "rating": 5,
            "quote": "Instant PDF delivery after UPI checkout and the sample preview helped me check handwriting clarity before buying.",
        },
        {
            "id": 3,
            "name": "Sneha Patel",
            "role": "GATE CS & AI Aspirant",
            "rating": 5,
            "quote": "NoteNest's AI & ML E-book bundle costs a fraction of printed textbooks and I can read it on my laptop and iPad anywhere.",
        },
        {
            "id": 4,
            "name": "Aditya Kulkarni",
            "role": "Class 12th CBSE Topper",
            "rating": 5,
            "quote": "The handwritten Physics & Chemistry formula sheets helped me revise the whole syllabus in 3 days before boards!",
        },
    ]

    stats = {
        "total_resources": base.count(),
        "total_ebooks": base.filter(Product.product_type == "ebook").count(),
        "total_notes": base.filter(Product.product_type == "handwritten_notes").count(),
        "total_students": db.query(User).filter(User.role != "admin").count() + 12400,
    }

    return {
        "categories": [serialize_category(c, product_count=counts.get(c.id, 0)) for c in cats],
        "featured": [serialize_product(p) for p in featured],
        "bestsellers": [serialize_product(p) for p in bestsellers],
        "latest_notes": [serialize_product(p) for p in latest_notes],
        "trending": [serialize_product(p) for p in trending],
        "top_rated_ebooks": [serialize_product(p) for p in top_rated_ebooks],
        "testimonials": testimonials,
        "stats": stats,
    }


@router.get("/products/suggest")
def search_suggestions(q: str = Query("", min_length=1), db: Session = Depends(get_db)):
    term = f"%{q.strip()}%"
    items = (
        db.query(Product)
        .filter(
            Product.status == "published",
            or_(
                Product.title.ilike(term),
                Product.author_name.ilike(term),
                Product.subject.ilike(term),
                Product.course.ilike(term),
                Product.tags_json.ilike(term),
            ),
        )
        .order_by(desc(Product.sales_count))
        .limit(7)
        .all()
    )
    return {
        "suggestions": [
            {
                "id": p.id,
                "title": p.title,
                "slug": p.slug,
                "author_name": p.author_name,
                "product_type": p.product_type,
                "discount_price": p.discount_price,
                "cover_image_url": p.cover_image_url,
            }
            for p in items
        ]
    }


@router.get("/products")
def list_products(
    product_type: Optional[str] = Query(None, pattern="^(ebook|handwritten_notes)$"),
    category: Optional[str] = None,
    search: Optional[str] = None,
    course: Optional[str] = None,
    branch: Optional[str] = None,
    subject: Optional[str] = None,
    semester: Optional[str] = None,
    language: Optional[str] = None,
    min_price: Optional[float] = None,
    max_price: Optional[float] = None,
    min_rating: Optional[float] = None,
    sort: str = Query("popular", pattern="^(popular|newest|price_asc|price_desc|rating)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=50),
    db: Session = Depends(get_db),
):
    q = db.query(Product).filter(Product.status == "published")

    if product_type:
        q = q.filter(Product.product_type == product_type)
    if category:
        cat = db.query(Category).filter(or_(Category.slug == category, Category.name.ilike(category))).first()
        if cat:
            q = q.filter(Product.category_id == cat.id)
        else:
            q = q.filter(Product.category_id == -1)
    if search:
        term = f"%{search.strip()}%"
        q = q.filter(
            or_(
                Product.title.ilike(term),
                Product.author_name.ilike(term),
                Product.subject.ilike(term),
                Product.course.ilike(term),
                Product.branch.ilike(term),
                Product.university_or_exam.ilike(term),
                Product.description.ilike(term),
                Product.tags_json.ilike(term),
            )
        )
    if course:
        c_term = f"%{course.strip()}%"
        q = q.filter(or_(Product.course.ilike(c_term), Product.branch.ilike(c_term), Product.tags_json.ilike(c_term)))
    if branch:
        b_term = f"%{branch.strip()}%"
        q = q.filter(or_(Product.branch.ilike(b_term), Product.subject.ilike(b_term), Product.tags_json.ilike(b_term)))
    if subject:
        s_term = f"%{subject.strip()}%"
        q = q.filter(
            or_(
                Product.subject.ilike(s_term),
                Product.title.ilike(s_term),
                Product.branch.ilike(s_term),
                Product.tags_json.ilike(s_term),
            )
        )
    if semester:
        q = q.filter(Product.semester.ilike(f"%{semester.strip()}%"))
    if language:
        q = q.filter(Product.language.ilike(f"%{language.strip()}%"))
    if min_price is not None:
        q = q.filter(Product.discount_price >= min_price)
    if max_price is not None:
        q = q.filter(Product.discount_price <= max_price)
    if min_rating is not None:
        q = q.filter(Product.rating_avg >= min_rating)

    if sort == "newest":
        q = q.order_by(desc(Product.created_at))
    elif sort == "price_asc":
        q = q.order_by(Product.discount_price.asc())
    elif sort == "price_desc":
        q = q.order_by(desc(Product.discount_price))
    elif sort == "rating":
        q = q.order_by(desc(Product.rating_avg), desc(Product.rating_count))
    else:
        q = q.order_by(desc(Product.sales_count), desc(Product.rating_avg))

    total = q.count()
    items = q.offset((page - 1) * page_size).limit(page_size).all()
    return {
        "products": [serialize_product(p) for p in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
    }


@router.get("/products/{slug_or_id}")
def get_product_detail(
    slug_or_id: str,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    if slug_or_id.isdigit():
        product = db.query(Product).filter(Product.id == int(slug_or_id)).first()
    else:
        product = db.query(Product).filter(Product.slug == slug_or_id).first()

    if not product or product.status != "published":
        raise HTTPException(status_code=404, detail="Product not found.")

    reviews = (
        db.query(Review)
        .filter(Review.product_id == product.id, Review.is_approved == True)
        .order_by(desc(Review.created_at))
        .all()
    )
    related = (
        db.query(Product)
        .filter(
            Product.status == "published",
            Product.id != product.id,
            or_(Product.category_id == product.category_id, Product.product_type == product.product_type),
        )
        .order_by(desc(Product.sales_count))
        .limit(4)
        .all()
    )

    owned = False
    if user:
        owned = (
            db.query(LibraryItem)
            .filter(LibraryItem.user_id == user.id, LibraryItem.product_id == product.id)
            .first()
            is not None
        )

    return {
        "product": serialize_product(product),
        "owned": owned,
        "reviews": [serialize_review(r) for r in reviews],
        "related": [serialize_product(r) for r in related],
    }


@router.post("/products/{product_id}/reviews", status_code=201)
def create_or_update_review(
    product_id: int,
    payload: ReviewCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == product_id, Product.status == "published").first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")

    is_verified = (
        db.query(LibraryItem)
        .filter(LibraryItem.user_id == user.id, LibraryItem.product_id == product_id)
        .first()
        is not None
    )

    existing = db.query(Review).filter(Review.user_id == user.id, Review.product_id == product_id).first()
    if existing:
        existing.rating = payload.rating
        existing.title = sanitize_text(payload.title)
        existing.comment = sanitize_text(payload.comment)
        existing.is_verified_purchase = is_verified
        db.commit()
        db.refresh(existing)
        review = existing
    else:
        review = Review(
            user_id=user.id,
            product_id=product_id,
            rating=payload.rating,
            title=sanitize_text(payload.title),
            comment=sanitize_text(payload.comment),
            is_verified_purchase=is_verified,
            is_approved=True,
        )
        db.add(review)
        db.commit()
        db.refresh(review)

    _recalculate_product_rating(db, product_id)
    return {"review": serialize_review(review), "message": "Review submitted successfully!"}


@router.get("/account/reviews")
def get_my_reviews(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    reviews = db.query(Review).filter(Review.user_id == user.id).order_by(desc(Review.created_at)).all()
    return {"reviews": [serialize_review(r) for r in reviews]}


@router.post("/copyright-reports", status_code=201)
def report_copyright(
    payload: CopyrightReportRequest,
    user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == payload.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")
    report = CopyrightReport(
        product_id=product.id,
        reporter_id=user.id if user else None,
        reporter_name=sanitize_text(payload.reporter_name),
        reporter_email=payload.reporter_email.strip().lower(),
        reason=sanitize_text(payload.reason),
        proof_url=payload.proof_url.strip()[:500] if payload.proof_url else None,
        status="open",
    )
    db.add(report)
    db.commit()
    return {"message": "Copyright / DMCA takedown report submitted. Our compliance team will review it promptly."}
