from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ContactMessage, NewsletterSubscriber
from app.schemas import ContactRequest, NewsletterRequest
from app.security import sanitize_text

router = APIRouter(prefix="/api", tags=["Public"])


@router.post("/newsletter/subscribe", status_code=201)
def subscribe_newsletter(payload: NewsletterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    existing = db.query(NewsletterSubscriber).filter(NewsletterSubscriber.email == email).first()
    if existing:
        return {"message": "You are already subscribed to NoteNest study drops & exclusive student coupons!"}
    db.add(NewsletterSubscriber(email=email))
    db.commit()
    return {"message": "Subscribed! Watch your inbox for curated study notes and student discounts."}


@router.post("/contact", status_code=201)
def submit_contact(payload: ContactRequest, db: Session = Depends(get_db)):
    msg = ContactMessage(
        name=sanitize_text(payload.name),
        email=payload.email.strip().lower(),
        subject=sanitize_text(payload.subject),
        message=sanitize_text(payload.message),
    )
    db.add(msg)
    db.commit()
    return {"message": "Thank you for reaching out! Our NoteNest support team will reply within 24 hours."}


@router.get("/faqs")
def get_faqs():
    return {
        "faqs": [
            {
                "q": "How do I read E-books or Handwritten Notes after purchase?",
                "a": "Immediately after your payment is verified on our server, your purchased materials appear inside Dashboard → My Library where you can read them securely inside the NoteNest View-Only Web Reader.",
            },
            {
                "q": "Can I preview handwritten notes before buying?",
                "a": "Yes! Every E-book and Handwritten Notes listing includes sample preview pages and a limited PDF preview so you can inspect handwriting neatness, diagrams, and syllabus coverage before purchasing.",
            },
            {
                "q": "How can I post my own PDF or handwritten notes on NoteNest?",
                "a": "Simply log in to your NoteNest account and click 'Post Your PDF'. Upload your PDF (or combine photos of your handwritten pages into a PDF). Our Admin reviews every submission and once approved, adds it directly to the NoteNest store.",
            },
            {
                "q": "Are payments secure and do you support UPI?",
                "a": "Yes. All transactions use Razorpay with UPI, debit/credit cards, and net banking. Every payment is cryptographically verified on our backend via HMAC signatures and webhooks before unlocking digital access.",
            },
            {
                "q": "What if someone uploads copyrighted material without permission?",
                "a": "NoteNest strictly requires uploaders to declare ownership or distribution rights. Any product page includes a 'Report Copyright Issue' tool so our compliance team can execute swift DMCA takedowns.",
            },
        ]
    }
