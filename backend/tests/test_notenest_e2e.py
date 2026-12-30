import io
import json
import os
from pathlib import Path
from PIL import Image
import pytest
from fastapi.testclient import TestClient

# Use isolated test DB
os.environ["DATABASE_URL"] = "sqlite:///./test_notenest.db"

from app.config import settings
from app.database import Base, engine
from app.main import app
from app.security import compute_hmac_signature


@pytest.fixture(scope="module")
def client():
    test_db = Path("test_notenest.db")
    if test_db.exists():
        test_db.unlink()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestClient(app) as c:
        yield c
    Base.metadata.drop_all(bind=engine)
    engine.dispose()
    if test_db.exists():
        test_db.unlink(missing_ok=True)


def _make_sample_jpg(color=(90, 40, 200)) -> bytes:
    img = Image.new("RGB", (400, 560), color)
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def test_homepage_and_catalog_filters(client: TestClient):
    res = client.get("/api/home")
    assert res.status_code == 200
    body = res.json()
    assert len(body["categories"]) == 10
    assert len(body["featured"]) >= 4
    assert len(body["latest_notes"]) >= 4

    # Handwritten notes filter by DBMS / B.Tech
    res_notes = client.get("/api/products", params={"product_type": "handwritten_notes", "subject": "DBMS"})
    assert res_notes.status_code == 200
    assert res_notes.json()["total"] >= 1


def test_auth_isolation_and_security(client: TestClient):
    # Register new student
    reg = client.post(
        "/api/auth/register",
        json={"name": "Test Student", "email": "test.student@notenest.in", "password": "Password123"},
    )
    assert reg.status_code == 201
    user_token = reg.json()["access_token"]
    verify_tok = reg.json()["verification_token_demo"]

    # Verify email
    ver = client.post("/api/auth/verify-email", json={"token": verify_tok})
    assert ver.status_code == 200
    assert ver.json()["user"]["email_verified"] is True

    # Normal user MUST be rejected from Admin routes
    forbidden = client.get("/api/admin/overview", headers={"Authorization": f"Bearer {user_token}"})
    assert forbidden.status_code in (401, 403)

    # Admin cannot log in through normal customer login
    admin_cust = client.post(
        "/api/auth/login",
        json={"email": settings.SEED_ADMIN_EMAIL, "password": settings.SEED_ADMIN_PASSWORD},
    )
    assert admin_cust.status_code == 403

    # Admin CAN log in through dedicated /api/auth/admin/login
    admin_res = client.post(
        "/api/auth/admin/login",
        json={"email": settings.SEED_ADMIN_EMAIL, "password": settings.SEED_ADMIN_PASSWORD},
    )
    assert admin_res.status_code == 200
    admin_token = admin_res.json()["access_token"]

    overview = client.get("/api/admin/overview", headers={"Authorization": f"Bearer {admin_token}"})
    assert overview.status_code == 200
    assert overview.json()["stats"]["total_products"] == 16


def test_secure_checkout_hmac_verification_and_private_pdf_download(client: TestClient):
    login = client.post("/api/auth/login", json={"email": "test.student@notenest.in", "password": "Password123"})
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    # Pick a product
    prod = client.get("/api/products", params={"product_type": "handwritten_notes"}).json()["products"][0]
    pid = prod["id"]

    # Unauthorized view session before purchase MUST fail (403)
    unauth = client.post(f"/api/library/{pid}/view-session", headers=headers)
    assert unauth.status_code == 403

    # Direct public unauthenticated stream access MUST fail (401)
    assert client.get(f"/api/library/{pid}/stream").status_code == 401

    # Add to cart & create checkout order
    assert client.post("/api/cart/add", json={"product_id": pid}, headers=headers).status_code == 201
    co = client.post("/api/checkout/create-order", json={"payment_method": "upi"}, headers=headers)
    assert co.status_code == 200
    order = co.json()["order"]

    # Tampered signature MUST fail and NOT unlock library
    bad = client.post(
        "/api/payments/verify",
        json={
            "order_id": order["id"],
            "razorpay_order_id": order["razorpay_order_id"],
            "razorpay_payment_id": "pay_fake123",
            "razorpay_signature": "deadbeef_invalid_signature",
        },
        headers=headers,
    )
    assert bad.status_code == 400
    assert client.post(f"/api/library/{pid}/view-session", headers=headers).status_code == 403

    # Create fresh order and verify with valid HMAC proof
    co2 = client.post("/api/checkout/create-order", json={"payment_method": "upi"}, headers=headers)
    order2 = co2.json()["order"]
    proof = client.post(f"/api/payments/razorpay/sandbox-authorize/{order2['id']}", headers=headers).json()
    ok = client.post(
        "/api/payments/verify",
        json={"order_id": order2["id"], **proof, "method": "upi"},
        headers=headers,
    )
    assert ok.status_code == 200
    assert ok.json()["order"]["status"] == "paid"

    # Direct stream WITHOUT X-View-Token MUST still be blocked (403)
    assert client.get(f"/api/library/{pid}/stream", headers=headers).status_code == 403

    # Now view-session + inline stream succeeds (strictly inline, never attachment!)
    sess = client.post(f"/api/library/{pid}/view-session", headers=headers)
    assert sess.status_code == 200
    assert sess.json()["view_only"] is True
    pdf_resp = client.get(
        sess.json()["stream_url"],
        headers={**headers, "X-View-Token": sess.json()["view_token"]},
    )
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.headers["content-disposition"] == "inline"
    assert "no-store" in pdf_resp.headers["cache-control"]
    assert pdf_resp.content.startswith(b"%PDF-")

    # Verify reading history logged
    hist = client.get("/api/library/reading-history", headers=headers).json()["history"]
    assert len(hist) >= 1


