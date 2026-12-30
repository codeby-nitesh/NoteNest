import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Upload,
  Package,
  Users,
  Inbox,
  ShoppingBag,
  Star,
  Flag,
  Tag,
  BarChart3,
  LogOut,
  ShieldCheck,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  BookOpen,
  FileText,
  IndianRupee,
  X,
} from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import { adminApi, formatINR } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import ProductUploadStudio from '../components/ProductUploadStudio'

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview & Analytics', icon: LayoutDashboard },
  { id: 'submissions', label: 'Submitted PDFs', icon: Inbox },
  { id: 'upload', label: 'Upload New Product', icon: Upload },
  { id: 'products', label: 'Manage Products', icon: Package },
  { id: 'orders', label: 'Orders & Payments', icon: ShoppingBag },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'reviews', label: 'Reviews', icon: Star },
  { id: 'copyright', label: 'Copyright / DMCA', icon: Flag },
  { id: 'coupons', label: 'Coupons', icon: Tag },
]

export default function AdminDashboardPage() {
  const navigate = useNavigate()
  const { admin, loading, logoutAdmin } = useAuth()
  const { pushToast } = useToast()

  const [tab, setTab] = useState('overview')
  const [overview, setOverview] = useState(null)
  const [products, setProducts] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [previewPdfModal, setPreviewPdfModal] = useState(null)
  const [customers, setCustomers] = useState([])
  const [ordersData, setOrdersData] = useState({ orders: [], payments: [] })
  const [reviews, setReviews] = useState([])
  const [reports, setReports] = useState([])
  const [coupons, setCoupons] = useState([])
  const [editingProduct, setEditingProduct] = useState(null)
  const [productSearch, setProductSearch] = useState('')
  const [productTypeFilter, setProductTypeFilter] = useState('')
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    description: '',
    discount_type: 'percent',
    discount_value: 10,
    min_order_amount: 99,
  })

  useEffect(() => {
    if (!loading && !admin) {
      navigate('/admin/login')
    }
  }, [loading, admin, navigate])

  const loadOverview = () => adminApi.get('/api/admin/overview').then((r) => setOverview(r.data)).catch(() => {})
  const loadProducts = () =>
    adminApi
      .get('/api/admin/products', { params: { search: productSearch || undefined, product_type: productTypeFilter || undefined } })
      .then((r) => setProducts(r.data.products || []))
      .catch(() => {})
  const loadSubmissions = () => adminApi.get('/api/admin/submissions').then((r) => setSubmissions(r.data.submissions || [])).catch(() => {})
  const loadCustomers = () => adminApi.get('/api/admin/customers').then((r) => setCustomers(r.data.customers || [])).catch(() => {})
  const loadOrders = () => adminApi.get('/api/admin/orders').then((r) => setOrdersData(r.data)).catch(() => {})
  const loadReviews = () => adminApi.get('/api/admin/reviews').then((r) => setReviews(r.data.reviews || [])).catch(() => {})
  const loadReports = () => adminApi.get('/api/admin/copyright-reports').then((r) => setReports(r.data.reports || [])).catch(() => {})
  const loadCoupons = () => adminApi.get('/api/admin/coupons').then((r) => setCoupons(r.data.coupons || [])).catch(() => {})

  useEffect(() => {
    if (!admin) return
    if (tab === 'overview') loadOverview()
    if (tab === 'submissions') loadSubmissions()
    if (tab === 'products') loadProducts()
    if (tab === 'customers') loadCustomers()
    if (tab === 'orders') loadOrders()
    if (tab === 'reviews') loadReviews()
    if (tab === 'copyright') loadReports()
    if (tab === 'coupons') loadCoupons()
  }, [admin, tab, productSearch, productTypeFilter])

  const toggleProductStatus = async (p) => {
    const next = p.status === 'published' ? 'draft' : 'published'
    try {
      await adminApi.patch(`/api/admin/products/${p.id}/status`, null, { params: { status: next } })
      pushToast(`Product marked as ${next}.`)
      loadProducts()
      loadOverview()
    } catch {
      pushToast('Status update failed.', 'error')
    }
  }

  const deleteProduct = async (id) => {
    if (!window.confirm('Permanently delete this product?')) return
    try {
      await adminApi.delete(`/api/admin/products/${id}`)
      pushToast('Product deleted.', 'info')
      loadProducts()
      loadOverview()
    } catch {
      pushToast('Delete failed.', 'error')
    }
  }

  const toggleCustomer = async (id) => {
    try {
      const res = await adminApi.patch(`/api/admin/customers/${id}/toggle-active`)
      pushToast(res.data.message)
      loadCustomers()
    } catch {
      pushToast('Action failed.', 'error')
    }
  }

  const openAdminPdfPreview = async (item) => {
    try {
      const res = await adminApi.get(`/api/admin/submissions/${item.id}/preview-pdf`, { responseType: 'blob' })
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
      setPreviewPdfModal({ item, url })
    } catch {
      pushToast('Could not load PDF preview.', 'error')
    }
  }

  const closeAdminPdfPreview = () => {
    if (previewPdfModal?.url) URL.revokeObjectURL(previewPdfModal.url)
    setPreviewPdfModal(null)
  }

  const approveSubmission = async (item) => {
    try {
      const res = await adminApi.post(`/api/admin/submissions/${item.id}/approve`)
      pushToast(res.data.message)
      loadSubmissions()
      loadOverview()
      loadProducts()
    } catch {
      pushToast('Approval failed.', 'error')
    }
  }

  const rejectSubmission = async (item, remove = false) => {
    if (remove && !window.confirm(`Reject and permanently delete '${item.title}'?`)) return
    try {
      const res = await adminApi.post(`/api/admin/submissions/${item.id}/reject`, null, {
        params: { delete_submission: remove },
      })
      pushToast(res.data.message, 'info')
      loadSubmissions()
      loadOverview()
    } catch {
      pushToast('Reject failed.', 'error')
    }
  }

  const handleCopyright = async (id, status) => {
    try {
      const res = await adminApi.patch(`/api/admin/copyright-reports/${id}`, { status })
      pushToast(res.data.message)
      loadReports()
      loadProducts()
    } catch {
      pushToast('Action failed.', 'error')
    }
  }

  const verifyOrderPayment = async (order) => {
    try {
      const res = await adminApi.post(`/api/admin/orders/${order.id}/verify-payment`, {
        payment_reference: order.razorpay_payment_id || '',
        note: 'Verified in razorpay.me/@niteshprajapati dashboard',
      })
      pushToast(res.data.message)
      loadOrders()
      loadOverview()
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Verification failed.', 'error')
    }
  }

  const rejectOrderPayment = async (order) => {
    if (!window.confirm(`Mark order ${order.order_number} as failed/unpaid?`)) return
    try {
      const res = await adminApi.post(`/api/admin/orders/${order.id}/reject-payment`, {
        note: 'Payment not received in Razorpay dashboard',
      })
      pushToast(res.data.message, 'info')
      loadOrders()
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Action failed.', 'error')
    }
  }

  const createCoupon = async (e) => {
    e.preventDefault()
    try {
      await adminApi.post('/api/admin/coupons', {
        ...newCoupon,
        discount_value: Number(newCoupon.discount_value),
        min_order_amount: Number(newCoupon.min_order_amount),
      })
      pushToast('Coupon created!')
      setNewCoupon({ code: '', description: '', discount_type: 'percent', discount_value: 10, min_order_amount: 99 })
      loadCoupons()
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Failed to create coupon.', 'error')
    }
  }

  if (loading || !admin) return null
  const stats = overview?.stats || {}

  return (
    <div className="flex min-h-screen bg-slate-100">
      {/* Dark Admin Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-slate-950 text-slate-300 lg:flex">
        <div className="flex items-center gap-2.5 border-b border-slate-800 px-5 py-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-skyaccent-500 text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-base font-extrabold text-white">NoteNest Admin</p>
            <p className="text-[11px] text-skyaccent-400">Control Center</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id)
                if (item.id !== 'upload') setEditingProduct(null)
              }}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                tab === item.id
                  ? 'bg-gradient-to-r from-brand-700 to-skyaccent-600 text-white shadow'
                  : 'text-slate-400 hover:bg-slate-900 hover:text-white'
              }`}
            >
              <item.icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="border-t border-slate-800 p-4">
          <Link to="/" className="mb-2 block rounded-xl bg-slate-900 px-3 py-2 text-center text-xs font-semibold text-slate-300 hover:text-white">
            View Live Storefront →
          </Link>
          <button
            type="button"
            onClick={() => {
              logoutAdmin()
              navigate('/admin/login')
            }}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-950/70 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-900"
          >
            <LogOut className="h-4 w-4" /> Logout Admin
          </button>
        </div>
      </aside>

      {/* Main Panel */}
      <div className="flex-1 overflow-x-hidden">
        {/* Top Mobile/Desktop Header */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h1 className="font-display text-xl font-extrabold text-slate-900">
              {NAV_ITEMS.find((n) => n.id === tab)?.label || 'Admin Dashboard'}
            </h1>
            <p className="text-xs text-slate-500">Signed in securely as {admin.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setEditingProduct(null); setTab('upload') }}
              className="btn-primary !py-2 !text-xs"
            >
              <Upload className="h-3.5 w-3.5" /> Upload Product
            </button>
          </div>
          {/* Mobile Tab Bar */}
          <div className="flex w-full gap-1.5 overflow-x-auto pb-1 lg:hidden">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  tab === item.id ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>

        <div className="p-6">
          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              {/* 6 Required Primary KPI Cards */}
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
                {[
                  { label: 'Total Products', value: stats.total_products ?? 0, icon: Package, color: 'text-brand-700 bg-brand-100' },
                  { label: 'Total E-Books', value: stats.total_ebooks ?? 0, icon: BookOpen, color: 'text-indigo-700 bg-indigo-100' },
                  { label: 'Handwritten Notes', value: stats.total_handwritten_notes ?? 0, icon: FileText, color: 'text-skyaccent-700 bg-skyaccent-100' },
                  { label: 'Total Customers', value: stats.total_customers ?? 0, icon: Users, color: 'text-violet-700 bg-violet-100' },
                  { label: 'Total Orders', value: stats.total_orders ?? 0, icon: ShoppingBag, color: 'text-amber-700 bg-amber-100' },
                  { label: 'Total Revenue', value: formatINR(stats.total_revenue ?? 0), icon: IndianRupee, color: 'text-emerald-700 bg-emerald-100' },
                ].map((k, idx) => (
                  <div key={idx} className="card-surface p-4">
                    <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${k.color}`}>
                      <k.icon className="h-4.5 w-4.5" />
                    </div>
                    <p className="mt-3 text-xs font-medium text-slate-500">{k.label}</p>
                    <p className="mt-1 font-display text-xl font-extrabold text-slate-900">{k.value}</p>
                  </div>
                ))}
              </div>

              {/* Alerts strip if pending submitted PDFs or open copyright reports */}
              {(stats.pending_submissions > 0 || stats.open_copyright_reports > 0) && (
                <div className="flex flex-wrap gap-3">
                  {stats.pending_submissions > 0 && (
                    <button onClick={() => setTab('submissions')} className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-800 hover:bg-amber-100">
                      📥 {stats.pending_submissions} User-Posted PDF(s) Awaiting Review — Inspect & Approve
                    </button>
                  )}
                  {stats.open_copyright_reports > 0 && (
                    <button onClick={() => setTab('copyright')} className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-800 hover:bg-rose-100">
                      🚩 {stats.open_copyright_reports} Open Copyright Report(s)
                    </button>
                  )}
                </div>
              )}

              {/* Charts */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="card-surface p-5">
                  <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-900">
                    <BarChart3 className="h-4 w-4 text-brand-600" /> Revenue by Category (₹)
                  </h2>
                  <div className="mt-4 h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={overview?.category_revenue || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v) => formatINR(v)} />
                        <Bar dataKey="revenue" fill="#7c3aed" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="card-surface p-5">
                  <h2 className="font-display text-base font-bold text-slate-900">Recent Verified Orders</h2>
                  <div className="mt-4 space-y-2.5">
                    {(overview?.recent_orders || []).map((o) => (
                      <div key={o.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-2.5 text-xs">
                        <div>
                          <p className="font-mono font-bold text-brand-700">{o.order_number}</p>
                          <p className="text-slate-500">{o.customer_name} • {o.items.length} item(s)</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-slate-900">{formatINR(o.total_amount)}</p>
                          <span className={`text-[10px] font-bold uppercase ${o.status === 'paid' ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {o.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* UPLOAD / EDIT PRODUCT */}
          {tab === 'upload' && (
            <ProductUploadStudio
              mode="admin"
              initialProduct={editingProduct}
              onSaved={() => {
                setEditingProduct(null)
                setTab('products')
                loadProducts()
                loadOverview()
              }}
              onCancel={editingProduct ? () => { setEditingProduct(null); setTab('products') } : null}
            />
          )}

          {/* MANAGE PRODUCTS */}
          {tab === 'products' && (
            <div className="card-surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Search title, author, subject..."
                    className="input-field !w-64"
                  />
                  <select value={productTypeFilter} onChange={(e) => setProductTypeFilter(e.target.value)} className="input-field !w-44">
                    <option value="">All Types</option>
                    <option value="ebook">E-Books</option>
                    <option value="handwritten_notes">Handwritten Notes</option>
                  </select>
                </div>
                <button type="button" onClick={() => { setEditingProduct(null); setTab('upload') }} className="btn-primary !py-2 !text-xs">
                  + Upload New Product
                </button>
              </div>

              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-4">Product</th>
                      <th className="py-2.5 pr-4">Type</th>
                      <th className="py-2.5 pr-4">Price</th>
                      <th className="py-2.5 pr-4">Pages</th>
                      <th className="py-2.5 pr-4">Sales</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-3">
                            <img src={p.cover_image_url} alt={p.title} className="h-12 w-9 rounded-lg object-cover" />
                            <div>
                              <p className="font-bold text-slate-900">{p.title}</p>
                              <p className="text-[11px] text-slate-500">{p.author_name} • {p.category_name}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <span className={`badge-pill ${p.product_type === 'handwritten_notes' ? 'bg-skyaccent-100 text-skyaccent-800' : 'bg-brand-100 text-brand-800'}`}>
                            {p.product_type === 'handwritten_notes' ? 'Notes' : 'E-Book'}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-bold">{formatINR(p.discount_price)}</td>
                        <td className="py-3 pr-4">{p.num_pages}</td>
                        <td className="py-3 pr-4 font-semibold">{p.sales_count}</td>
                        <td className="py-3 pr-4">
                          <span
                            className={`badge-pill uppercase ${
                              p.status === 'published'
                                ? 'bg-emerald-100 text-emerald-700'
                                : p.status === 'taken_down'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <button type="button" title="Toggle Publish/Draft" onClick={() => toggleProductStatus(p)} className="mr-1 rounded-lg p-1.5 text-slate-600 hover:bg-slate-100">
                            {p.status === 'published' ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4 text-emerald-600" />}
                          </button>
                          <button
                            type="button"
                            title="Edit Product"
                            onClick={() => { setEditingProduct(p); setTab('upload') }}
                            className="mr-1 rounded-lg p-1.5 text-brand-700 hover:bg-brand-50"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button type="button" title="Delete Product" onClick={() => deleteProduct(p.id)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50">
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

          {/* ORDERS & PAYMENTS */}
          {tab === 'orders' && (
            <div className="space-y-6">
              <div className="card-surface p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900">All Orders & Razorpay.me Verification ({ordersData.orders.length})</h2>
                    <p className="text-xs text-slate-500">Confirm incoming payments on <strong>razorpay.me/@niteshprajapati</strong> and click Verify to unlock customer PDFs.</p>
                  </div>
                </div>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 text-slate-500">
                      <tr>
                        <th className="py-2.5 pr-4">Order ID</th>
                        <th className="py-2.5 pr-4">Customer</th>
                        <th className="py-2.5 pr-4">Amount</th>
                        <th className="py-2.5 pr-4">Method</th>
                        <th className="py-2.5 pr-4">Payment ID / UTR</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ordersData.orders.map((o) => (
                        <tr key={o.id}>
                          <td className="py-3 pr-4 font-mono font-bold text-brand-700">{o.order_number}</td>
                          <td className="py-3 pr-4">{o.customer_name}<br /><span className="text-[11px] text-slate-400">{o.customer_email}</span></td>
                          <td className="py-3 pr-4 font-bold">{formatINR(o.total_amount)}</td>
                          <td className="py-3 pr-4 uppercase text-[11px] font-semibold text-slate-600">{o.payment_method}</td>
                          <td className="py-3 pr-4 font-mono text-[11px]">{o.razorpay_payment_id || '—'}</td>
                          <td className="py-3 pr-4">
                            <span
                              className={`badge-pill uppercase ${
                                o.status === 'paid'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : o.status === 'pending_verification'
                                  ? 'bg-amber-100 text-amber-800'
                                  : o.status === 'failed'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {o.status}
                            </span>
                          </td>
                          <td className="py-3 text-right whitespace-nowrap space-x-1.5">
                            {o.status !== 'paid' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => verifyOrderPayment(o)}
                                  className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                                >
                                  Verify & Unlock PDFs
                                </button>
                                {o.status !== 'failed' && (
                                  <button
                                    type="button"
                                    onClick={() => rejectOrderPayment(o)}
                                    className="rounded-lg bg-rose-100 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-200"
                                  >
                                    Reject
                                  </button>
                                )}
                              </>
                            ) : (
                              <span className="font-bold text-emerald-600">Verified</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SUBMITTED PDFs REVIEW QUEUE */}
          {tab === 'submissions' && (
            <div className="card-surface p-6">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  User-Submitted PDFs Review Queue ({submissions.length})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Review PDFs posted by users. Inspect the full PDF inline, edit details if needed, and click <strong>Approve & Add to Products</strong> to publish directly to NoteNest.
                </p>
              </div>

              {submissions.length === 0 ? (
                <p className="mt-6 text-sm text-slate-500">No user-posted PDFs in the queue right now.</p>
              ) : (
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 text-slate-500">
                      <tr>
                        <th className="py-2.5 pr-4">Submitted PDF</th>
                        <th className="py-2.5 pr-4">Posted By</th>
                        <th className="py-2.5 pr-4">Type & Pages</th>
                        <th className="py-2.5 pr-4">Price</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5 text-right">Review Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {submissions.map((item) => (
                        <tr key={item.id}>
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-3">
                              {item.cover_image_url ? (
                                <img src={item.cover_image_url} alt={item.title} className="h-12 w-9 rounded-lg object-cover" />
                              ) : (
                                <div className="flex h-12 w-9 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
                                  <FileText className="h-4 w-4" />
                                </div>
                              )}
                              <div>
                                <p className="font-bold text-slate-900">{item.title}</p>
                                <p className="text-[11px] text-slate-500">{item.category_name} • {item.subject || item.course || 'General'}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 pr-4">
                            <p className="font-semibold text-slate-800">{item.submitter_name}</p>
                            <p className="text-[11px] text-slate-400">{item.submitter_email}</p>
                          </td>
                          <td className="py-3 pr-4">
                            <span className="font-semibold">{item.product_type === 'handwritten_notes' ? 'Handwritten Notes' : 'E-Book'}</span>
                            <br />
                            <span className="text-[11px] text-slate-500">{item.num_pages} pages</span>
                          </td>
                          <td className="py-3 pr-4 font-bold">{formatINR(item.discount_price)}</td>
                          <td className="py-3 pr-4">
                            <span
                              className={`badge-pill uppercase ${
                                item.status === 'published'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : item.status === 'pending_review'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {item.status === 'pending_review' ? 'Pending Review' : item.status === 'published' ? 'Approved & Live' : item.status}
                            </span>
                          </td>
                          <td className="py-3 text-right whitespace-nowrap space-x-1.5">
                            {item.has_pdf && (
                              <button
                                type="button"
                                onClick={() => openAdminPdfPreview(item)}
                                className="rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-[11px] font-bold text-brand-700 hover:bg-brand-100"
                              >
                                View PDF
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => { setEditingProduct(item); setTab('upload') }}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                            >
                              Edit
                            </button>
                            {item.status !== 'published' && (
                              <button
                                type="button"
                                onClick={() => approveSubmission(item)}
                                className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                              >
                                Approve & Add to Products
                              </button>
                            )}
                            {item.status === 'pending_review' && (
                              <button
                                type="button"
                                onClick={() => rejectSubmission(item, true)}
                                className="rounded-lg bg-rose-100 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-200"
                              >
                                Reject
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* CUSTOMERS */}
          {tab === 'customers' && (
            <div className="card-surface p-6">
              <h2 className="font-display text-lg font-bold text-slate-900">Registered Customers & Sellers ({customers.length})</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-4">Name & Email</th>
                      <th className="py-2.5 pr-4">Role</th>
                      <th className="py-2.5 pr-4">Orders</th>
                      <th className="py-2.5 pr-4">Total Spend</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {customers.map((c) => (
                      <tr key={c.id}>
                        <td className="py-3 pr-4">
                          <p className="font-bold text-slate-900">{c.name}</p>
                          <p className="text-[11px] text-slate-500">{c.email}</p>
                        </td>
                        <td className="py-3 pr-4 uppercase font-semibold text-brand-700">{c.role}</td>
                        <td className="py-3 pr-4">{c.order_count}</td>
                        <td className="py-3 pr-4 font-bold">{formatINR(c.total_spend)}</td>
                        <td className="py-3 pr-4">
                          <span className={`badge-pill ${c.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                            {c.is_active ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <button type="button" onClick={() => toggleCustomer(c.id)} className="btn-subtle !py-1.5 !text-xs">
                            {c.is_active ? 'Suspend' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* REVIEWS */}
          {tab === 'reviews' && (
            <div className="card-surface p-6">
              <h2 className="font-display text-lg font-bold text-slate-900">Manage Reviews ({reviews.length})</h2>
              <div className="mt-4 space-y-3">
                {reviews.map((r) => (
                  <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{r.product_title} — <span className="text-amber-500">{r.rating} ★</span></p>
                      <p className="text-slate-600">By {r.user_name}: “{r.comment}”</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => adminApi.patch(`/api/admin/reviews/${r.id}/toggle`).then(loadReviews)}
                        className="btn-subtle !py-1.5 !text-xs"
                      >
                        {r.is_approved ? 'Hide' : 'Approve'}
                      </button>
                      <button
                        onClick={() => adminApi.delete(`/api/admin/reviews/${r.id}`).then(loadReviews)}
                        className="rounded-lg bg-rose-100 px-3 py-1.5 font-bold text-rose-700"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* COPYRIGHT REPORTS */}
          {tab === 'copyright' && (
            <div className="card-surface p-6">
              <h2 className="font-display text-lg font-bold text-slate-900">Copyright / DMCA Takedown Queue ({reports.length})</h2>
              {reports.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">No copyright reports filed. Everything is compliant!</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {reports.map((r) => (
                    <div key={r.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold text-slate-900">Product: {r.product_title} (Status: {r.product_status})</p>
                        <span className="badge-pill uppercase bg-rose-100 text-rose-700">{r.status}</span>
                      </div>
                      <p className="mt-1 text-slate-600">Reporter: {r.reporter_name} ({r.reporter_email})</p>
                      <p className="mt-1 text-slate-700">Reason: {r.reason}</p>
                      <div className="mt-3 flex gap-2">
                        <button onClick={() => handleCopyright(r.id, 'takedown_executed')} className="rounded-lg bg-rose-600 px-3 py-1.5 font-bold text-white">
                          Execute Takedown
                        </button>
                        <button onClick={() => handleCopyright(r.id, 'dismissed')} className="btn-subtle !py-1.5 !text-xs">
                          Dismiss Claim
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* COUPONS */}
          {tab === 'coupons' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="card-surface p-6 lg:col-span-5">
                <h2 className="font-display text-lg font-bold text-slate-900">Create Discount Coupon</h2>
                <form onSubmit={createCoupon} className="mt-4 space-y-3">
                  <input type="text" required placeholder="Code (e.g., SEM25)" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} className="input-field uppercase" />
                  <input type="text" placeholder="Description" value={newCoupon.description} onChange={(e) => setNewCoupon({ ...newCoupon, description: e.target.value })} className="input-field" />
                  <div className="grid grid-cols-2 gap-3">
                    <select value={newCoupon.discount_type} onChange={(e) => setNewCoupon({ ...newCoupon, discount_type: e.target.value })} className="input-field">
                      <option value="percent">Percent (%)</option>
                      <option value="flat">Flat (₹)</option>
                    </select>
                    <input type="number" required min="1" value={newCoupon.discount_value} onChange={(e) => setNewCoupon({ ...newCoupon, discount_value: e.target.value })} placeholder="Value" className="input-field" />
                  </div>
                  <input type="number" min="0" value={newCoupon.min_order_amount} onChange={(e) => setNewCoupon({ ...newCoupon, min_order_amount: e.target.value })} placeholder="Min order amount (₹)" className="input-field" />
                  <button type="submit" className="btn-primary w-full">Create Coupon</button>
                </form>
              </div>
              <div className="card-surface p-6 lg:col-span-7">
                <h2 className="font-display text-lg font-bold text-slate-900">Active Coupons ({coupons.length})</h2>
                <div className="mt-4 space-y-2.5">
                  {coupons.map((c) => (
                    <div key={c.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-xs">
                      <div>
                        <p className="font-mono text-sm font-extrabold text-brand-700">{c.code}</p>
                        <p className="text-slate-500">{c.description} • Min ₹{c.min_order_amount} • Used {c.usage_count}x</p>
                      </div>
                      <button
                        onClick={() => adminApi.delete(`/api/admin/coupons/${c.id}`).then(loadCoupons)}
                        className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ADMIN INLINE PDF INSPECTION MODAL */}
      {previewPdfModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  Admin Review — {previewPdfModal.item.title}
                </h3>
                <p className="text-xs text-slate-500">
                  Posted by {previewPdfModal.item.submitter_name} ({previewPdfModal.item.submitter_email}) • {previewPdfModal.item.num_pages} pages
                </p>
              </div>
              <div className="flex items-center gap-2">
                {previewPdfModal.item.status !== 'published' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await approveSubmission(previewPdfModal.item)
                      closeAdminPdfPreview()
                    }}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    Approve & Add to Products
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeAdminPdfPreview}
                  className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <iframe
              src={previewPdfModal.url}
              title="Admin PDF Inspection"
              className="flex-1 w-full bg-slate-100"
            />
          </div>
        </div>
      )}
    </div>
  )
}
