from typing import List
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile

from app.models import User
from app.security import require_authenticated_or_admin
from app.services.storage import (
    combine_images_to_pdf,
    delete_stored_file,
    save_private_pdf,
    save_public_image,
)

router = APIRouter(prefix="/api/uploads", tags=["Uploads"])


@router.post("/cover")
async def upload_cover_image(
    file: UploadFile = File(...),
    _: User = Depends(require_authenticated_or_admin),
):
    return await save_public_image(file, folder="covers", max_width=1000)


@router.post("/previews")
async def upload_preview_images(
    files: List[UploadFile] = File(...),
    _: User = Depends(require_authenticated_or_admin),
):
    if len(files) > 15:
        raise HTTPException(status_code=400, detail="Maximum 15 preview images can be uploaded at once.")
    uploaded = []
    for idx, f in enumerate(files):
        res = await save_public_image(f, folder="previews", max_width=1200)
        res["sort_order"] = idx
        res["caption"] = f"Preview Page {idx + 1}"
        uploaded.append(res)
    return {"images": uploaded}


@router.post("/pdf")
async def upload_product_pdf(
    file: UploadFile = File(...),
    title: str = Form("NoteNest Digital Resource"),
    author: str = Form("NoteNest Creator"),
    subject: str = Form("General"),
    product_type: str = Form("ebook"),
    _: User = Depends(require_authenticated_or_admin),
):
    return await save_private_pdf(
        file,
        title=title,
        author=author,
        subject=subject,
        product_type=product_type,
    )


@router.post("/combine-images-to-pdf")
async def upload_and_combine_handwritten_pages(
    files: List[UploadFile] = File(...),
    title: str = Form("Handwritten Notes"),
    author: str = Form("NoteNest Creator"),
    _: User = Depends(require_authenticated_or_admin),
):
    """
    Accepts multiple handwritten page images (JPG/JPEG/PNG), validates & compresses them,
    combines them into a single private PDF, and automatically generates preview images + sample PDF.
    """
    return await combine_images_to_pdf(files, title=title, author=author)


@router.delete("/file")
def remove_uploaded_file(
    target: str = Query(..., min_length=3),
    _: User = Depends(require_authenticated_or_admin),
):
    removed = delete_stored_file(target)
    return {"deleted": removed, "target": target}