def test_razorpay_webhook_and_combine_images_to_pdf_and_seller_flow(client: TestClient):
    admin_tok = client.post(
        "/api/auth/admin/login",
        json={"email": settings.SEED_ADMIN_EMAIL, "password": settings.SEED_ADMIN_PASSWORD},
    ).json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_tok}"}

    # Combine 2 handwritten page images into 1 single PDF via Admin upload
    files = [
        ("files", ("page1.jpg", _make_sample_jpg((80, 40, 180)), "image/jpeg")),
        ("files", ("page2.jpg", _make_sample_jpg((40, 140, 220)), "image/jpeg")),
    ]
    comb = client.post(
        "/api/uploads/combine-images-to-pdf",
        files=files,
        data={"title": "Test Handwritten Combo", "author": "Admin Creator"},
        headers=admin_headers,
    )
    assert comb.status_code == 200
    cdata = comb.json()
    assert cdata["num_pages"] == 2
    assert cdata["pdf_storage_key"].startswith("pdfs/")
    assert len(cdata["preview_images"]) == 2

    # User posts a PDF directly (no seller account needed!) -> enters pending_review
    stu_tok = client.post("/api/auth/login", json={"email": "test.student@notenest.in", "password": "Password123"}).json()["access_token"]
    stu_headers = {"Authorization": f"Bearer {stu_tok}"}

    # Any logged-in user can combine handwritten page images into a PDF when posting
    stu_comb = client.post(
        "/api/uploads/combine-images-to-pdf",
        files=[("files", ("note1.jpg", _make_sample_jpg((70, 50, 190)), "image/jpeg"))],
        data={"title": "Compiler Design Handwritten Notes", "author": "Test Student"},
        headers=stu_headers,
    )
    assert stu_comb.status_code == 200
    scdata = stu_comb.json()

    prod_payload = {
        "title": "Compiler Design Handwritten Notes",
        "product_type": "handwritten_notes",
        "author_name": "Test Student",
        "description": "Complete 5-unit Compiler Design notes with LL(1) and LR(1) parsing tables.",
        "original_price": 199,
        "discount_price": 99,
        "language": "English",
        "num_pages": scdata["num_pages"],
        "pdf_storage_key": scdata["pdf_storage_key"],
        "sample_pdf_url": scdata["sample_pdf_url"],
        "status": "published",  # backend MUST force pending_review!
        "ownership_declared": True,
    }
    sub_res = client.post("/api/submissions", json=prod_payload, headers=stu_headers)
    assert sub_res.status_code == 201
    new_pid = sub_res.json()["submission"]["id"]
    assert sub_res.json()["submission"]["status"] == "pending_review"

    # MUST NOT be publicly visible until Admin approves
    assert client.get(f"/api/products/{new_pid}").status_code == 404

    # Admin sees it in /api/admin/submissions, previews PDF inline, and approves it into live products!
    subs = client.get("/api/admin/submissions", headers=admin_headers).json()["submissions"]
    assert any(s["id"] == new_pid and s["status"] == "pending_review" for s in subs)
    adm_pdf = client.get(f"/api/admin/submissions/{new_pid}/preview-pdf", headers=admin_headers)
    assert adm_pdf.status_code == 200
    assert adm_pdf.content.startswith(b"%PDF-")

    appr = client.post(f"/api/admin/submissions/{new_pid}/approve", headers=admin_headers)
    assert appr.status_code == 200
    assert appr.json()["product"]["status"] == "published"

    # Now live in storefront!
    assert client.get(f"/api/products/{new_pid}").status_code == 200

    # Copyright report + Admin DMCA takedown removes product from storefront
    rep = client.post(
        "/api/copyright-reports",
        json={
            "product_id": new_pid,
            "reporter_name": "Rights Holder",
            "reporter_email": "legal@publisher.com",
            "reason": "Unauthorized reproduction of copyrighted diagrams.",
        },
    )
    assert rep.status_code == 201
    reports = client.get("/api/admin/copyright-reports", headers=admin_headers).json()["reports"]
    rid = reports[0]["id"]
    assert client.patch(
        f"/api/admin/copyright-reports/{rid}",
        json={"status": "takedown_executed", "admin_note": "Confirmed DMCA claim"},
        headers=admin_headers,
    ).status_code == 200
    assert client.get(f"/api/products/{new_pid}").status_code == 404

    # Webhook signature verification test
    wb_payload = json.dumps({"event": "payment.captured", "payload": {"payment": {"entity": {"order_id": "nonexistent", "id": "pay_x"}}}}).encode("utf-8")
    good_sig = compute_hmac_signature(wb_payload.decode("utf-8"), settings.RAZORPAY_WEBHOOK_SECRET)
    assert client.post("/api/payments/razorpay/webhook", content=wb_payload, headers={"X-Razorpay-Signature": "wrong"}).status_code == 400
    assert client.post("/api/payments/razorpay/webhook", content=wb_payload, headers={"X-Razorpay-Signature": good_sig}).status_code == 200


