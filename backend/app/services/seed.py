"""
Seed script for NoteNest:
- Generates studio-grade cover artwork, preview page images, full private PDFs, and limited sample PDFs.
- Seeds 10 popular categories, 16 realistic products (8 E-books + 8 Handwritten Notes),
  Admin/Seller/Customer accounts, active coupons, sample paid orders, library items, and reviews.
"""
from datetime import datetime, timedelta, timezone
import json
import textwrap
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from sqlalchemy.orm import Session

from app.config import settings
from app.models import (
    Category,
    Coupon,
    DownloadLog,
    LibraryItem,
    Order,
    OrderItem,
    PaymentRecord,
    Product,
    ProductPreviewImage,
    Review,
    SellerProfile,
    User,
)
from app.security import hash_password
from app.services.storage import generate_branded_sample_pdf

PALETTES = [
    ((91, 33, 182), (56, 189, 248), (245, 243, 255)),   # Royal Purple -> Sky Blue
    ((79, 70, 229), (14, 165, 233), (239, 246, 255)),   # Indigo -> Light Blue
    ((109, 40, 217), (168, 85, 247), (250, 245, 255)),  # Violet -> Lavender
    ((30, 58, 138), (59, 130, 246), (239, 246, 255)),   # Deep Blue -> Bright Blue
    ((124, 58, 237), (6, 182, 212), (240, 253, 250)),   # Purple -> Cyan
    ((67, 56, 202), (99, 102, 241), (238, 242, 255)),   # Indigo Deep -> Soft Indigo
    ((88, 28, 135), (236, 72, 153), (253, 242, 248)),   # Plum -> Pink Accent
    ((15, 118, 110), (56, 189, 248), (240, 253, 250)),  # Teal -> Sky
]


