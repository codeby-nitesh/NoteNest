import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Store,
  Upload,
  Package,
  TrendingUp,
  Wallet,
  Clock,
  CheckCircle2,
  XCircle,
  Edit3,
  Trash2,
} from 'lucide-react'
import { api, formatINR } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import ProductUploadStudio from '../components/ProductUploadStudio'

export default function SellerDashboardPage() {
  const navigate = useNavigate()
  const { user, loading, refreshUser } = useAuth()
  const { pushToast } = useToast()

  const [data, setData] = useState(null)
  const [tab, setTab] = useState('overview')
  const [editingProduct, setEditingProduct] = useState(null)

  // Seller application / profile form
  const [applyForm, setApplyForm] = useState({
    store_name: '',
    headline: '',
    bio: '',
    university_or_org: '',
    upi_id: '',
    bank_account_info: '',
  })

  // Withdrawal form
  const [withdrawForm, setWithdrawForm] = useState({ amount: '', payout_method: 'UPI', payout_details: '' })

  const loadDashboard = () => {
    if (!user) return
    api
      .get('/api/seller/dashboard')
      .then((r) => {
        setData(r.data)
        if (r.data.seller_profile) {
          const sp = r.data.seller_profile
          setApplyForm({
            store_name: sp.store_name || '',
            headline: sp.headline || '',
            bio: sp.bio || '',
            university_or_org: sp.university_or_org || '',
            upi_id: sp.upi_id || '',
            bank_account_info: sp.bank_account_info || '',
          })
          setWithdrawForm((prev) => ({ ...prev, payout_details: prev.payout_details || sp.upi_id || '' }))
        }
      })
      .catch(() => {})
  }

  useEffect(() => {
    if (user) loadDashboard()
  }, [user])

  const submitApplication = async (e) => {
    e.preventDefault()
    try {
      const res = await api.post('/api/seller/apply', applyForm)
      pushToast(res.data.message)
      await refreshUser()
      loadDashboard()
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Application failed.', 'error')
    }
  }

  const submitWithdrawal = async (e) => {
    e.preventDefault()
    try {
      const res = await api.post('/api/seller/withdrawals', {
        amount: Number(withdrawForm.amount),
        payout_method: withdrawForm.payout_method,
        payout_details: withdrawForm.payout_details,
      })
      pushToast(res.data.message)
      setWithdrawForm({ amount: '', payout_method: 'UPI', payout_details: applyForm.upi_id || '' })
      loadDashboard()
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Withdrawal request failed.', 'error')
    }
  }

  const deleteProduct = async (id) => {
    if (!window.confirm('Delete this product permanently?')) return
    try {
      await api.delete(`/api/seller/products/${id}`)
      pushToast('Product deleted.', 'info')
      loadDashboard()
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Delete failed.', 'error')
    }
  }

  if (loading) return null

  if (!user) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <div className="card-surface p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-700 to-skyaccent-500 text-white shadow-lg">
            <Store className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-extrabold text-slate-900">Earn Money Selling Your Notes & E-Books</h1>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
            Turn your neat handwritten college notes, exam guides, and self-authored E-books into passive income. Earn 85% royalty on every verified purchase!
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/register" className="btn-primary !px-6 !py-3">Create Student Account</Link>
            <Link to="/login?redirect=/seller" className="btn-secondary !px-6 !py-3">Sign In as Seller</Link>
          </div>
        </div>
      </div>
    )
  }

  const sp = data?.seller_profile

  // Not applied yet OR rejected -> show application form
  if (!data?.applied || sp?.status === 'pending' || sp?.status === 'rejected' || sp?.status === 'suspended') {
    return (
      <div className="min-h-screen bg-slate-50/70 py-12">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          {sp?.status === 'pending' && (
            <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
              <Clock className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
              <div>
                <h2 className="font-display text-base font-bold">Seller Application Under Admin Review</h2>
                <p className="mt-1 text-xs leading-relaxed">
                  Your store <strong>{sp.store_name}</strong> is awaiting approval from a NoteNest Administrator. Once approved, you’ll unlock product uploads, the handwritten image-to-PDF combiner, and payout requests.
                </p>
              </div>
            </div>
          )}

          {sp?.status === 'rejected' && (
            <div className="mb-6 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-rose-900">
              <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-rose-600" />
              <div>
                <h2 className="font-display text-base font-bold">Application Needs Revision</h2>
                <p className="mt-1 text-xs">{sp.admin_note || 'Please update your profile details and resubmit for approval.'}</p>
              </div>
            </div>
          )}

          <div className="card-surface p-8">
            <h1 className="font-display text-2xl font-extrabold text-slate-900">
              {data?.applied ? 'Update Your Seller Application' : 'Apply to Become a NoteNest Seller'}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Admin approval is required before publishing E-books or Handwritten Notes. Keep 85% of every sale!
            </p>

            <form onSubmit={submitApplication} className="mt-6 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Creator / Store Name *</label>
                  <input type="text" required value={applyForm.store_name} onChange={(e) => setApplyForm({ ...applyForm, store_name: e.target.value })} placeholder="e.g., Aarav's CS Topper Notes" className="input-field mt-1" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">University / College / Qualification</label>
                  <input type="text" value={applyForm.university_or_org} onChange={(e) => setApplyForm({ ...applyForm, university_or_org: e.target.value })} placeholder="e.g., B.Tech CSE, NIT / GATE AIR 300" className="input-field mt-1" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Headline</label>
                <input type="text" value={applyForm.headline} onChange={(e) => setApplyForm({ ...applyForm, headline: e.target.value })} placeholder="Neat color-coded engineering notes & exam cheat sheets" className="input-field mt-1" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">About Your Study Materials</label>
                <textarea rows={3} value={applyForm.bio} onChange={(e) => setApplyForm({ ...applyForm, bio: e.target.value })} placeholder="Tell admins what subjects you create notes for..." className="input-field mt-1" />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700">UPI ID (for Payouts)</label>
                  <input type="text" value={applyForm.upi_id} onChange={(e) => setApplyForm({ ...applyForm, upi_id: e.target.value })} placeholder="yourname@okaxis" className="input-field mt-1" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Bank Account Details (optional)</label>
                  <input type="text" value={applyForm.bank_account_info} onChange={(e) => setApplyForm({ ...applyForm, bank_account_info: e.target.value })} placeholder="Bank Name / IFSC / Account" className="input-field mt-1" />
                </div>
              </div>
              <button type="submit" className="btn-primary !px-6 !py-3">
                {data?.applied ? 'Update Application' : 'Submit Seller Application'}
              </button>
            </form>
          </div>
        </div>
      </div>
    )
  }

  // APPROVED SELLER DASHBOARD
  const stats = data.stats || {}
  return (
    <div className="min-h-screen bg-slate-50/70 py-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="badge-pill bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> Approved NoteNest Seller
            </span>
            <h1 className="mt-1 font-display text-3xl font-extrabold text-slate-900">{sp.store_name}</h1>
            <p className="text-xs text-slate-500">{sp.headline || sp.university_or_org}</p>
          </div>

          <div className="flex flex-wrap gap-2">
            {[
              ['overview', 'Overview & Sales', TrendingUp],
              ['upload', 'Upload Product', Upload],
              ['products', 'My Products', Package],
              ['payouts', 'Earnings & Withdrawals', Wallet],
              ['profile', 'Store Profile', Store],
            ].map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id)
                  if (id !== 'upload') setEditingProduct(null)
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  tab === id ? 'bg-brand-700 text-white shadow' : 'border border-slate-200 bg-white text-slate-700 hover:bg-brand-50'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: 'Published Products', value: stats.published_products || 0, sub: `${stats.total_products || 0} total` },
            { label: 'Total Sales', value: stats.total_sales_count || 0, sub: formatINR(stats.total_gross_sales || 0) + ' gross' },
            { label: 'Total Earnings (85%)', value: formatINR(stats.total_earnings || 0), sub: 'Lifetime creator royalty' },
            { label: 'Available to Withdraw', value: formatINR(stats.available_balance || 0), sub: 'Instant UPI / Bank' },
          ].map((k, idx) => (
            <div key={idx} className="card-surface p-5">
              <p className="text-xs font-medium text-slate-500">{k.label}</p>
              <p className="mt-2 font-display text-2xl font-extrabold text-slate-900">{k.value}</p>
              <p className="mt-1 text-[11px] font-semibold text-brand-600">{k.sub}</p>
            </div>
          ))}
        </div>

        <div className="mt-8">
          {tab === 'overview' && (
            <div className="card-surface p-6">
              <h2 className="font-display text-lg font-bold text-slate-900">Recent Product Sales & Orders</h2>
              {(data.recent_sales || []).length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No sales yet. Upload high-demand semester notes to start earning!</p>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 text-slate-500">
                      <tr>
                        <th className="py-2.5 pr-4">Order</th>
                        <th className="py-2.5 pr-4">Product</th>
                        <th className="py-2.5 pr-4">Buyer</th>
                        <th className="py-2.5 pr-4">Sale Price</th>
                        <th className="py-2.5 pr-4">Your Earning</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.recent_sales.map((s, idx) => (
                        <tr key={idx}>
                          <td className="py-3 pr-4 font-mono font-semibold text-brand-700">{s.order_number}</td>
                          <td className="py-3 pr-4 font-semibold text-slate-800">{s.product_title}</td>
                          <td className="py-3 pr-4 text-slate-600">{s.buyer_name}</td>
                          <td className="py-3 pr-4">{formatINR(s.price_paid)}</td>
                          <td className="py-3 pr-4 font-bold text-emerald-700">+{formatINR(s.seller_earning)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'upload' && (
            <ProductUploadStudio
              mode="seller"
              initialProduct={editingProduct}
              onSaved={() => {
                setEditingProduct(null)
                setTab('products')
                loadDashboard()
              }}
              onCancel={editingProduct ? () => { setEditingProduct(null); setTab('products') } : null}
            />
          )}

          {tab === 'products' && (
            <div className="card-surface p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-slate-900">Your Uploaded Products ({(data.products || []).length})</h2>
                <button type="button" onClick={() => { setEditingProduct(null); setTab('upload') }} className="btn-primary !py-2 !text-xs">
                  <Upload className="h-3.5 w-3.5" /> Upload New
                </button>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-4">Resource</th>
                      <th className="py-2.5 pr-4">Type</th>
                      <th className="py-2.5 pr-4">Price</th>
                      <th className="py-2.5 pr-4">Sales</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data.products || []).map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-4 font-semibold text-slate-900">{p.title}</td>
                        <td className="py-3 pr-4">{p.product_type === 'handwritten_notes' ? 'Handwritten Notes' : 'E-Book'}</td>
                        <td className="py-3 pr-4 font-bold">{formatINR(p.discount_price)}</td>
                        <td className="py-3 pr-4">{p.sales_count}</td>
                        <td className="py-3 pr-4">
                          <span className={`badge-pill uppercase ${p.status === 'published' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                            {p.status}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => { setEditingProduct(p); setTab('upload') }}
                            className="mr-2 rounded-lg p-1.5 text-brand-700 hover:bg-brand-50"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteProduct(p.id)}
                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'payouts' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="card-surface p-6 lg:col-span-5">
                <h2 className="font-display text-lg font-bold text-slate-900">Request Withdrawal</h2>
                <p className="mt-1 text-xs text-slate-500">Available balance: <strong className="text-emerald-700">{formatINR(stats.available_balance || 0)}</strong></p>
                <form onSubmit={submitWithdrawal} className="mt-4 space-y-3.5">
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Amount (₹)</label>
                    <input type="number" min="1" step="1" required value={withdrawForm.amount} onChange={(e) => setWithdrawForm({ ...withdrawForm, amount: e.target.value })} placeholder="500" className="input-field mt-1" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Payout Method</label>
                    <select value={withdrawForm.payout_method} onChange={(e) => setWithdrawForm({ ...withdrawForm, payout_method: e.target.value })} className="input-field mt-1">
                      <option value="UPI">UPI Transfer</option>
                      <option value="Bank Transfer">Bank IMPS / NEFT</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">UPI ID / Bank Account</label>
                    <input type="text" required value={withdrawForm.payout_details} onChange={(e) => setWithdrawForm({ ...withdrawForm, payout_details: e.target.value })} placeholder="yourname@okicici" className="input-field mt-1" />
                  </div>
                  <button type="submit" className="btn-primary w-full">Submit Payout Request</button>
                </form>
              </div>

              <div className="card-surface p-6 lg:col-span-7">
                <h2 className="font-display text-lg font-bold text-slate-900">Withdrawal History</h2>
                {(data.withdrawals || []).length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">No withdrawal requests yet.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {data.withdrawals.map((w) => (
                      <div key={w.id} className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 p-4 text-xs">
                        <div>
                          <p className="font-display text-base font-extrabold text-slate-900">{formatINR(w.amount)}</p>
                          <p className="text-slate-500">{w.payout_method} • {w.payout_details}</p>
                        </div>
                        <span className={`badge-pill uppercase ${w.status === 'paid' ? 'bg-emerald-100 text-emerald-700' : w.status === 'rejected' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}`}>
                          {w.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'profile' && (
            <div className="card-surface max-w-2xl p-6">
              <h2 className="font-display text-lg font-bold text-slate-900">Seller Profile Settings</h2>
              <form onSubmit={submitApplication} className="mt-4 space-y-4">
                <input type="text" required value={applyForm.store_name} onChange={(e) => setApplyForm({ ...applyForm, store_name: e.target.value })} placeholder="Store Name" className="input-field" />
                <input type="text" value={applyForm.headline} onChange={(e) => setApplyForm({ ...applyForm, headline: e.target.value })} placeholder="Headline" className="input-field" />
                <input type="text" value={applyForm.university_or_org} onChange={(e) => setApplyForm({ ...applyForm, university_or_org: e.target.value })} placeholder="University / Organization" className="input-field" />
                <input type="text" value={applyForm.upi_id} onChange={(e) => setApplyForm({ ...applyForm, upi_id: e.target.value })} placeholder="UPI ID" className="input-field" />
                <textarea rows={3} value={applyForm.bio} onChange={(e) => setApplyForm({ ...applyForm, bio: e.target.value })} placeholder="Bio" className="input-field" />
                <button type="submit" className="btn-primary">Update Seller Profile</button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