def test_razorpay_me_link_and_admin_verification_flow(client: TestClient):
    cfg = client.get("/api/payments/config")
    assert cfg.status_code == 200
    assert cfg.json()["razorpay_me_url"] == "https://razorpay.me/@niteshprajapati"

    stu_tok = client.post("/api/auth/login", json={"email": "test.student@notenest.in", "password": "Password123"}).json()["access_token"]
    stu_headers = {"Authorization": f"Bearer {stu_tok}"}
    admin_tok = client.post(
        "/api/auth/admin/login",
        json={"email": settings.SEED_ADMIN_EMAIL, "password": settings.SEED_ADMIN_PASSWORD},
    ).json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_tok}"}

    # Pick an unowned ebook
    ebook = client.get("/api/products", params={"product_type": "ebook"}).json()["products"][0]
    pid = ebook["id"]
    assert client.post("/api/cart/add", json={"product_id": pid}, headers=stu_headers).status_code == 201

    co = client.post("/api/checkout/create-order", json={"payment_method": "razorpay_me"}, headers=stu_headers)
    assert co.status_code == 200
    assert co.json()["gateway"]["razorpay_me_url"] == "https://razorpay.me/@niteshprajapati"
    oid = co.json()["order"]["id"]

    # Customer submits UTR / Razorpay Payment ID -> MUST remain pending_verification and NOT unlock PDF!
    sub = client.post(
        "/api/payments/razorpay-me/submit-reference",
        json={"order_id": oid, "payment_reference": "UTR436198765432", "payer_note": "Paid via GPay"},
        headers=stu_headers,
    )
    assert sub.status_code == 200
    assert sub.json()["verified"] is False
    assert sub.json()["status"] == "pending_verification"
    assert client.post(f"/api/library/{pid}/view-session", headers=stu_headers).status_code == 403

    # Admin verifies payment against razorpay.me/@niteshprajapati -> order becomes paid & Web Reader unlocks!
    ver = client.post(
        f"/api/admin/orders/{oid}/verify-payment",
        json={"payment_reference": "UTR436198765432", "note": "Confirmed received"},
        headers=admin_headers,
    )
    assert ver.status_code == 200
    assert ver.json()["order"]["status"] == "paid"

    sess = client.post(f"/api/library/{pid}/view-session", headers=stu_headers)
    assert sess.status_code == 200
    pdf_resp = client.get(
        sess.json()["stream_url"],
        headers={**stu_headers, "X-View-Token": sess.json()["view_token"]},
    )
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-disposition"] == "inline"
    assert pdf_resp.content.startswith(b"%PDF-")
