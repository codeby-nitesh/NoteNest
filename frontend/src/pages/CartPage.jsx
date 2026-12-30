import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ShoppingBag, Trash2, Tag, ArrowRight, CheckCircle2 } from 'lucide-react'
import { api, formatINR } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'

export default function CartPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { cart, refreshCart, removeFromCart } = useCart()
  const { pushToast } = useToast()
  const [couponInput, setCouponInput] = useState('')
  const [activeCoupons, setActiveCoupons] = useState([])

  useEffect(() => {
    api.get('/api/coupons/active').then((r) => setActiveCoupons(r.data.coupons || [])).catch(() => {})
  }, [])

  const applyCoupon = async (codeOverride) => {
    const code = (codeOverride ?? couponInput).trim().toUpperCase()
    if (!code) return
    try {
      await api.post('/api/cart/apply-coupon', { code })
      await refreshCart(code)
      setCouponInput(code)
      pushToast(`Coupon ${code} applied!`)
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Invalid coupon.', 'error')
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <ShoppingBag className="mx-auto h-12 w-12 text-brand-500" />
        <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">Sign in to view your cart</h1>
        <p className="mt-2 text-sm text-slate-500">Your digital study items and purchased PDFs sync across all your devices.</p>
        <Link to="/login?redirect=/cart" className="btn-primary mt-6">Login to NoteNest</Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50/70 py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <h1 className="font-display text-3xl font-extrabold text-slate-900">Shopping Cart ({cart.count})</h1>

        {cart.items.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-dashed border-slate-300 bg-white p-14 text-center">
            <ShoppingBag className="mx-auto h-12 w-12 text-slate-300" />
            <h2 className="mt-4 font-display text-lg font-bold text-slate-800">Your cart is currently empty</h2>
            <p className="mt-1 text-sm text-slate-500">Discover top-rated E-books and handwritten notes to ace your exams.</p>
            <div className="mt-6 flex justify-center gap-3">
              <Link to="/ebooks" className="btn-primary">Explore E-Books</Link>
              <Link to="/notes" className="btn-secondary">Handwritten Notes</Link>
            </div>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Cart Items */}
            <div className="space-y-4 lg:col-span-8">
              {cart.items.map(({ product }) => (
                <div key={product.id} className="card-surface flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                  <img
                    src={product.cover_image_url}
                    alt={product.title}
                    className="h-28 w-22 rounded-xl object-cover shadow-sm"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="badge-pill bg-brand-50 text-brand-700">
                      {product.product_type === 'handwritten_notes' ? 'Handwritten Notes' : 'E-Book'}
                    </span>
                    <Link to={`/product/${product.slug}`} className="mt-1 block font-display text-base font-bold text-slate-900 hover:text-brand-700">
                      {product.title}
                    </Link>
                    <p className="text-xs text-slate-500">By {product.author_name} • {product.num_pages} pages • {product.language}</p>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                    <div className="text-right">
                      <p className="font-display text-lg font-extrabold text-slate-900">{formatINR(product.discount_price)}</p>
                      {product.original_price > product.discount_price && (
                        <p className="text-xs text-slate-400 line-through">{formatINR(product.original_price)}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(product.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Order Summary */}
            <div className="lg:col-span-4">
              <div className="card-surface sticky top-28 p-6">
                <h2 className="font-display text-lg font-bold text-slate-900">Order Summary</h2>

                {/* Coupon */}
                <div className="mt-4">
                  <label className="text-xs font-semibold text-slate-700">Have a student coupon?</label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="WELCOME15"
                      className="input-field uppercase"
                    />
                    <button type="button" onClick={() => applyCoupon()} className="btn-secondary shrink-0">
                      Apply
                    </button>
                  </div>
                  {cart.coupon_code && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" /> Applied: {cart.coupon_code} (-{formatINR(cart.discount_amount)})
                    </p>
                  )}
                  {activeCoupons.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {activeCoupons.map((c) => (
                        <button
                          key={c.code}
                          type="button"
                          onClick={() => applyCoupon(c.code)}
                          className="inline-flex items-center gap-1 rounded-lg border border-dashed border-brand-300 bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700 hover:bg-brand-100"
                        >
                          <Tag className="h-3 w-3" /> {c.code}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatINR(cart.subtotal)}</span>
                  </div>
                  {cart.discount_amount > 0 && (
                    <div className="flex justify-between font-semibold text-emerald-600">
                      <span>Coupon Discount</span>
                      <span>-{formatINR(cart.discount_amount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>Digital Delivery</span>
                    <span className="font-semibold text-emerald-600">FREE (Instant PDF)</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-3 font-display text-lg font-extrabold text-slate-900">
                    <span>Total Payable</span>
                    <span>{formatINR(cart.total_amount)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate(`/checkout${cart.coupon_code ? `?coupon=${cart.coupon_code}` : ''}`)}
                  className="btn-primary mt-6 w-full !py-3"
                >
                  Proceed to Secure Checkout <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
