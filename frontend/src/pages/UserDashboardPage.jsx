import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  User,
  ShoppingBag,
  Library,
  History,
  Heart,
  Star,
  Upload,
  KeyRound,
  LogOut,
  BookOpen,
  ExternalLink,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react'
import { api, formatINR } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import ProductCard from '../components/ProductCard'

const TABS = [
  { id: 'library', label: 'My Library', icon: Library },
  { id: 'orders', label: 'My Orders', icon: ShoppingBag },
  { id: 'downloads', label: 'Reading History', icon: History },
  { id: 'wishlist', label: 'My Wishlist', icon: Heart },
  { id: 'reviews', label: 'My Reviews', icon: Star },
  { id: 'profile', label: 'My Profile', icon: User },
  { id: 'password', label: 'Change Password', icon: KeyRound },
]

export default function UserDashboardPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user, loading, refreshUser, logoutUser } = useAuth()
  const { pushToast } = useToast()

  const activeTab = searchParams.get('tab') || 'library'
  const setTab = (id) => setSearchParams({ tab: id })

  const [libraryItems, setLibraryItems] = useState([])
  const [orders, setOrders] = useState([])
  const [downloads, setDownloads] = useState([])
  const [wishlist, setWishlist] = useState([])
  const [reviews, setReviews] = useState([])

  const [profileForm, setProfileForm] = useState({ name: '', phone: '', bio: '' })
  const [pwdForm, setPwdForm] = useState({ current_password: '', new_password: '' })

  useEffect(() => {
    if (!loading && !user) {
      navigate('/login?redirect=/dashboard')
    }
  }, [loading, user, navigate])

  useEffect(() => {
    if (!user) return
    setProfileForm({ name: user.name || '', phone: user.phone || '', bio: user.bio || '' })
    api.get('/api/library').then((r) => setLibraryItems(r.data.items || [])).catch(() => {})
    api.get('/api/orders').then((r) => setOrders(r.data.orders || [])).catch(() => {})
    api.get('/api/downloads/history').then((r) => setDownloads(r.data.history || [])).catch(() => {})
    api.get('/api/wishlist').then((r) => setWishlist(r.data.items || [])).catch(() => {})
    api.get('/api/account/reviews').then((r) => setReviews(r.data.reviews || [])).catch(() => {})
  }, [user, activeTab])

  const handleOpenWebReader = (productId) => {
    navigate(`/reader/${productId}`)
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    try {
      const res = await api.put('/api/auth/profile', profileForm)
      await refreshUser()
      pushToast(res.data.message)
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Could not update profile.', 'error')
    }
  }

  const updatePassword = async (e) => {
    e.preventDefault()
    try {
      const res = await api.post('/api/auth/change-password', pwdForm)
      setPwdForm({ current_password: '', new_password: '' })
      pushToast(res.data.message)
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Password change failed.', 'error')
    }
  }

  if (loading || !user) return null

  return (
    <div className="min-h-screen bg-slate-50/70 py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Sidebar */}
          <aside className="lg:col-span-3">
            <div className="card-surface p-5">
              <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-700 to-skyaccent-500 font-display text-lg font-extrabold text-white">
                  {user.name?.[0]?.toUpperCase() || 'U'}
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold text-slate-900">{user.name}</p>
                  <p className="truncate text-xs text-slate-500">{user.email}</p>
                  {user.email_verified && (
                    <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" /> Verified Student
                    </span>
                  )}
                </div>
              </div>

              <nav className="mt-4 space-y-1">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                      activeTab === t.id
                        ? 'bg-gradient-to-r from-brand-700 to-skyaccent-500 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700'
                    }`}
                  >
                    <t.icon className="h-4 w-4" /> {t.label}
                  </button>
                ))}

                <Link
                  to="/submit-pdf"
                  className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                >
                  <Upload className="h-4 w-4" /> Post Your PDF
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    logoutUser()
                    navigate('/')
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" /> Logout
                </button>
              </nav>
            </div>
          </aside>

          {/* Main Content */}
          <main className="lg:col-span-9">
            {/* MY LIBRARY */}
            {activeTab === 'library' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h1 className="font-display text-2xl font-extrabold text-slate-900">My Digital Library</h1>
                    <p className="text-xs text-slate-500">All your purchased E-books & Handwritten Notes — readable exclusively inside NoteNest’s protected Web Reader (no public download).</p>
                  </div>
                  <span className="badge-pill bg-emerald-100 text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5" /> {libraryItems.length} View-Only PDFs
                  </span>
                </div>

                {libraryItems.length === 0 ? (
                  <div className="card-surface p-12 text-center">
                    <Library className="mx-auto h-11 w-11 text-slate-300" />
                    <p className="mt-3 font-display text-base font-bold text-slate-800">Your library is empty</p>
                    <p className="mt-1 text-xs text-slate-500">Purchase an E-book or Handwritten Notes to read online anytime in our protected Web Reader.</p>
                    <Link to="/ebooks" className="btn-primary mt-5">Explore Marketplace</Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {libraryItems.map((item) => (
                      <div key={item.library_item_id} className="card-surface flex gap-4 p-4">
                        <img
                          src={item.product.cover_image_url}
                          alt={item.product.title}
                          className="h-32 w-24 shrink-0 rounded-xl object-cover shadow"
                        />
                        <div className="flex min-w-0 flex-1 flex-col">
                          <span className="badge-pill w-fit bg-brand-50 text-brand-700">
                            {item.product.product_type === 'handwritten_notes' ? 'Handwritten Notes' : 'E-Book'}
                          </span>
                          <Link
                            to={`/product/${item.product.slug}`}
                            className="mt-1.5 line-clamp-2 font-display text-sm font-bold text-slate-900 hover:text-brand-700"
                          >
                            {item.product.title}
                          </Link>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {item.product.num_pages} Pages • Read {item.view_count ?? item.download_count ?? 0}x • Web-Only
                          </p>
                          <div className="mt-auto pt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenWebReader(item.product.id)}
                              className="btn-primary !px-3.5 !py-2 !text-xs"
                            >
                              <BookOpen className="h-3.5 w-3.5" /> Read Online (View Only)
                            </button>
                            <Link
                              to={`/product/${item.product.slug}`}
                              className="btn-subtle !px-3 !py-2 !text-xs"
                            >
                              <ExternalLink className="h-3.5 w-3.5" /> Details
                            </Link>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* MY ORDERS */}
            {activeTab === 'orders' && (
              <div className="space-y-4">
                <h1 className="font-display text-2xl font-extrabold text-slate-900">My Orders</h1>
                {orders.length === 0 ? (
                  <div className="card-surface p-10 text-center text-sm text-slate-500">No orders placed yet.</div>
                ) : (
                  orders.map((order) => (
                    <div key={order.id} className="card-surface p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                        <div>
                          <p className="font-mono text-xs font-bold text-brand-700">{order.order_number}</p>
                          <p className="text-[11px] text-slate-500">
                            {new Date(order.created_at).toLocaleString('en-IN')} • {order.payment_method?.toUpperCase()}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={`badge-pill uppercase ${
                              order.status === 'paid'
                                ? 'bg-emerald-100 text-emerald-700'
                                : order.status === 'failed'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-amber-100 text-amber-700'
                            }`}
                          >
                            {order.status}
                          </span>
                          <span className="font-display text-base font-extrabold text-slate-900">
                            {formatINR(order.total_amount)}
                          </span>
                        </div>
                      </div>
                      <div className="mt-3 space-y-2">
                        {order.items.map((it) => (
                          <div key={it.id} className="flex items-center justify-between text-xs text-slate-700">
                            <span className="font-medium">{it.title}</span>
                            <span className="font-semibold">{formatINR(it.price_paid)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* READING HISTORY */}
            {activeTab === 'downloads' && (
              <div className="card-surface p-6">
                <h1 className="font-display text-2xl font-extrabold text-slate-900">Reading History</h1>
                <p className="mt-1 text-xs text-slate-500">Security audit log of every time your licensed PDFs were opened inside the Web Reader.</p>
                {downloads.length === 0 ? (
                  <p className="mt-6 text-sm text-slate-500">No reading sessions recorded yet.</p>
                ) : (
                  <div className="mt-5 divide-y divide-slate-100">
                    {downloads.map((d) => (
                      <div key={d.id} className="flex items-center justify-between py-3 text-xs">
                        <div>
                          <p className="font-bold text-slate-900">{d.product_title}</p>
                          <p className="text-slate-500">{new Date(d.viewed_at || d.downloaded_at).toLocaleString('en-IN')}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenWebReader(d.product_id)}
                          className="btn-secondary !px-3 !py-1.5 !text-xs"
                        >
                          <BookOpen className="h-3.5 w-3.5" /> Open Reader
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* MY WISHLIST */}
            {activeTab === 'wishlist' && (
              <div>
                <h1 className="font-display text-2xl font-extrabold text-slate-900">My Wishlist ({wishlist.length})</h1>
                {wishlist.length === 0 ? (
                  <div className="card-surface mt-4 p-10 text-center text-sm text-slate-500">No saved items yet.</div>
                ) : (
                  <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {wishlist.map((p) => (
                      <ProductCard key={p.id} product={p} />
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* MY REVIEWS */}
            {activeTab === 'reviews' && (
              <div className="card-surface p-6">
                <h1 className="font-display text-2xl font-extrabold text-slate-900">My Reviews ({reviews.length})</h1>
                {reviews.length === 0 ? (
                  <p className="mt-5 text-sm text-slate-500">You haven’t written any reviews yet.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {reviews.map((r) => (
                      <div key={r.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                        <div className="flex items-center justify-between">
                          <Link to={`/product/${r.product_slug}`} className="font-display text-sm font-bold text-brand-700 hover:underline">
                            {r.product_title}
                          </Link>
                          <span className="text-xs font-bold text-amber-500">{r.rating} ★</span>
                        </div>
                        {r.title && <p className="mt-1 text-xs font-bold text-slate-800">{r.title}</p>}
                        <p className="mt-1 text-xs text-slate-600">{r.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* MY PROFILE */}
            {activeTab === 'profile' && (
              <div className="card-surface p-6">
                <h1 className="font-display text-2xl font-extrabold text-slate-900">My Profile</h1>
                <form onSubmit={saveProfile} className="mt-5 max-w-xl space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Full Name</label>
                    <input type="text" required value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} className="input-field mt-1" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Email Address</label>
                    <input type="email" disabled value={user.email} className="input-field mt-1 bg-slate-100 text-slate-500" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Phone Number</label>
                    <input type="text" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="input-field mt-1" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Bio / Course</label>
                    <textarea rows={3} value={profileForm.bio} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} className="input-field mt-1" />
                  </div>
                  <button type="submit" className="btn-primary">Save Changes</button>
                </form>
              </div>
            )}

            {/* CHANGE PASSWORD */}
            {activeTab === 'password' && (
              <div className="card-surface p-6">
                <h1 className="font-display text-2xl font-extrabold text-slate-900">Change Password</h1>
                <form onSubmit={updatePassword} className="mt-5 max-w-md space-y-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Current Password</label>
                    <input type="password" required value={pwdForm.current_password} onChange={(e) => setPwdForm({ ...pwdForm, current_password: e.target.value })} className="input-field mt-1" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">New Password</label>
                    <input type="password" required minLength={6} value={pwdForm.new_password} onChange={(e) => setPwdForm({ ...pwdForm, new_password: e.target.value })} className="input-field mt-1" />
                  </div>
                  <button type="submit" className="btn-primary">Update Password</button>
                </form>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  )
}
