from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.database import Base, SessionLocal, engine
from app.routers import admin, auth, cart, checkout, library, products, public, seller, submissions, uploads
from app.services.seed import seed_database


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="NoteNest API — E-Book & Handwritten Notes Marketplace",
    version="1.0.0",
    description="Full-stack digital marketplace API for E-Books, Handwritten Notes, Seller Portal, and Admin Panel.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# IMPORTANT: Mount ONLY public media (covers, preview images, limited sample PDFs).
# Private full PDFs live in `storage/private/pdfs/` and are NEVER mounted publicly!
app.mount("/media", StaticFiles(directory=str(settings.PUBLIC_STORAGE_DIR)), name="media")

app.include_router(auth.router)
app.include_router(products.router)
app.include_router(cart.router)
app.include_router(checkout.router)
app.include_router(library.router)
app.include_router(uploads.router)
app.include_router(submissions.router)
app.include_router(seller.router)
app.include_router(admin.router)
app.include_router(public.router)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "app": settings.APP_NAME,
        "storage_provider": settings.STORAGE_PROVIDER,
        "razorpay_mode": "live" if settings.razorpay_live_configured else "sandbox_verified",
    }