def _load_font(size: int, bold: bool = False):
    candidates = [
        "C:/Windows/Fonts/segoeui.ttf" if not bold else "C:/Windows/Fonts/segoeuib.ttf",
        "C:/Windows/Fonts/arial.ttf" if not bold else "C:/Windows/Fonts/arialbd.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf" if not bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


def _create_cover_image(slug: str, title: str, subtitle: str, author: str, product_type: str, palette_idx: int) -> str:
    out_path = settings.PUBLIC_STORAGE_DIR / "covers" / f"{slug}.jpg"
    if out_path.exists():
        return f"/media/covers/{slug}.jpg"

    c1, c2, light = PALETTES[palette_idx % len(PALETTES)]
    w, h = 680, 900
    img = Image.new("RGB", (w, h), light)
    draw = ImageDraw.Draw(img)

    # Vertical gradient backdrop
    for y in range(h):
        t = y / float(h)
        r = int(c1[0] * (1 - t) + c2[0] * t)
        g = int(c1[1] * (1 - t) + c2[1] * t)
        b = int(c1[2] * (1 - t) + c2[2] * t)
        draw.line([(0, y), (w, y)], fill=(r, g, b))

    # Decorative geometric orbs
    draw.ellipse([w - 230, -80, w + 90, 240], fill=(255, 255, 255, 40), outline=(255, 255, 255), width=2)
    draw.ellipse([-90, h - 260, 210, h + 40], outline=(255, 255, 255), width=2)

    if product_type == "handwritten_notes":
        # Spiral notebook card aesthetic
        draw.rounded_rectangle([54, 64, w - 42, h - 56], radius=26, fill=(253, 252, 255), outline=(224, 231, 255), width=3)
        # Spiral rings along left edge
        for ry in range(110, h - 90, 46):
            draw.ellipse([34, ry, 72, ry + 20], fill=(203, 213, 225), outline=(71, 85, 105), width=2)
            draw.ellipse([58, ry + 3, 72, ry + 17], fill=c1)
        # Ruled notebook lines
        for ly in range(290, h - 180, 36):
            draw.line([(96, ly), (w - 72, ly)], fill=(226, 232, 240), width=1)
        # Red margin line
        draw.line([(122, 110), (122, h - 110)], fill=(252, 165, 165), width=2)

        # Top badge
        draw.rounded_rectangle([136, 98, 415, 142], radius=20, fill=c1)
        draw.text((156, 108), "HANDWRITTEN NOTES", fill=(255, 255, 255), font=_load_font(20, bold=True))

        # Title
        title_font = _load_font(40, bold=True)
        wrapped = textwrap.wrap(title, width=19)[:4]
        ty = 175
        for line in wrapped:
            draw.text((138, ty), line, fill=(15, 23, 42), font=title_font)
            ty += 50

        # Highlighted subtitle pill
        draw.rounded_rectangle([138, ty + 16, w - 82, ty + 78], radius=14, fill=(238, 242, 255))
        draw.text((156, ty + 33), subtitle[:36], fill=c1, font=_load_font(22, bold=True))

        # Decorative handwritten formula box
        draw.rounded_rectangle([138, h - 285, w - 82, h - 165], radius=16, fill=(248, 250, 252), outline=c2, width=2)
        draw.text((160, h - 266), "Key Exam Notes & Diagrams", fill=c1, font=_load_font(20, bold=True))
        draw.text((160, h - 230), "Neat Scanned Pages  |  Solved PYQs", fill=(71, 85, 105), font=_load_font(18))
        draw.text((160, h - 200), "Ready-to-Print High-Res PDF", fill=(71, 85, 105), font=_load_font(18))

        # Footer author
        draw.text((138, h - 130), f"By {author}", fill=(51, 65, 85), font=_load_font(22, bold=True))
        draw.text((w - 200, h - 128), "NoteNest", fill=c1, font=_load_font(22, bold=True))
    else:
        # Premium SaaS / O'Reilly-inspired Modern Digital E-Book Cover
        draw.rectangle([0, 0, 28, h], fill=(15, 23, 42))  # Book spine shadow
        # White top band
        draw.rounded_rectangle([64, 62, w - 52, 122], radius=24, fill=(255, 255, 255))
        draw.text((90, 78), "NOTENEST DIGITAL E-BOOK", fill=c1, font=_load_font(21, bold=True))

        # Main glass card
        draw.rounded_rectangle([64, 158, w - 52, h - 210], radius=28, fill=(255, 255, 255))
        # Accent bar
        draw.rounded_rectangle([96, 194, 210, 206], radius=6, fill=c2)

        title_font = _load_font(42, bold=True)
        wrapped = textwrap.wrap(title, width=18)[:4]
        ty = 232
        for line in wrapped:
            draw.text((96, ty), line, fill=(15, 23, 42), font=title_font)
            ty += 54

        draw.text((96, ty + 18), subtitle[:38], fill=c1, font=_load_font(23, bold=True))

        # Modern mini vector diagram decoration
        box_y = h - 385
        draw.rounded_rectangle([96, box_y, w - 84, box_y + 130], radius=18, fill=(245, 243, 255), outline=(221, 214, 254), width=2)
        for bx, bh in [(135, 64), (190, 92), (245, 50), (300, 102), (355, 78)]:
            draw.rounded_rectangle([bx, box_y + 114 - bh, bx + 32, box_y + 114], radius=6, fill=c1 if bx % 2 else c2)
        draw.text((415, box_y + 34), "PDF Edition", fill=c1, font=_load_font(20, bold=True))
        draw.text((415, box_y + 66), "Instant Access", fill=(71, 85, 105), font=_load_font(17))

        # Bottom author strip
        draw.text((68, h - 154), "AUTHOR", fill=(224, 231, 255), font=_load_font(16, bold=True))
        draw.text((68, h - 126), author[:32], fill=(255, 255, 255), font=_load_font(28, bold=True))
        draw.rounded_rectangle([w - 205, h - 134, w - 52, h - 84], radius=16, fill=(15, 23, 42))
        draw.text((w - 180, h - 120), "NoteNest", fill=(255, 255, 255), font=_load_font(22, bold=True))

    img.save(out_path, format="JPEG", quality=88, optimize=True)
    return f"/media/covers/{slug}.jpg"


def _create_preview_pages(slug: str, title: str, subject: str, product_type: str, palette_idx: int) -> list[dict]:
    c1, c2, _ = PALETTES[palette_idx % len(PALETTES)]
    previews = []
    topics = [
        ("Page 1 — Concept Map & Syllabus Overview", ["Core Theory & Architecture", "High-Weightage Exam Topics", "Quick Definitions & Key Terms"]),
        ("Page 2 — Diagrams & Worked Examples", ["Step-by-Step Numerical Solution", "Flowchart & Complexity Comparison", "Common Pitfalls to Avoid in Exams"]),
    ]
    for idx, (heading, bullets) in enumerate(topics):
        fname = f"{slug}-preview-{idx + 1}.jpg"
        out_path = settings.PUBLIC_STORAGE_DIR / "previews" / fname
        if not out_path.exists():
            w, h = 760, 980
            img = Image.new("RGB", (w, h), (255, 255, 255))
            draw = ImageDraw.Draw(img)

            # Header
            draw.rectangle([0, 0, w, 100], fill=c1)
            draw.text((38, 22), f"NoteNest Preview — {title[:38]}", fill=(255, 255, 255), font=_load_font(22, bold=True))
            draw.text((38, 56), f"{subject}  |  Sample Page {idx + 1}", fill=(224, 231, 255), font=_load_font(16))

            if product_type == "handwritten_notes":
                for ly in range(150, h - 90, 38):
                    draw.line([(40, ly), (w - 40, ly)], fill=(224, 234, 252), width=2)
                draw.line([(92, 100), (92, h - 80)], fill=(252, 165, 165), width=2)
                draw.text((112, 128), heading, fill=c1, font=_load_font(24, bold=True))
                y = 196
                for b_i, b in enumerate(bullets):
                    draw.text((112, y), f"({b_i + 1}) {b}", fill=(30, 41, 100), font=_load_font(21, bold=True))
                    draw.text((130, y + 36), "-> Detailed derivation, neat labels & university marking tips.", fill=(51, 65, 85), font=_load_font(18))
                    y += 116
                # Diagram sketch box
                draw.rounded_rectangle([112, 570, w - 64, 820], radius=16, fill=(245, 243, 255), outline=c2, width=3)
                draw.text((140, 595), "Annotated Diagram / Block Schematic", fill=c1, font=_load_font(20, bold=True))
                draw.rounded_rectangle([150, 655, 310, 745], radius=12, fill=(255, 255, 255), outline=c1, width=2)
                draw.text((178, 688), "Input Layer", fill=c1, font=_load_font(18, bold=True))
                draw.line([(310, 700), (410, 700)], fill=c1, width=3)
                draw.rounded_rectangle([410, 655, 620, 745], radius=12, fill=(255, 255, 255), outline=c2, width=2)
                draw.text((435, 688), "Core Engine / Proof", fill=c2, font=_load_font(18, bold=True))
            else:
                draw.text((48, 136), heading, fill=(15, 23, 42), font=_load_font(26, bold=True))
                draw.line([(48, 178), (w - 48, 178)], fill=c2, width=3)
                y = 212
                for b_i, b in enumerate(bullets):
                    draw.rounded_rectangle([48, y, w - 48, y + 120], radius=14, fill=(248, 250, 252), outline=(226, 232, 240), width=2)
                    draw.text((70, y + 20), f"Section {idx + 1}.{b_i + 1}: {b}", fill=c1, font=_load_font(20, bold=True))
                    draw.text((70, y + 58), "Structured academic explanation, visual examples, and interview-ready", fill=(71, 85, 105), font=_load_font(17))
                    draw.text((70, y + 84), "problem walkthroughs included inside the full downloadable PDF.", fill=(71, 85, 105), font=_load_font(17))
                    y += 146
                draw.rounded_rectangle([48, 675, w - 48, 835], radius=16, fill=(238, 242, 255), outline=c1, width=2)
                draw.text((74, 700), "Key Formula & Summary Callout", fill=c1, font=_load_font(20, bold=True))
                draw.text((74, 742), "Includes 80+ practice exercises, cheat sheets & revision tables.", fill=(30, 41, 59), font=_load_font(18))

            # Watermark bar
            draw.rectangle([0, h - 68, w, h], fill=(241, 245, 249))
            draw.text((135, h - 46), "SAMPLE PREVIEW ONLY  •  PURCHASE FULL PDF ON NOTENEST", fill=c1, font=_load_font(17, bold=True))
            img.save(out_path, format="JPEG", quality=85, optimize=True)

        previews.append(
            {
                "image_url": f"/media/previews/{fname}",
                "caption": f"Sample Page {idx + 1}",
                "sort_order": idx,
            }
        )
    return previews


def _ensure_product_pdfs(slug: str, title: str, author: str, subject: str, product_type: str, num_pages: int) -> tuple[str, int, str]:
    full_path = settings.PRIVATE_STORAGE_DIR / "pdfs" / f"{slug}.pdf"
    if not full_path.exists():
        pdf_bytes = generate_branded_sample_pdf(
            title=title,
            author=author,
            subject=subject,
            product_type=product_type,
            total_pages=num_pages,
            sample_pages=min(6, num_pages),
        )
        full_path.write_bytes(pdf_bytes)

    sample_path = settings.PUBLIC_STORAGE_DIR / "samples" / f"{slug}-sample.pdf"
    if not sample_path.exists():
        sample_bytes = generate_branded_sample_pdf(
            title=title,
            author=author,
            subject=subject,
            product_type=product_type,
            total_pages=num_pages,
            sample_pages=2,
        )
        sample_path.write_bytes(sample_bytes)

    return f"pdfs/{slug}.pdf", full_path.stat().st_size, f"/media/samples/{slug}-sample.pdf"


def sync_admin_account(db: Session) -> None:
    """Ensures the single Admin account matches SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD from backend/.env."""
    target_email = settings.SEED_ADMIN_EMAIL.strip().lower()
    target_hash = hash_password(settings.SEED_ADMIN_PASSWORD)
    admin = db.query(User).filter(User.role == "admin").first()
    if admin:
        admin.email = target_email
        admin.password_hash = target_hash
        admin.is_active = True
        admin.email_verified = True
        db.commit()
    else:
        db.add(
            User(
                name="NoteNest Admin",
                email=target_email,
                password_hash=target_hash,
                role="admin",
                email_verified=True,
                bio="Chief Administrator at NoteNest.",
            )
        )
        db.commit()


def seed_database(db: Session) -> None:
    if db.query(Category).count() > 0:
        sync_admin_account(db)
        return

    # 1. Seed Users (Admin, Approved Seller, Pending Seller, Demo Student)
    admin_user = User(
        name="NoteNest Admin",
        email=settings.SEED_ADMIN_EMAIL.lower(),
        password_hash=hash_password(settings.SEED_ADMIN_PASSWORD),
        role="admin",
        email_verified=True,
        bio="Chief Administrator & Compliance Officer at NoteNest.",
    )
    seller_user = User(
        name="Priya Nair",
        email="priya.seller@notenest.in",
        password_hash=hash_password("Seller@123"),
        role="seller",
        phone="+91 98765 43210",
        email_verified=True,
        bio="M.Tech CSE Gold Medalist & Top Handwritten Notes Creator on NoteNest.",
    )
    pending_seller = User(
        name="Rohan Deshmukh",
        email="rohan.seller@notenest.in",
        password_hash=hash_password("Seller@123"),
        role="seller",
        phone="+91 98111 22334",
        email_verified=True,
        bio="B.Tech AIML Topper sharing GATE & semester study guides.",
    )
    student_user = User(
        name="Aarav Mehta",
        email="aarav@student.in",
        password_hash=hash_password("Student@123"),
        role="customer",
        phone="+91 98200 11223",
        email_verified=True,
        bio="B.Tech Computer Science student preparing for university exams & placements.",
    )
    db.add_all([admin_user, seller_user, pending_seller, student_user])
    db.flush()

    priya_profile = SellerProfile(
        user_id=seller_user.id,
        store_name="Priya's Topper Notes Hub",
        headline="Clean, color-coded B.Tech CSE & AIML Handwritten Notes",
        bio="University gold medalist sharing complete semester notes, solved PYQs, and quick revision sheets.",
        university_or_org="NIT Surathkal / GATE AIR 412",
        upi_id="priyanair@okicici",
        status="approved",
        commission_rate=0.15,
        total_earnings=2480.0,
        available_balance=1480.0,
        approved_at=datetime.now(timezone.utc) - timedelta(days=20),
    )
    rohan_profile = SellerProfile(
        user_id=pending_seller.id,
        store_name="Rohan AI & Math Notes",
        headline="Engineering Mathematics & Deep Learning visual notes",
        bio="Helping B.Tech & BCA students ace tough numerical subjects.",
        university_or_org="DTU Delhi",
        upi_id="rohandeshmukh@ybl",
        status="pending",
    )
    db.add_all([priya_profile, rohan_profile])
    db.flush()

    # 2. Seed 10 Popular Categories
    categories_spec = [
        ("Engineering", "engineering", "Core B.Tech & Diploma engineering textbooks and notes", "Cpu", "purple"),
        ("Computer Science", "computer-science", "OS, DBMS, Networks, Compiler Design & System Architecture", "Terminal", "indigo"),
        ("Artificial Intelligence & Machine Learning", "ai-ml", "Neural networks, Deep Learning, LLMs & Applied ML", "Brain", "violet"),
        ("Data Science", "data-science", "Statistics, Python analytics, SQL, Visualization & Big Data", "BarChart3", "sky"),
        ("BCA & MCA", "bca-mca", "Complete BCA & MCA semester notes, practicals & projects", "GraduationCap", "blue"),
        ("Class 10th", "class-10th", "CBSE & ICSE Class 10 board revision notes & sample papers", "BookOpen", "purple"),
        ("Class 12th", "class-12th", "Class 12 Physics, Chemistry, Maths & CS board toppers notes", "Award", "indigo"),
        ("Competitive Exams", "competitive-exams", "GATE, JEE, NEET, UPSC & Placement aptitude prep", "Target", "sky"),
        ("Programming", "programming", "DSA, Python, Java, C++, Full-Stack Web Dev guides", "Code2", "violet"),
        ("Business & Management", "business-management", "MBA, BBA, Finance, Marketing & Startup playbooks", "Briefcase", "blue"),
    ]
    cat_map: dict[str, Category] = {}
    for idx, (name, slug, desc, icon, color) in enumerate(categories_spec):
        c = Category(name=name, slug=slug, description=desc, icon=icon, accent_color=color, display_order=idx + 1)
        db.add(c)
        cat_map[slug] = c
    db.flush()

    # 3. Seed 16 Realistic Products (8 E-Books + 8 Handwritten Notes)
    products_spec = [
        # --- 8 E-BOOKS ---
        {
            "title": "Mastering Data Structures & Algorithms in Python",
            "slug": "mastering-dsa-python-ebook",
            "product_type": "ebook",
            "author_name": "Dr. Vikramaditya Rao",
            "uploader_id": admin_user.id,
            "category": "programming",
            "subject": "Data Structures",
            "course": "B.Tech / BCA / MCA",
            "branch": "Computer Science",
            "semester": "3rd Sem",
            "university_or_exam": "Placements & GATE CS",
            "short_description": "Visual DSA guide with 250+ LeetCode patterns, Big-O proofs, and clean Python implementations.",
            "description": "A comprehensive modern e-book crafted for engineering students and coding interview candidates. Covers Arrays, Linked Lists, Trees, Graphs, Dynamic Programming, Tries, and Greedy Algorithms with visual recursion trees and complexity cheat-sheets.",
            "original_price": 499,
            "discount_price": 249,
            "language": "English",
            "num_pages": 342,
            "tags": ["DSA", "Python", "Data Structures", "Placements", "Computer Science"],
            "is_featured": True,
            "is_trending": True,
            "is_bestseller": True,
            "sales_count": 412,
        },
        {
            "title": "Hands-On Artificial Intelligence & Machine Learning",
            "slug": "hands-on-ai-ml-ebook",
            "product_type": "ebook",
            "author_name": "Prof. Meera Krishnan",
            "uploader_id": admin_user.id,
            "category": "ai-ml",
            "subject": "AI and Machine Learning",
            "course": "B.Tech / MCA",
            "branch": "AIML",
            "semester": "6th Sem",
            "university_or_exam": "All Indian Universities",
            "short_description": "From Linear Regression to Transformers — intuitive math, Scikit-Learn & PyTorch projects.",
            "description": "Learn Machine Learning and Deep Learning from first principles. Includes mathematical intuitions for Gradient Descent, SVMs, Random Forests, CNNs, Attention Mechanisms, and end-to-end capstone code notebooks.",
            "original_price": 599,
            "discount_price": 299,
            "language": "English",
            "num_pages": 418,
            "tags": ["AI", "Machine Learning", "AIML", "Deep Learning", "Python"],
            "is_featured": True,
            "is_trending": True,
            "is_bestseller": True,
            "sales_count": 368,
        },
        {
            "title": "Complete Database Management Systems (DBMS) Handbook",
            "slug": "complete-dbms-handbook-ebook",
            "product_type": "ebook",
            "author_name": "Siddharth Chatterjee",
            "uploader_id": seller_user.id,
            "category": "computer-science",
            "subject": "DBMS",
            "course": "B.Tech / BCA / MCA",
            "branch": "Computer Science",
            "semester": "4th Sem",
            "university_or_exam": "GATE & University Exams",
            "short_description": "ER Diagrams, Normalization (1NF-BCNF), SQL queries, ACID transactions & B+ Trees simplified.",
            "description": "Everything you need to score 95%+ in DBMS university exams and ace SQL technical rounds. Packed with 180+ solved normalization numericals, concurrency control timelines, and indexing diagrams.",
            "original_price": 399,
            "discount_price": 179,
            "language": "English",
            "num_pages": 264,
            "tags": ["DBMS", "SQL", "Computer Science", "B.Tech", "BCA"],
            "is_featured": True,
            "is_trending": False,
            "is_bestseller": True,
            "sales_count": 295,
        },
        {
            "title": "Practical Data Science & Statistical Modeling",
            "slug": "practical-data-science-modeling-ebook",
            "product_type": "ebook",
            "author_name": "Neha Kapoor",
            "uploader_id": admin_user.id,
            "category": "data-science",
            "subject": "Data Science",
            "course": "B.Tech / BCA / MBA",
            "branch": "Data Science",
            "semester": "5th Sem",
            "university_or_exam": "Industry & University",
            "short_description": "Pandas, EDA, Probability, Hypothesis Testing, A/B Testing and real-world case studies.",
            "description": "Bridge the gap between classroom statistics and real-world analytics. Learn data wrangling, feature engineering, exploratory visualization, and predictive modeling with clean datasets.",
            "original_price": 549,
            "discount_price": 269,
            "language": "English",
            "num_pages": 310,
            "tags": ["Data Science", "Statistics", "Python", "Analytics"],
            "is_featured": True,
            "is_trending": True,
            "is_bestseller": False,
            "sales_count": 224,
        },
        {
            "title": "GATE CS & IT 15-Year Chapterwise Solved E-Book",
            "slug": "gate-cs-15-year-solved-ebook",
            "product_type": "ebook",
            "author_name": "Arjun Malhotra (AIR 38)",
            "uploader_id": admin_user.id,
            "category": "competitive-exams",
            "subject": "Computer Science",
            "course": "B.Tech",
            "branch": "Computer Science",
            "semester": "All Semesters",
            "university_or_exam": "GATE CS / IT",
            "short_description": "Topic-wise GATE questions with shortcut formulas, alternate methods & time-saving tricks.",
            "description": "Curated by top GATE rankers. Covers Operating Systems, Computer Networks, TOC, Algorithms, Compiler Design, Digital Logic, and Engineering Mathematics with detailed step-by-step solutions.",
            "original_price": 699,
            "discount_price": 349,
            "language": "English",
            "num_pages": 512,
            "tags": ["GATE", "Competitive Exams", "Computer Science", "PYQs"],
            "is_featured": False,
            "is_trending": True,
            "is_bestseller": True,
            "sales_count": 340,
        },
        {
            "title": "BCA & MCA Core Java & Web Engineering Complete Guide",
            "slug": "bca-mca-java-web-guide-ebook",
            "product_type": "ebook",
            "author_name": "Prof. Rajeshwari Iyer",
            "uploader_id": seller_user.id,
            "category": "bca-mca",
            "subject": "Programming",
            "course": "BCA / MCA",
            "branch": "Computer Applications",
            "semester": "4th Sem",
            "university_or_exam": "IGNOU / Pune / Delhi Univ",
            "short_description": "OOP in Java, Multithreading, JDBC, Servlets, REST APIs & practical viva questions.",
            "description": "Tailored strictly to Indian BCA and MCA syllabi. Includes full lab programs with outputs, UML diagrams, mini-project blueprints, and 100 viva-voce Q&As.",
            "original_price": 349,
            "discount_price": 159,
            "language": "English",
            "num_pages": 248,
            "tags": ["BCA", "MCA", "Java", "Programming", "Web Development"],
            "is_featured": False,
            "is_trending": False,
            "is_bestseller": True,
            "sales_count": 198,
        },
        {
            "title": "Class 10th Science & Maths Board Booster E-Book",
            "slug": "class-10-science-maths-booster-ebook",
            "product_type": "ebook",
            "author_name": "Kavita Deshpande",
            "uploader_id": admin_user.id,
            "category": "class-10th",
            "subject": "Mathematics & Science",
            "course": "Class 10th",
            "branch": "CBSE / ICSE",
            "semester": "Board Exam",
            "university_or_exam": "CBSE Class 10 Board",
            "short_description": "NCERT chapter summaries, competency-based MCQs, case studies & 10 solved sample papers.",
            "description": "Designed to help Class 10 students score 95+ in Boards. Includes formula mind-maps, balanced chemical equations sheet, ray-diagram cheat sheet, and marking-scheme answers.",
            "original_price": 299,
            "discount_price": 129,
            "language": "English",
            "num_pages": 216,
            "tags": ["Class 10th", "CBSE", "Mathematics", "Science"],
            "is_featured": False,
            "is_trending": False,
            "is_bestseller": False,
            "sales_count": 265,
        },
        {
            "title": "Modern Business Strategy, Finance & Startup Playbook",
            "slug": "modern-business-strategy-finance-ebook",
            "product_type": "ebook",
            "author_name": "Karanvir Singh, MBA (IIM-B)",
            "uploader_id": admin_user.id,
            "category": "business-management",
            "subject": "Business & Management",
            "course": "MBA / BBA",
            "branch": "Management",
            "semester": "2nd Sem",
            "university_or_exam": "MBA / BBA / CAT Prep",
            "short_description": "Financial statements, Porter's 5 Forces, unit economics, marketing funnels & Indian case studies.",
            "description": "A crisp, modern business e-book covering corporate finance, brand positioning, competitive strategy, and startup valuation frameworks illustrated with Indian and global case studies.",
            "original_price": 449,
            "discount_price": 199,
            "language": "English",
            "num_pages": 278,
            "tags": ["Business", "Management", "MBA", "Finance", "Strategy"],
            "is_featured": False,
            "is_trending": True,
            "is_bestseller": False,
            "sales_count": 176,
        },
        # --- 8 HANDWRITTEN NOTES ---
        {
            "title": "Operating Systems (OS) Complete Color Handwritten Notes",
            "slug": "operating-systems-handwritten-notes",
            "product_type": "handwritten_notes",
            "author_name": "Priya Nair (NIT Topper)",
            "uploader_id": seller_user.id,
            "category": "computer-science",
            "subject": "Operating Systems",
            "course": "B.Tech",
            "branch": "Computer Science",
            "semester": "4th Sem",
            "university_or_exam": "AKTU / VTU / GATE CS",
            "short_description": "148 ultra-neat handwritten pages covering CPU Scheduling, Deadlocks, Paging, Semaphores & File Systems.",
            "description": "High-resolution scanned handwritten notebook pages with color-coded headings, Gantt charts, Banker's Algorithm tables, Virtual Memory page-replacement numericals, and 5-year solved university questions.",
            "original_price": 249,
            "discount_price": 119,
            "language": "English",
            "num_pages": 148,
            "tags": ["Operating Systems", "B.Tech", "Computer Science", "Handwritten Notes", "GATE"],
            "is_featured": True,
            "is_trending": True,
            "is_bestseller": True,
            "sales_count": 489,
        },
        {
            "title": "DBMS & SQL Exam-Ready Handwritten Notes (All 5 Units)",
            "slug": "dbms-sql-handwritten-notes",
            "product_type": "handwritten_notes",
            "author_name": "Priya Nair (NIT Topper)",
            "uploader_id": seller_user.id,
            "category": "computer-science",
            "subject": "DBMS",
            "course": "B.Tech / BCA / MCA",
            "branch": "Computer Science",
            "semester": "4th Sem",
            "university_or_exam": "AKTU / SPPU / RGPV",
            "short_description": "132 neat pages with ER-to-Relational conversion, BCNF proofs, Serializability & SQL cheatsheets.",
            "description": "Handwritten topper notes structured unit-by-unit for quick semester revision. Includes clean conflict-serializability graphs, 2PL protocols, B/B+ tree insertion walkthroughs, and SQL practice queries.",
            "original_price": 229,
            "discount_price": 99,
            "language": "English",
            "num_pages": 132,
            "tags": ["DBMS", "B.Tech", "BCA", "MCA", "Computer Science"],
            "is_featured": True,
            "is_trending": True,
            "is_bestseller": True,
            "sales_count": 438,
        },
        {
            "title": "Data Structures & Algorithms (DSA) Handwritten Notes",
            "slug": "data-structures-handwritten-notes",
            "product_type": "handwritten_notes",
            "author_name": "Priya Nair (NIT Topper)",
            "uploader_id": seller_user.id,
            "category": "programming",
            "subject": "Data Structures",
            "course": "B.Tech / BCA",
            "branch": "Computer Science",
            "semester": "3rd Sem",
            "university_or_exam": "All Engineering Universities",
            "short_description": "Dry-run diagrams for Linked Lists, AVL Trees, Dijkstra, Kruskal, Sorting & Recursion.",
            "description": "Every data structure drawn step-by-step by hand with dry-run pointer traces, C/Python pseudocode, time & space complexity tables, and university 10-mark exam answers.",
            "original_price": 249,
            "discount_price": 109,
            "language": "English",
            "num_pages": 164,
            "tags": ["Data Structures", "DSA", "B.Tech", "BCA", "Computer Science"],
            "is_featured": True,
            "is_trending": True,
            "is_bestseller": False,
            "sales_count": 374,
        },
        {
            "title": "AI & Machine Learning (AIML) Handwritten Semester Notes",
            "slug": "ai-machine-learning-handwritten-notes",
            "product_type": "handwritten_notes",
            "author_name": "Dr. Aniket Joshi & Toppers",
            "uploader_id": seller_user.id,
            "category": "ai-ml",
            "subject": "AI and Machine Learning",
            "course": "B.Tech / MCA",
            "branch": "AIML",
            "semester": "6th Sem",
            "university_or_exam": "B.Tech AIML / CSE",
            "short_description": "A* Search, Alpha-Beta Pruning, Backpropagation derivations, SVM, K-Means & Neural Nets.",
            "description": "Crystal-clear handwritten derivations for Machine Learning & Artificial Intelligence. Covers heuristic search, Bayesian networks, decision tree entropy calculations, gradient descent, and CNN architectures.",
            "original_price": 279,
            "discount_price": 129,
            "language": "English",
            "num_pages": 156,
            "tags": ["AIML", "AI and Machine Learning", "B.Tech", "MCA", "Machine Learning"],
            "is_featured": True,
            "is_trending": True,
            "is_bestseller": False,
            "sales_count": 318,
        },
        {
            "title": "Engineering Mathematics I & II Handwritten Formula & Solved Notes",
            "slug": "engineering-mathematics-handwritten-notes",
            "product_type": "handwritten_notes",
            "author_name": "Saurabh Tiwari (IIT-R)",
            "uploader_id": admin_user.id,
            "category": "engineering",
            "subject": "Mathematics",
            "course": "B.Tech",
            "branch": "Engineering",
            "semester": "1st & 2nd Sem",
            "university_or_exam": "B.Tech Common / GATE",
            "short_description": "Matrices, Eigenvalues, Laplace Transforms, Fourier Series, Multivariable Calculus & Differential Equations.",
            "description": "Say goodbye to backlogs in Engineering Maths. 184 neat handwritten pages packed with solved university numericals, integration shortcuts, and a 12-page last-night formula sheet.",
            "original_price": 249,
            "discount_price": 115,
            "language": "English / Hinglish",
            "num_pages": 184,
            "tags": ["Mathematics", "B.Tech", "Engineering", "Calculus", "Laplace"],
            "is_featured": False,
            "is_trending": False,
            "is_bestseller": True,
            "sales_count": 290,
        },
        {
            "title": "Class 12th Physics Handwritten Toppers Notes (Electrostatics to Optics)",
            "slug": "class-12-physics-handwritten-notes",
            "product_type": "handwritten_notes",
            "author_name": "Ishita Sen (99% CBSE)",
            "uploader_id": admin_user.id,
            "category": "class-12th",
            "subject": "Physics",
            "course": "Class 12th",
            "branch": "Science (PCM/PCB)",
            "semester": "Full Year",
            "university_or_exam": "CBSE Class 12 & JEE Mains",
            "short_description": "All 14 chapters with neat derivations, circuit diagrams, ray optics sketches & formula cards.",
            "description": "Written by a 99% CBSE topper and JEE qualifier. Features super clean ray diagrams, Gauss Law & Magnetism derivations, Modern Physics shortcuts, and NCERT back-exercise highlights.",
            "original_price": 229,
            "discount_price": 99,
            "language": "English",
            "num_pages": 172,
            "tags": ["Physics", "Class 12th", "CBSE", "JEE", "Handwritten Notes"],
            "is_featured": False,
            "is_trending": True,
            "is_bestseller": False,
            "sales_count": 356,
        },
        {
            "title": "Organic & Physical Chemistry Handwritten Reaction Maps",
            "slug": "chemistry-handwritten-reaction-notes",
            "product_type": "handwritten_notes",
            "author_name": "Dr. Tanvi Kulkarni",
            "uploader_id": admin_user.id,
            "category": "class-12th",
            "subject": "Chemistry",
            "course": "Class 12th / NEET / JEE",
            "branch": "Science",
            "semester": "Full Year",
            "university_or_exam": "CBSE / JEE / NEET",
            "short_description": "Color-coded Named Reactions, Mechanisms, Electrochemistry & Thermodynamics short notes.",
            "description": "Memorize Organic Chemistry effortlessly with visual reagent roadmaps, SN1/SN2/E1/E2 comparison charts, Coordination Compounds tricks, and Physical Chemistry numerical formulas.",
            "original_price": 219,
            "discount_price": 95,
            "language": "English",
            "num_pages": 138,
            "tags": ["Chemistry", "Class 12th", "NEET", "JEE", "Organic Chemistry"],
            "is_featured": False,
            "is_trending": False,
            "is_bestseller": False,
            "sales_count": 244,
        },
        {
            "title": "BCA & MCA Discrete Mathematics & Computer Networks Notes",
            "slug": "bca-mca-discrete-math-cn-notes",
            "product_type": "handwritten_notes",
            "author_name": "Priya Nair (NIT Topper)",
            "uploader_id": seller_user.id,
            "category": "bca-mca",
            "subject": "Mathematics",
            "course": "BCA / MCA",
            "branch": "Computer Science",
            "semester": "3rd Sem",
            "university_or_exam": "BCA / MCA Universities",
            "short_description": "Graph Theory, Logic, Relations, OSI/TCP-IP layers, Subnetting & Routing protocols handwritten.",
            "description": "Complete combo handwritten notebook covering Discrete Mathematics proofs, Hasse diagrams, truth tables, and Computer Networks subnetting numericals & protocol headers.",
            "original_price": 199,
            "discount_price": 89,
            "language": "English",
            "num_pages": 126,
            "tags": ["BCA", "MCA", "Mathematics", "Computer Science", "Networking"],
            "is_featured": False,
            "is_trending": False,
            "is_bestseller": False,
            "sales_count": 182,
        },
    ]

    created_products: list[Product] = []
    for idx, spec in enumerate(products_spec):
        cover_url = _create_cover_image(
            slug=spec["slug"],
            title=spec["title"],
            subtitle=f"{spec['subject']} • {spec['course']}",
            author=spec["author_name"],
            product_type=spec["product_type"],
            palette_idx=idx,
        )
        previews = _create_preview_pages(
            slug=spec["slug"],
            title=spec["title"],
            subject=spec["subject"],
            product_type=spec["product_type"],
            palette_idx=idx,
        )
        pdf_key, pdf_size, sample_url = _ensure_product_pdfs(
            slug=spec["slug"],
            title=spec["title"],
            author=spec["author_name"],
            subject=spec["subject"],
            product_type=spec["product_type"],
            num_pages=spec["num_pages"],
        )

        p = Product(
            title=spec["title"],
            slug=spec["slug"],
            product_type=spec["product_type"],
            author_name=spec["author_name"],
            uploader_id=spec["uploader_id"],
            category_id=cat_map[spec["category"]].id,
            subject=spec["subject"],
            course=spec["course"],
            branch=spec["branch"],
            semester=spec["semester"],
            university_or_exam=spec["university_or_exam"],
            short_description=spec["short_description"],
            description=spec["description"],
            original_price=spec["original_price"],
            discount_price=spec["discount_price"],
            language=spec["language"],
            num_pages=spec["num_pages"],
            tags_json=json.dumps(spec["tags"]),
            cover_image_url=cover_url,
            pdf_storage_key=pdf_key,
            pdf_file_name=f"{spec['slug']}.pdf",
            pdf_file_size=pdf_size,
            sample_pdf_url=sample_url,
            status="published",
            ownership_declared=True,
            is_featured=spec["is_featured"],
            is_trending=spec["is_trending"],
            is_bestseller=spec["is_bestseller"],
            rating_avg=4.8 if idx % 2 == 0 else 4.7,
            rating_count=2,
            sales_count=spec["sales_count"],
            created_at=datetime.now(timezone.utc) - timedelta(days=20 - idx),
        )
        db.add(p)
        db.flush()
        for prev in previews:
            db.add(
                ProductPreviewImage(
                    product_id=p.id,
                    image_url=prev["image_url"],
                    caption=prev["caption"],
                    sort_order=prev["sort_order"],
                )
            )
        created_products.append(p)

    # 4. Seed Coupons
    coupons = [
        Coupon(code="WELCOME15", description="15% off on your first NoteNest order", discount_type="percent", discount_value=15, min_order_amount=99, max_discount=150),
        Coupon(code="STUDENT50", description="Flat ₹50 off on orders above ₹199", discount_type="flat", discount_value=50, min_order_amount=199),
        Coupon(code="NOTES20", description="20% off on study bundles above ₹249", discount_type="percent", discount_value=20, min_order_amount=249, max_discount=200),
        Coupon(code="EXAM100", description="Flat ₹100 off on orders above ₹499", discount_type="flat", discount_value=100, min_order_amount=499),
    ]
    db.add_all(coupons)

    # 5. Seed Sample Paid Orders, Library Items, Download Logs & Reviews so dashboards look alive immediately!
    now = datetime.now(timezone.utc)
    sample_order_1 = Order(
        order_number="NN-20261224-A1B2C3",
        user_id=student_user.id,
        subtotal=368.0,
        discount_amount=50.0,
        total_amount=318.0,
        coupon_code="STUDENT50",
        status="paid",
        payment_method="upi",
        razorpay_order_id="order_NNSEED000001",
        razorpay_payment_id="pay_NNSEED000001",
        gateway_verified=True,
        created_at=now - timedelta(days=3),
        paid_at=now - timedelta(days=3),
    )
    sample_order_2 = Order(
        order_number="NN-20261226-D4E5F6",
        user_id=student_user.id,
        subtotal=299.0,
        discount_amount=0.0,
        total_amount=299.0,
        status="paid",
        payment_method="card",
        razorpay_order_id="order_NNSEED000002",
        razorpay_payment_id="pay_NNSEED000002",
        gateway_verified=True,
        created_at=now - timedelta(days=1),
        paid_at=now - timedelta(days=1),
    )
    db.add_all([sample_order_1, sample_order_2])
    db.flush()

    p_dsa = created_products[0]
    p_aiml = created_products[1]
    p_os_notes = created_products[8]

    db.add_all(
        [
            OrderItem(
                order_id=sample_order_1.id,
                product_id=p_dsa.id,
                seller_user_id=None,
                title_snapshot=p_dsa.title,
                product_type_snapshot=p_dsa.product_type,
                cover_snapshot=p_dsa.cover_image_url,
                price_paid=215.0,
                seller_earning=0.0,
                platform_fee=215.0,
            ),
            OrderItem(
                order_id=sample_order_1.id,
                product_id=p_os_notes.id,
                seller_user_id=seller_user.id,
                title_snapshot=p_os_notes.title,
                product_type_snapshot=p_os_notes.product_type,
                cover_snapshot=p_os_notes.cover_image_url,
                price_paid=103.0,
                seller_earning=87.55,
                platform_fee=15.45,
            ),
            OrderItem(
                order_id=sample_order_2.id,
                product_id=p_aiml.id,
                seller_user_id=None,
                title_snapshot=p_aiml.title,
                product_type_snapshot=p_aiml.product_type,
                cover_snapshot=p_aiml.cover_image_url,
                price_paid=299.0,
                seller_earning=0.0,
                platform_fee=299.0,
            ),
            PaymentRecord(
                order_id=sample_order_1.id,
                gateway="razorpay",
                gateway_order_id=sample_order_1.razorpay_order_id,
                gateway_payment_id=sample_order_1.razorpay_payment_id,
                amount=318.0,
                method="upi",
                status="verified",
                webhook_verified=True,
                created_at=now - timedelta(days=3),
            ),
            PaymentRecord(
                order_id=sample_order_2.id,
                gateway="razorpay",
                gateway_order_id=sample_order_2.razorpay_order_id,
                gateway_payment_id=sample_order_2.razorpay_payment_id,
                amount=299.0,
                method="card",
                status="verified",
                webhook_verified=True,
                created_at=now - timedelta(days=1),
            ),
        ]
    )

    li1 = LibraryItem(user_id=student_user.id, product_id=p_dsa.id, order_id=sample_order_1.id, download_count=2, last_downloaded_at=now - timedelta(days=2))
    li2 = LibraryItem(user_id=student_user.id, product_id=p_os_notes.id, order_id=sample_order_1.id, download_count=1, last_downloaded_at=now - timedelta(days=1))
    li3 = LibraryItem(user_id=student_user.id, product_id=p_aiml.id, order_id=sample_order_2.id, download_count=0)
    db.add_all([li1, li2, li3])
    db.flush()

    db.add_all(
        [
            DownloadLog(user_id=student_user.id, product_id=p_dsa.id, library_item_id=li1.id, ip_address="127.0.0.1", downloaded_at=now - timedelta(days=2)),
            DownloadLog(user_id=student_user.id, product_id=p_os_notes.id, library_item_id=li2.id, ip_address="127.0.0.1", downloaded_at=now - timedelta(days=1)),
        ]
    )

    # Seed verified student reviews
    sample_reviews = [
        Review(user_id=student_user.id, product_id=p_dsa.id, rating=5, title="Best DSA guide for interviews!", comment="Super crisp explanations with clean Python implementations and Big-O tables. Helped me crack my internship coding round.", is_verified_purchase=True),
        Review(user_id=student_user.id, product_id=p_os_notes.id, rating=5, title="Neatest OS handwritten notes", comment="The Gantt charts, Banker's algorithm numericals, and paging diagrams are crystal clear. Worth every rupee!", is_verified_purchase=True),
        Review(user_id=student_user.id, product_id=p_aiml.id, rating=5, title="Clear math intuition for ML", comment="Finally understood backpropagation and transformers without getting lost in dense academic notation.", is_verified_purchase=True),
        Review(user_id=pending_seller.id, product_id=created_products[9].id, rating=5, title="Lifesaver for DBMS 4th Sem", comment="BCNF and serializability problems are solved so cleanly. Scored 88/100 using just these notes!", is_verified_purchase=False),
    ]
    db.add_all(sample_reviews)
    db.commit()
