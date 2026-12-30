import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { X, Trash2, ShoppingBag, ArrowRight } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { formatINR } from '../api/client'

export default function CartDrawer() {
  const navigate = useNavigate()
  const { cart, drawerOpen, setDrawerOpen, removeFromCart } = useCart()

  if (!drawerOpen) return null

  return (
    <div className="fixed inset-0 z-[90] flex justify-end">
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
      <div className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-brand-700" />
            <h3 className="font-display text-base font-bold text-slate-900">Your Cart ({cart.count})</h3>
          </div>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {cart.items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                <ShoppingBag className="h-8 w-8" />
              </div>
              <p className="mt-4 font-display text-base font-bold text-slate-800">Your cart is empty</p>
              <p className="mt-1 text-xs text-slate-500">Explore E-books and handwritten topper notes to start learning smarter.</p>
              <Link
                to="/ebooks"
                onClick={() => setDrawerOpen(false)}
                className="btn-primary mt-5"
              >
                Explore Marketplace
              </Link>
            </div>
          ) : (
            <div className="space-y-3.5">
              {cart.items.map(({ product }) => (
                <div key={product.id} className="flex gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
                  <img
                    src={product.cover_image_url}
                    alt={product.title}
                    className="h-20 w-16 shrink-0 rounded-xl object-cover shadow-sm"
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/product/${product.slug}`}
                      onClick={() => setDrawerOpen(false)}
                      className="line-clamp-2 text-xs font-bold text-slate-900 hover:text-brand-700"
                    >
                      {product.title}
                    </Link>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {product.product_type === 'handwritten_notes' ? 'Handwritten Notes' : 'E-Book'} • {product.num_pages} pgs
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-brand-700">
                        {formatINR(product.discount_price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeFromCart(product.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cart.items.length > 0 && (
          <div className="border-t border-slate-100 bg-slate-50/80 p-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-display text-lg font-extrabold text-slate-900">{formatINR(cart.subtotal)}</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Apply student coupons (WELCOME15, STUDENT50) at checkout.</p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false)
                  navigate('/cart')
                }}
                className="btn-secondary"
              >
                View Cart
              </button>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false)
                  navigate('/checkout')
                }}
                className="btn-primary"
              >
                Checkout <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
