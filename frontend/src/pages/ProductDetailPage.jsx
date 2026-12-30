import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Star,
  ShoppingCart,
  Heart,
  Zap,
  FileText,
  BookOpen,
  Eye,
  ShieldCheck,
  Download,
  Flag,
  X,
  CheckCircle2,
  Lock,
  Layers,
  Globe,
  GraduationCap,
} from 'lucide-react'
import { api, formatINR } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import ProductCard from '../components/ProductCard'

export default function ProductDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { addToCart, toggleWishlist, wishlistIds } = useCart()
  const { pushToast } = useToast()

  const [product, setProduct] = useState(null)
  const [owned, setOwned] = useState(false)
  const [reviews, setReviews] = useState([])
  const [related, setRelated] = useState([])
  const [loading, setLoading] = useState(true)

  const [selectedImage, setSelectedImage] = useState('')
  const [previewModalOpen, setPreviewModalOpen] = useState(false)
  const [reportModalOpen, setReportModalOpen] = useState(false)

  // Review form
  const [rating, setRating] = useState(5)
  const [reviewTitle, setReviewTitle] = useState('')
  const [reviewComment, setReviewComment] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)

  // Copyright report form
  const [reportForm, setReportForm] = useState({ reporter_name: '', reporter_email: '', reason: '', proof_url: '' })

  const loadDetail = () => {
    setLoading(true)
    api
      .get(`/api/products/${slug}`)
      .then((r) => {
        setProduct(r.data.product)
        setOwned(r.data.owned)
        setReviews(r.data.reviews || [])
        setRelated(r.data.related || [])
        setSelectedImage(r.data.product.cover_image_url)
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadDetail()
    window.scrollTo(0, 0)
  }, [slug])

  const handleBuyNow = async () => {
    if (!user) {
      navigate(`/login?redirect=/product/${slug}`)
      return
    }
    const ok = await addToCart(product.id, false)
    if (ok) navigate('/checkout')
  }

  const handleReadOwned = () => {
    navigate(`/reader/${product.id}`)
  }

  const submitReview = async (e) => {
    e.preventDefault()
    if (!user) {
      navigate(`/login?redirect=/product/${slug}`)
      return
    }
    setSubmittingReview(true)
    try {
      await api.post(`/api/products/${product.id}/reviews`, {
        rating,
        title: reviewTitle,
        comment: reviewComment,
      })
      pushToast('Thank you! Your review has been published.')
      setReviewTitle('')
      setReviewComment('')
      loadDetail()
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Could not submit review.', 'error')
    } finally {
      setSubmittingReview(false)
    }
  }

  const submitCopyrightReport = async (e) => {
    e.preventDefault()
    try {
      const res = await api.post('/api/copyright-reports', {
        product_id: product.id,
        ...reportForm,
      })
      pushToast(res.data.message)
      setReportModalOpen(false)
      setReportForm({ reporter_name: '', reporter_email: '', reason: '', proof_url: '' })
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Failed to submit report.', 'error')
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16">
        <div className="h-[460px] animate-pulse rounded-3xl bg-slate-200/70" />
      </div>
    )
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900">Resource not found</h1>
        <Link to="/ebooks" className="btn-primary mt-5">Back to Marketplace</Link>
      </div>
    )
  }

  const gallery = [
    { image_url: product.cover_image_url, caption: 'Cover' },
    ...(product.preview_images || []),
  ]
  const isWished = wishlistIds.has(product.id)

  return (
    <div className="min-h-screen bg-slate-50/70 pb-16">
      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="mb-6 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Link to="/" className="hover:text-brand-700">Home</Link>
          <span>/</span>
          <Link to={product.product_type === 'handwritten_notes' ? '/notes' : '/ebooks'} className="hover:text-brand-700">
            {product.product_type === 'handwritten_notes' ? 'Handwritten Notes' : 'E-Books'}
          </Link>
          <span>/</span>
          <span className="font-semibold text-slate-800">{product.title}</span>
        </nav>

        {/* Main Detail Card */}
        <div className="card-surface grid grid-cols-1 gap-8 p-6 lg:grid-cols-12 lg:p-8">
          {/* Left: Cover + Preview Thumbnails */}
          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-brand-50 to-skyaccent-50">
              <img
                src={selectedImage || product.cover_image_url}
                alt={product.title}
                className="aspect-[3/4] w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setPreviewModalOpen(true)}
                className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-slate-950/90 px-4 py-2 text-xs font-bold text-white shadow-xl backdrop-blur-md transition hover:bg-brand-700"
              >
                <Eye className="h-4 w-4 text-skyaccent-400" /> Preview Sample Pages (PDF)
              </button>
            </div>

            {gallery.length > 1 && (
              <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1">
                {gallery.map((g, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImage(g.image_url)}
                    className={`h-20 w-16 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                      selectedImage === g.image_url ? 'border-brand-600 ring-2 ring-brand-200' : 'border-slate-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={g.image_url} alt={g.caption || 'Preview'} className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Info & Purchase */}
          <div className="flex flex-col lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`badge-pill ${product.product_type === 'handwritten_notes' ? 'bg-skyaccent-100 text-skyaccent-800' : 'bg-brand-100 text-brand-800'}`}>
                {product.product_type === 'handwritten_notes' ? <FileText className="h-3.5 w-3.5" /> : <BookOpen className="h-3.5 w-3.5" />}
                {product.product_type === 'handwritten_notes' ? 'Handwritten Notes PDF' : 'Digital E-Book PDF'}
              </span>
              <span className="badge-pill bg-slate-100 text-slate-700">{product.category_name}</span>
              {product.discount_percent > 0 && (
                <span className="badge-pill bg-emerald-100 text-emerald-700">Save {product.discount_percent}%</span>
              )}
            </div>

            <h1 className="mt-3 font-display text-2xl font-extrabold leading-tight text-slate-900 sm:text-3xl">
              {product.title}
            </h1>

            <div className="mt-2.5 flex flex-wrap items-center gap-4 text-sm text-slate-600">
              <span>By <strong className="text-slate-900">{product.author_name}</strong></span>
              <span className="flex items-center gap-1 font-semibold text-amber-600">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {product.rating_avg || 'New'} ({product.rating_count} reviews)
              </span>
              <span className="text-xs text-slate-500">{product.sales_count} students enrolled</span>
            </div>

            {/* Price Box */}
            <div className="mt-6 rounded-2xl border border-brand-100 bg-gradient-to-r from-brand-50/80 to-skyaccent-50/70 p-5">
              <div className="flex items-baseline gap-3">
                <span className="font-display text-3xl font-extrabold text-slate-900">
                  {formatINR(product.discount_price)}
                </span>
                {product.original_price > product.discount_price && (
                  <span className="text-base font-medium text-slate-400 line-through">
                    {formatINR(product.original_price)}
                  </span>
                )}
                <span className="text-xs font-semibold text-emerald-700">Instant Lifetime Web Reader Access (View Only)</span>
              </div>

              {owned ? (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button type="button" onClick={handleReadOwned} className="btn-primary !px-6 !py-3">
                    <BookOpen className="h-4 w-4" /> Read Full PDF in Web Reader
                  </button>
                  <Link to="/dashboard?tab=library" className="btn-secondary !py-3">
                    Open in My Library
                  </Link>
                </div>
              ) : (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button type="button" onClick={handleBuyNow} className="btn-primary !px-7 !py-3">
                    <Zap className="h-4 w-4" /> Buy Now
                  </button>
                  <button type="button" onClick={() => addToCart(product.id)} className="btn-secondary !px-6 !py-3">
                    <ShoppingCart className="h-4 w-4" /> Add to Cart
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                      isWished
                        ? 'border-rose-200 bg-rose-50 text-rose-600'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-rose-200 hover:text-rose-600'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${isWished ? 'fill-current' : ''}`} />
                    {isWished ? 'Wishlisted' : 'Wishlist'}
                  </button>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-600" /> Razorpay Verified Checkout</span>
                <span className="flex items-center gap-1.5"><Lock className="h-4 w-4 text-brand-600" /> Protected Web-Only Reader (No Public Download)</span>
              </div>
            </div>

            {/* Key Specs Grid */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { icon: Layers, label: 'Pages', val: `${product.num_pages} Pages` },
                { icon: Globe, label: 'Language', val: product.language },
                { icon: BookOpen, label: 'Subject', val: product.subject || 'General' },
                { icon: GraduationCap, label: 'Course / Branch', val: [product.course, product.branch].filter(Boolean).join(' • ') || 'All Courses' },
                { icon: FileText, label: 'Semester', val: product.semester || 'All Semesters' },
                { icon: CheckCircle2, label: 'University / Exam', val: product.university_or_exam || 'Universal Syllabus' },
              ].map((s, i) => (
                <div key={i} className="rounded-xl border border-slate-100 bg-slate-50/90 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                    <s.icon className="h-3.5 w-3.5 text-brand-600" /> {s.label}
                  </p>
                  <p className="mt-1 truncate text-xs font-bold text-slate-900">{s.val}</p>
                </div>
              ))}
            </div>

            {/* Description */}
            <div className="mt-6">
              <h2 className="font-display text-base font-bold text-slate-900">About This Resource</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">{product.description}</p>
            </div>

            {/* Tags & Copyright Report */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
              <div className="flex flex-wrap gap-1.5">
                {(product.tags || []).map((tag) => (
                  <span key={tag} className="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
                    #{tag}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setReportModalOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-rose-600"
              >
                <Flag className="h-3.5 w-3.5" /> Report Copyright / DMCA Issue
              </button>
            </div>
          </div>
        </div>

        {/* CUSTOMER REVIEWS */}
        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="card-surface p-6 lg:col-span-5">
            <h2 className="font-display text-lg font-bold text-slate-900">Write a Student Review</h2>
            <p className="mt-1 text-xs text-slate-500">Share how helpful these notes or E-book were for your exams.</p>

            <form onSubmit={submitReview} className="mt-5 space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700">Your Rating</label>
                <div className="mt-1.5 flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      className="rounded-lg p-1 hover:bg-amber-50"
                    >
                      <Star className={`h-6 w-6 ${n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700">Headline (optional)</label>
                <input
                  type="text"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  placeholder="e.g., Super clear diagrams for semester exams"
                  className="input-field mt-1"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700">Review</label>
                <textarea
                  rows={4}
                  required
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="What did you like about this study material?"
                  className="input-field mt-1"
                />
              </div>

              <button type="submit" disabled={submittingReview} className="btn-primary w-full">
                {submittingReview ? 'Submitting...' : 'Submit Review'}
              </button>
            </form>
          </div>

          <div className="card-surface p-6 lg:col-span-7">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Customer Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="mt-6 text-sm text-slate-500">No reviews yet. Be the first student to review this resource!</p>
            ) : (
              <div className="mt-5 space-y-4">
                {reviews.map((r) => (
                  <div key={r.id} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                          {r.user_name?.[0]?.toUpperCase() || 'S'}
                        </span>
                        <div>
                          <p className="text-xs font-bold text-slate-900">{r.user_name}</p>
                          <div className="flex items-center gap-1.5">
                            <div className="flex text-amber-400">
                              {Array.from({ length: r.rating }).map((_, idx) => (
                                <Star key={idx} className="h-3 w-3 fill-current" />
                              ))}
                            </div>
                            {r.is_verified_purchase && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                Verified Purchase
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {r.created_at ? new Date(r.created_at).toLocaleDateString('en-IN') : ''}
                      </span>
                    </div>
                    {r.title && <p className="mt-2.5 text-xs font-bold text-slate-900">{r.title}</p>}
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* RELATED PRODUCTS */}
        {related.length > 0 && (
          <div className="mt-14">
            <h2 className="font-display text-2xl font-extrabold text-slate-900">Related Study Materials</h2>
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* PDF SAMPLE PREVIEW MODAL */}
      {previewModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">Sample Preview — {product.title}</h3>
                <p className="text-xs text-slate-500">Limited preview pages shown. Purchase full edition to unlock all {product.num_pages} pages.</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModalOpen(false)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div
              className="flex-1 overflow-y-auto bg-slate-100 p-5 select-none"
              onContextMenu={(e) => e.preventDefault()}
            >
              {(product.preview_images || []).length > 0 ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {product.preview_images.map((img) => (
                    <div key={img.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
                      <img src={img.image_url} alt={img.caption || 'Sample page'} draggable={false} className="w-full rounded-xl object-contain pointer-events-none" />
                      {img.caption && <p className="mt-2 text-center text-xs font-semibold text-slate-600">{img.caption}</p>}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-10 text-center text-sm text-slate-500">Sample preview pages are shown in view-only mode.</p>
              )}

              <div className="mt-6 rounded-2xl bg-gradient-to-r from-brand-700 to-skyaccent-500 p-6 text-center text-white">
                <Lock className="mx-auto h-7 w-7 text-skyaccent-200" />
                <p className="mt-2 font-display text-base font-bold">Unlock All {product.num_pages} Pages in Web Reader</p>
                <p className="mt-1 text-xs text-brand-100">One-time payment of {formatINR(product.discount_price)} with lifetime view-only access inside My Library.</p>
                {!owned && (
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewModalOpen(false)
                      handleBuyNow()
                    }}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-brand-700 shadow hover:bg-brand-50"
                  >
                    <Zap className="h-4 w-4" /> Buy Full PDF — {formatINR(product.discount_price)}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* COPYRIGHT / DMCA REPORT MODAL */}
      {reportModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">Report Copyright Infringement</h3>
              <button type="button" onClick={() => setReportModalOpen(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              NoteNest strictly respects intellectual property. Submit a DMCA takedown claim and our compliance team will review immediately.
            </p>
            <form onSubmit={submitCopyrightReport} className="mt-4 space-y-3.5">
              <input
                type="text"
                required
                placeholder="Your Full Name"
                value={reportForm.reporter_name}
                onChange={(e) => setReportForm({ ...reportForm, reporter_name: e.target.value })}
                className="input-field"
              />
              <input
                type="email"
                required
                placeholder="Your Official Email"
                value={reportForm.reporter_email}
                onChange={(e) => setReportForm({ ...reportForm, reporter_email: e.target.value })}
                className="input-field"
              />
              <input
                type="url"
                placeholder="Link to original work / ownership proof (optional)"
                value={reportForm.proof_url}
                onChange={(e) => setReportForm({ ...reportForm, proof_url: e.target.value })}
                className="input-field"
              />
              <textarea
                rows={4}
                required
                placeholder="Describe the copyrighted material and why this listing infringes your rights..."
                value={reportForm.reason}
                onChange={(e) => setReportForm({ ...reportForm, reason: e.target.value })}
                className="input-field"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setReportModalOpen(false)} className="btn-subtle">Cancel</button>
                <button type="submit" className="btn-primary !from-rose-600 !to-rose-500">Submit Takedown Report</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
