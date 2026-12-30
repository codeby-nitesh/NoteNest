import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Star, ShoppingCart, Heart, FileText, BookOpen, Eye, Zap } from 'lucide-react'
import { formatINR } from '../api/client'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'

export default function ProductCard({ product }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { addToCart, toggleWishlist, wishlistIds } = useCart()
  const isWished = wishlistIds.has(product.id)
  const isNotes = product.product_type === 'handwritten_notes'

  const handleBuyNow = async (e) => {
    e.preventDefault()
    if (!user) {
      navigate(`/login?redirect=/product/${product.slug}`)
      return
    }
    const ok = await addToCart(product.id, false)
    if (ok) navigate('/checkout')
  }

  return (
    <div className="group card-surface flex flex-col overflow-hidden hover:-translate-y-1 hover:shadow-card-hover">
      {/* Cover Image */}
      <Link to={`/product/${product.slug}`} className="relative block aspect-[4/3] overflow-hidden bg-gradient-to-br from-brand-50 to-skyaccent-50">
        <img
          src={product.cover_image_url}
          alt={product.title}
          loading="lazy"
          className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
        />
        {/* Badges */}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span
            className={`badge-pill shadow-sm backdrop-blur-md ${
              isNotes ? 'bg-skyaccent-600/95 text-white' : 'bg-brand-700/95 text-white'
            }`}
          >
            {isNotes ? <FileText className="h-3 w-3" /> : <BookOpen className="h-3 w-3" />}
            {isNotes ? 'Handwritten Notes' : 'E-Book'}
          </span>
          {product.discount_percent > 0 && (
            <span className="badge-pill bg-emerald-500 text-white shadow-sm">
              {product.discount_percent}% OFF
            </span>
          )}
        </div>

        {/* Wishlist button */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault()
            toggleWishlist(product.id)
          }}
          aria-label="Toggle wishlist"
          className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition ${
            isWished
              ? 'border-rose-200 bg-rose-500 text-white'
              : 'border-white/70 bg-white/85 text-slate-600 hover:bg-white hover:text-rose-500'
          }`}
        >
          <Heart className={`h-4 w-4 ${isWished ? 'fill-current' : ''}`} />
        </button>

        {/* Bottom quick meta pill */}
        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-semibold">
          <span className="rounded-lg bg-slate-900/75 px-2.5 py-1 text-white backdrop-blur-sm">
            {product.num_pages} Pages • {product.language}
          </span>
          {product.rating_avg > 0 && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/95 px-2 py-1 text-slate-800 shadow-sm">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {product.rating_avg}
            </span>
          )}
        </div>
      </Link>

      {/* Body */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-brand-700">
          <span className="truncate">{product.category_name}</span>
          {product.course && (
            <span className="shrink-0 rounded-md bg-brand-50 px-2 py-0.5 text-[11px] text-brand-700">
              {product.course}
            </span>
          )}
        </div>

        <Link
          to={`/product/${product.slug}`}
          className="mt-1.5 line-clamp-2 font-display text-[15px] font-bold leading-snug text-slate-900 transition group-hover:text-brand-700"
        >
          {product.title}
        </Link>

        <p className="mt-1 text-xs font-medium text-slate-500">By {product.author_name}</p>

        {/* Handwritten notes extra academic chips */}
        {isNotes && (product.subject || product.semester || product.university_or_exam) && (
          <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-slate-600">
            {product.subject && <span className="rounded-md bg-skyaccent-50 px-2 py-0.5 font-medium text-skyaccent-700">{product.subject}</span>}
            {product.semester && <span className="rounded-md bg-slate-100 px-2 py-0.5">{product.semester}</span>}
            {product.university_or_exam && (
              <span className="truncate max-w-[140px] rounded-md bg-slate-100 px-2 py-0.5">{product.university_or_exam}</span>
            )}
          </div>
        )}

        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
          {product.short_description || product.description}
        </p>

        {/* Price Row */}
        <div className="mt-auto pt-4">
          <div className="flex items-baseline justify-between">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-lg font-extrabold text-slate-900">
                {formatINR(product.discount_price)}
              </span>
              {product.original_price > product.discount_price && (
                <span className="text-xs font-medium text-slate-400 line-through">
                  {formatINR(product.original_price)}
                </span>
              )}
            </div>
            <Link
              to={`/product/${product.slug}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-800"
            >
              <Eye className="h-3.5 w-3.5" /> Details
            </Link>
          </div>

          {/* Action buttons */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => addToCart(product.id)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50/70 px-3 py-2 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
            >
              <ShoppingCart className="h-3.5 w-3.5" /> Add to Cart
            </button>
            <button
              type="button"
              onClick={handleBuyNow}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-700 to-skyaccent-500 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-110"
            >
              <Zap className="h-3.5 w-3.5" /> Buy Now
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
