import React, { useEffect, useState } from 'react'
import {
  Upload,
  FileText,
  Image as ImageIcon,
  Layers,
  Trash2,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react'
import { api, adminApi, formatFileSize } from '../api/client'
import { useToast } from '../context/ToastContext'

const EMPTY_FORM = {
  title: '',
  product_type: 'ebook',
  author_name: '',
  category_id: '',
  subject: '',
  course: '',
  branch: '',
  semester: '',
  university_or_exam: '',
  short_description: '',
  description: '',
  original_price: '',
  discount_price: '',
  language: 'English',
  num_pages: 1,
  tags_text: '',
  cover_image_url: '',
  cover_file_meta: null,
  pdf_storage_key: '',
  pdf_file_name: '',
  pdf_file_size: 0,
  sample_pdf_url: '',
  preview_images: [],
  status: 'published',
  ownership_declared: true,
  is_featured: false,
  is_trending: false,
  is_bestseller: false,
}

export default function ProductUploadStudio({
  mode = 'admin', // 'admin' | 'submit'
  initialProduct = null,
  onSaved,
  onCancel,
}) {
  const client = mode === 'admin' ? adminApi : api
  const isUserSubmit = mode === 'submit'
  const { pushToast } = useToast()
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  // Upload progress indicators
  const [coverProgress, setCoverProgress] = useState(0)
  const [pdfProgress, setPdfProgress] = useState(0)
  const [previewProgress, setPreviewProgress] = useState(0)
  const [combineProgress, setCombineProgress] = useState(0)

  // Staged handwritten page files before combining into PDF
  const [handwrittenPages, setHandwrittenPages] = useState([])

  useEffect(() => {
    api.get('/api/categories').then((r) => setCategories(r.data.categories || [])).catch(() => {})
  }, [])

  useEffect(() => {
    if (initialProduct) {
      setForm({
        title: initialProduct.title || '',
        product_type: initialProduct.product_type || 'ebook',
        author_name: initialProduct.author_name || '',
        category_id: initialProduct.category_id || '',
        subject: initialProduct.subject || '',
        course: initialProduct.course || '',
        branch: initialProduct.branch || '',
        semester: initialProduct.semester || '',
        university_or_exam: initialProduct.university_or_exam || '',
        short_description: initialProduct.short_description || '',
        description: initialProduct.description || '',
        original_price: initialProduct.original_price ?? '',
        discount_price: initialProduct.discount_price ?? '',
        language: initialProduct.language || 'English',
        num_pages: initialProduct.num_pages || 1,
        tags_text: (initialProduct.tags || []).join(', '),
        cover_image_url: initialProduct.cover_image_url || '',
        cover_file_meta: initialProduct.cover_image_url ? { file_name: 'Current Cover', file_size: 0 } : null,
        pdf_storage_key: initialProduct.pdf_storage_key || '',
        pdf_file_name: initialProduct.pdf_file_name || '',
        pdf_file_size: initialProduct.pdf_file_size || 0,
        sample_pdf_url: initialProduct.sample_pdf_url || '',
        preview_images: initialProduct.preview_images || [],
        status: initialProduct.status || 'published',
        ownership_declared: true,
        is_featured: Boolean(initialProduct.is_featured),
        is_trending: Boolean(initialProduct.is_trending),
        is_bestseller: Boolean(initialProduct.is_bestseller),
      })
    } else {
      setForm(EMPTY_FORM)
    }
  }, [initialProduct])

  const setField = (k, v) => setForm((prev) => ({ ...prev, [k]: v }))

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const fd = new FormData()
    fd.append('file', file)
    setCoverProgress(10)
    try {
      const res = await client.post('/api/uploads/cover', fd, {
        onUploadProgress: (evt) => {
          if (evt.total) setCoverProgress(Math.round((evt.loaded * 100) / evt.total))
        },
      })
      setForm((prev) => ({
        ...prev,
        cover_image_url: res.data.url,
        cover_file_meta: { file_name: res.data.file_name, file_size: res.data.file_size },
      }))
      pushToast('Cover image compressed & uploaded!')
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Cover upload failed.', 'error')
    } finally {
      setTimeout(() => setCoverProgress(0), 600)
      e.target.value = ''
    }
  }

  const handleRemoveCover = async () => {
    if (form.cover_image_url) {
      client.delete('/api/uploads/file', { params: { target: form.cover_image_url } }).catch(() => {})
    }
    setForm((prev) => ({ ...prev, cover_image_url: '', cover_file_meta: null }))
  }

  const handlePdfUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const fd = new FormData()
    fd.append('file', file)
    fd.append('title', form.title || file.name)
    fd.append('author', form.author_name || 'NoteNest Creator')
    fd.append('subject', form.subject || 'Academic')
    fd.append('product_type', form.product_type)
    setPdfProgress(10)
    try {
      const res = await client.post('/api/uploads/pdf', fd, {
        onUploadProgress: (evt) => {
          if (evt.total) setPdfProgress(Math.round((evt.loaded * 100) / evt.total))
        },
      })
      setForm((prev) => ({
        ...prev,
        pdf_storage_key: res.data.pdf_storage_key,
        pdf_file_name: res.data.pdf_file_name,
        pdf_file_size: res.data.pdf_file_size,
        num_pages: res.data.num_pages || prev.num_pages,
        sample_pdf_url: res.data.sample_pdf_url || prev.sample_pdf_url,
      }))
      pushToast(`PDF uploaded securely (${res.data.num_pages} pages) & sample preview auto-generated!`)
    } catch (err) {
      pushToast(err.response?.data?.detail || 'PDF upload failed.', 'error')
    } finally {
      setTimeout(() => setPdfProgress(0), 600)
      e.target.value = ''
    }
  }

  const handleRemovePdf = () => {
    if (form.pdf_storage_key) {
      client.delete('/api/uploads/file', { params: { target: form.pdf_storage_key } }).catch(() => {})
    }
    setForm((prev) => ({
      ...prev,
      pdf_storage_key: '',
      pdf_file_name: '',
      pdf_file_size: 0,
      sample_pdf_url: '',
    }))
  }

  const handlePreviewImagesUpload = async (e) => {
    const files = Array.from(e.target.files || [])
    if (!files.length) return
    const fd = new FormData()
    files.forEach((f) => fd.append('files', f))
    setPreviewProgress(15)
    try {
      const res = await client.post('/api/uploads/previews', fd, {
        onUploadProgress: (evt) => {
          if (evt.total) setPreviewProgress(Math.round((evt.loaded * 100) / evt.total))
        },
      })
      const added = (res.data.images || []).map((img, i) => ({
        image_url: img.url,
        caption: img.caption || `Preview Page ${form.preview_images.length + i + 1}`,
        sort_order: form.preview_images.length + i,
        file_name: img.file_name,
        file_size: img.file_size,
      }))
      setForm((prev) => ({ ...prev, preview_images: [...prev.preview_images, ...added] }))
      pushToast(`${added.length} preview image(s) uploaded!`)
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Preview image upload failed.', 'error')
    } finally {
      setTimeout(() => setPreviewProgress(0), 600)
      e.target.value = ''
    }
  }

  const handleCombineHandwrittenImages = async () => {
    if (!handwrittenPages.length) {
      pushToast('Please select handwritten page images (JPG/PNG) first.', 'info')
      return
    }
    const fd = new FormData()
    handwrittenPages.forEach((file) => fd.append('files', file))
    fd.append('title', form.title || 'Handwritten Notes')
    fd.append('author', form.author_name || 'NoteNest Creator')
    setCombineProgress(15)
    try {
      const res = await client.post('/api/uploads/combine-images-to-pdf', fd, {
        onUploadProgress: (evt) => {
          if (evt.total) setCombineProgress(Math.round((evt.loaded * 100) / evt.total))
        },
      })
      setForm((prev) => ({
        ...prev,
        pdf_storage_key: res.data.pdf_storage_key,
        pdf_file_name: res.data.pdf_file_name,
        pdf_file_size: res.data.pdf_file_size,
        num_pages: res.data.num_pages,
        sample_pdf_url: res.data.sample_pdf_url,
        preview_images: res.data.preview_images?.length ? res.data.preview_images : prev.preview_images,
      }))
      setHandwrittenPages([])
      pushToast(`Combined ${res.data.num_pages} handwritten page images into one secure PDF + auto previews!`)
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Could not combine images into PDF.', 'error')
    } finally {
      setTimeout(() => setCombineProgress(0), 700)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.ownership_declared) {
      pushToast('Please confirm copyright & distribution authorization.', 'error')
      return
    }
    if (isUserSubmit && !form.pdf_storage_key) {
      pushToast('Please upload a PDF file (or combine handwritten page images into a PDF) first.', 'error')
      return
    }
    setSaving(true)
    const payload = {
      title: form.title,
      product_type: form.product_type,
      author_name: form.author_name,
      category_id: form.category_id ? Number(form.category_id) : null,
      subject: form.subject || null,
      course: form.course || null,
      branch: form.branch || null,
      semester: form.semester || null,
      university_or_exam: form.university_or_exam || null,
      short_description: form.short_description || null,
      description: form.description,
      original_price: Number(form.original_price || 0),
      discount_price: Number(form.discount_price || form.original_price || 0),
      language: form.language || 'English',
      num_pages: Number(form.num_pages || 1),
      tags: form.tags_text
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      cover_image_url: form.cover_image_url || null,
      pdf_storage_key: form.pdf_storage_key || null,
      pdf_file_name: form.pdf_file_name || null,
      pdf_file_size: Number(form.pdf_file_size || 0),
      sample_pdf_url: form.sample_pdf_url || null,
      preview_images: form.preview_images.map((img, i) => ({
        image_url: img.image_url,
        caption: img.caption || `Preview Page ${i + 1}`,
        sort_order: i,
      })),
      status: isUserSubmit ? 'pending_review' : form.status,
      ownership_declared: form.ownership_declared,
      is_featured: form.is_featured,
      is_trending: form.is_trending,
      is_bestseller: form.is_bestseller,
    }

    try {
      if (isUserSubmit) {
        const res = await client.post('/api/submissions', payload)
        pushToast(res.data.message || 'Submitted for Admin review!')
        setForm(EMPTY_FORM)
      } else if (initialProduct?.id) {
        await client.put(`/api/admin/products/${initialProduct.id}`, payload)
        pushToast('Product updated successfully!')
      } else {
        await client.post('/api/admin/products', payload)
        pushToast('New product published to NoteNest!')
        setForm(EMPTY_FORM)
      }
      onSaved?.()
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Failed to save product.', 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-extrabold text-slate-900">
            {isUserSubmit
              ? 'Post Your PDF / Handwritten Notes for Admin Review'
              : initialProduct
              ? `Edit Product — ${initialProduct.title}`
              : 'Upload New E-Book or Handwritten Notes'}
          </h2>
          <p className="text-xs text-slate-500">
            {isUserSubmit
              ? 'Upload your PDF (or combine handwritten page images into one PDF). Admin will review and approve it into NoteNest products.'
              : 'Supports PDF, JPG, JPEG, PNG • Automatic compression, image-to-PDF combiner & sample preview generation.'}
          </p>
        </div>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn-subtle">
            Cancel Edit
          </button>
        )}
      </div>

      {/* SECTION 1: Metadata (All 17 required fields) */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="text-xs font-semibold text-slate-700">1. Product Title *</label>
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setField('title', e.target.value)}
            placeholder="e.g., Operating Systems Complete Color Handwritten Notes"
            className="input-field mt-1"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700">2. Product Type *</label>
          <select
            value={form.product_type}
            onChange={(e) => setField('product_type', e.target.value)}
            className="input-field mt-1"
          >
            <option value="ebook">Digital E-Book (PDF)</option>
            <option value="handwritten_notes">Handwritten Notes (PDF)</option>
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700">3. Author / Uploader Name *</label>
          <input
            type="text"
            required
            value={form.author_name}
            onChange={(e) => setField('author_name', e.target.value)}
            placeholder="e.g., Priya Nair (NIT Topper)"
            className="input-field mt-1"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700">4. Category *</label>
          <select
            required
            value={form.category_id}
            onChange={(e) => setField('category_id', e.target.value)}
            className="input-field mt-1"
          >
            <option value="">Select Category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700">5. Subject</label>
          <input
            type="text"
            value={form.subject}
            onChange={(e) => setField('subject', e.target.value)}
            placeholder="e.g., Operating Systems, DBMS, Physics"
            className="input-field mt-1"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700">6. Course</label>
          <input
            type="text"
            value={form.course}
            onChange={(e) => setField('course', e.target.value)}
            placeholder="e.g., B.Tech, BCA, MCA, Class 12th"
            className="input-field mt-1"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700">Branch / Stream</label>
          <input
            type="text"
            value={form.branch}
            onChange={(e) => setField('branch', e.target.value)}
            placeholder="e.g., Computer Science, AIML"
            className="input-field mt-1"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700">7. Semester</label>
          <input
            type="text"
            value={form.semester}
            onChange={(e) => setField('semester', e.target.value)}
            placeholder="e.g., 4th Sem / Full Year"
            className="input-field mt-1"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700">University or Exam</label>
          <input
            type="text"
            value={form.university_or_exam}
            onChange={(e) => setField('university_or_exam', e.target.value)}
            placeholder="e.g., AKTU / VTU / GATE CS / CBSE"
            className="input-field mt-1"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700">9. Original Price (₹) *</label>
          <input
            type="number"
            min="0"
            step="1"
            required
            value={form.original_price}
            onChange={(e) => setField('original_price', e.target.value)}
            placeholder="299"
            className="input-field mt-1"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700">10. Discount / Selling Price (₹) *</label>
          <input
            type="number"
            min="0"
            step="1"
            required
            value={form.discount_price}
            onChange={(e) => setField('discount_price', e.target.value)}
            placeholder="149"
            className="input-field mt-1"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700">14. Language *</label>
          <input
            type="text"
            required
            value={form.language}
            onChange={(e) => setField('language', e.target.value)}
            placeholder="English / Hinglish / Hindi"
            className="input-field mt-1"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700">15. Number of Pages *</label>
          <input
            type="number"
            min="1"
            required
            value={form.num_pages}
            onChange={(e) => setField('num_pages', e.target.value)}
            className="input-field mt-1"
          />
        </div>

        {!isUserSubmit ? (
          <div>
            <label className="text-xs font-semibold text-slate-700">17. Publish / Draft Status *</label>
            <select value={form.status} onChange={(e) => setField('status', e.target.value)} className="input-field mt-1">
              <option value="published">Published (Live in Store)</option>
              <option value="draft">Draft (Hidden)</option>
            </select>
          </div>
        ) : (
          <div className="flex items-end">
            <div className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
              Status: Sent to Admin for Review & Approval
            </div>
          </div>
        )}

        <div className="sm:col-span-2 lg:col-span-3">
          <label className="text-xs font-semibold text-slate-700">Short Summary (for product cards)</label>
          <input
            type="text"
            value={form.short_description}
            onChange={(e) => setField('short_description', e.target.value)}
            placeholder="Concise 1-sentence highlight shown on marketplace cards"
            className="input-field mt-1"
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <label className="text-xs font-semibold text-slate-700">8. Detailed Description *</label>
          <textarea
            rows={4}
            required
            value={form.description}
            onChange={(e) => setField('description', e.target.value)}
            placeholder="Describe chapters, syllabus units, solved examples, diagrams, and exam coverage..."
            className="input-field mt-1"
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <label className="text-xs font-semibold text-slate-700">16. Tags & Keywords (comma-separated)</label>
          <input
            type="text"
            value={form.tags_text}
            onChange={(e) => setField('tags_text', e.target.value)}
            placeholder="Operating Systems, B.Tech, GATE, Handwritten Notes, Sem 4"
            className="input-field mt-1"
          />
        </div>

        {mode === 'admin' && (
          <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap gap-5 pt-1 text-xs font-semibold text-slate-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.is_featured} onChange={(e) => setField('is_featured', e.target.checked)} className="rounded text-brand-600" />
              Featured on Homepage
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.is_trending} onChange={(e) => setField('is_trending', e.target.checked)} className="rounded text-brand-600" />
              Trending Study Material
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.is_bestseller} onChange={(e) => setField('is_bestseller', e.target.checked)} className="rounded text-brand-600" />
              Best Seller Badge
            </label>
          </div>
        )}
      </div>

      {/* SECTION 2: File Uploads (Cover + PDF + Handwritten Multi-Image to PDF Combiner + Preview Images) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* 11. Cover Image Upload */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
              <ImageIcon className="h-4 w-4 text-brand-600" /> 11. Cover Image Upload (JPG/PNG)
            </h3>
            {form.cover_image_url && (
              <button type="button" onClick={handleRemoveCover} className="text-xs font-semibold text-rose-600 hover:underline">
                Delete Cover
              </button>
            )}
          </div>

          <label className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/40 p-5 text-center transition hover:bg-brand-50">
            <Upload className="h-6 w-6 text-brand-600" />
            <span className="mt-2 text-xs font-semibold text-brand-700">
              {form.cover_image_url ? 'Click to Replace Cover Image' : 'Click to Upload Cover Image'}
            </span>
            <span className="mt-0.5 text-[11px] text-slate-500">JPG, JPEG, PNG • Max 10 MB • Auto-compressed</span>
            <input type="file" accept=".jpg,.jpeg,.png" onChange={handleCoverUpload} className="hidden" />
          </label>

          {coverProgress > 0 && (
            <div className="mt-3">
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full bg-brand-600 transition-all" style={{ width: `${coverProgress}%` }} />
              </div>
              <p className="mt-1 text-[11px] text-brand-700">Uploading cover... {coverProgress}%</p>
            </div>
          )}

          {form.cover_image_url && (
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-2.5">
              <img src={form.cover_image_url} alt="Cover preview" className="h-16 w-12 rounded-lg object-cover shadow-sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-slate-800">{form.cover_file_meta?.file_name || 'Uploaded Cover'}</p>
                {form.cover_file_meta?.file_size > 0 && (
                  <p className="text-[11px] text-slate-500">{formatFileSize(form.cover_file_meta.file_size)}</p>
                )}
              </div>
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            </div>
          )}
        </div>

        {/* 12. Private PDF File Upload */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
              <FileText className="h-4 w-4 text-skyaccent-600" /> 12. Product PDF File (Secure Private Storage)
            </h3>
            {form.pdf_storage_key && (
              <button type="button" onClick={handleRemovePdf} className="text-xs font-semibold text-rose-600 hover:underline">
                Delete PDF
              </button>
            )}
          </div>

          <label className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-skyaccent-200 bg-skyaccent-50/40 p-5 text-center transition hover:bg-skyaccent-50">
            <Upload className="h-6 w-6 text-skyaccent-600" />
            <span className="mt-2 text-xs font-semibold text-skyaccent-700">
              {form.pdf_storage_key ? 'Click to Replace PDF File' : 'Click to Upload Full PDF'}
            </span>
            <span className="mt-0.5 text-[11px] text-slate-500">PDF only • Max 50 MB • Stored privately + auto sample generated</span>
            <input type="file" accept=".pdf,application/pdf" onChange={handlePdfUpload} className="hidden" />
          </label>

          {pdfProgress > 0 && (
            <div className="mt-3">
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full bg-skyaccent-500 transition-all" style={{ width: `${pdfProgress}%` }} />
              </div>
              <p className="mt-1 text-[11px] text-skyaccent-700">Uploading secure PDF... {pdfProgress}%</p>
            </div>
          )}

          {form.pdf_storage_key && (
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-slate-900">{form.pdf_file_name || 'Attached PDF'}</p>
                <p className="text-[11px] text-slate-600">
                  {formatFileSize(form.pdf_file_size)} • {form.num_pages} pages • Protected Storage
                </p>
              </div>
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            </div>
          )}
        </div>
      </div>

      {/* HANDWRITTEN NOTES MULTI-IMAGE TO SINGLE PDF COMBINER */}
      <div className="rounded-2xl border-2 border-brand-200 bg-gradient-to-br from-brand-50/70 via-white to-skyaccent-50/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-brand-900">
              <Sparkles className="h-4 w-4 text-brand-600" /> Handwritten Pages → Combine Multiple Images into One PDF
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              Upload multiple scanned/photographed notebook pages (JPG, JPEG, PNG) and convert them into one clean high-res PDF + automatic preview images!
            </p>
          </div>
          <label className="btn-secondary cursor-pointer !py-2 !text-xs">
            <Layers className="h-3.5 w-3.5" /> Select Page Images
            <input
              type="file"
              multiple
              accept=".jpg,.jpeg,.png"
              onChange={(e) => {
                const files = Array.from(e.target.files || [])
                if (files.length) setHandwrittenPages((prev) => [...prev, ...files])
                e.target.value = ''
              }}
              className="hidden"
            />
          </label>
        </div>

        {handwrittenPages.length > 0 && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-2">
              {handwrittenPages.map((f, idx) => (
                <div key={idx} className="flex items-center gap-2 rounded-xl border border-brand-100 bg-white px-3 py-1.5 text-xs shadow-sm">
                  <span className="font-bold text-brand-700">P{idx + 1}</span>
                  <span className="max-w-[140px] truncate text-slate-700">{f.name}</span>
                  <span className="text-[11px] text-slate-400">({formatFileSize(f.size)})</span>
                  <button
                    type="button"
                    onClick={() => setHandwrittenPages((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {combineProgress > 0 && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-brand-100">
                <div className="h-full bg-brand-600 transition-all" style={{ width: `${combineProgress}%` }} />
              </div>
            )}

            <button
              type="button"
              onClick={handleCombineHandwrittenImages}
              className="btn-primary !py-2.5 !text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Combine {handwrittenPages.length} Page Image(s) into Single PDF
            </button>
          </div>
        )}
      </div>

      {/* 13. Multiple Preview Images Upload */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900">13. Sample Preview Images ({form.preview_images.length})</h3>
            <p className="text-xs text-slate-500">Shown publicly on the product detail page so students can inspect quality before purchasing.</p>
          </div>
          <label className="btn-secondary cursor-pointer !py-2 !text-xs">
            <Upload className="h-3.5 w-3.5" /> Add Preview Images
            <input type="file" multiple accept=".jpg,.jpeg,.png" onChange={handlePreviewImagesUpload} className="hidden" />
          </label>
        </div>

        {previewProgress > 0 && (
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full bg-brand-600 transition-all" style={{ width: `${previewProgress}%` }} />
          </div>
        )}

        {form.preview_images.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {form.preview_images.map((img, idx) => (
              <div key={idx} className="group relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                <img src={img.image_url} alt={img.caption || `Preview ${idx + 1}`} className="aspect-[3/4] w-full object-cover" />
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      preview_images: prev.preview_images.filter((_, i) => i !== idx),
                    }))
                  }
                  className="absolute right-1.5 top-1.5 rounded-lg bg-rose-600 p-1 text-white opacity-90 hover:opacity-100"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
                <p className="truncate px-2 py-1 text-[10px] font-semibold text-slate-600">{img.caption || `Page ${idx + 1}`}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Copyright Ownership Declaration */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700">
          <input
            type="checkbox"
            checked={form.ownership_declared}
            onChange={(e) => setField('ownership_declared', e.target.checked)}
            className="mt-0.5 rounded text-brand-600"
          />
          <span>
            <strong>Copyright & Authorization Declaration:</strong> I confirm that I own the copyright to this E-book / Handwritten Notes or have explicit authorization to distribute it on NoteNest. Unauthorized copyrighted uploads are subject to immediate DMCA takedown.
          </span>
        </label>
      </div>

      <div className="flex justify-end gap-3">
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn-secondary">
            Cancel
          </button>
        )}
        <button type="submit" disabled={saving} className="btn-primary !px-7 !py-3">
          {saving
            ? 'Submitting...'
            : isUserSubmit
            ? 'Submit PDF for Admin Approval'
            : initialProduct
            ? 'Update Product'
            : 'Save & Upload Product'}
        </button>
      </div>
    </form>
  )
}
