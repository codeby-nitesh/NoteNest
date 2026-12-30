import React, { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  Search,
  ShoppingCart,
  User,
  Menu,
  X,
  ChevronDown,
  LogOut,
  Library,
  Heart,
  Upload,
  ShieldCheck,
  FileText,
} from 'lucide-react'
import { api, formatINR } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'

export default function Navbar() {
  const navigate = useNavigate()
  const { user, admin, logoutUser } = useAuth()
  const { cart, setDrawerOpen } = useCart()

  const [categories, setCategories] = useState([])
  const [catOpen, setCatOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [showSuggest, setShowSuggest] = useState(false)
  const searchRef = useRef(null)

  useEffect(() => {
    api.get('/api/categories').then((r) => setCategories(r.data.categories || [])).catch(() => {})
  }, [])

  useEffect(() => {
    const onDocClick = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setShowSuggest(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  useEffect(() => {
    if (query.trim().length < 2) {
      setSuggestions([])
      return
    }
    const t = setTimeout(() => {
      api
        .get('/api/products/suggest', { params: { q: query.trim() } })
        .then((r) => {
          setSuggestions(r.data.suggestions || [])
          setShowSuggest(true)
        })
        .catch(() => {})
    }, 220)
    return () => clearTimeout(t)
  }, [query])

  const submitSearch = (e) => {
    e.preventDefault()
    if (!query.trim()) return
    setShowSuggest(false)
    navigate(`/ebooks?search=${encodeURIComponent(query.trim())}`)
  }

  const navClass = ({ isActive }) =>
    `text-sm font-medium transition-colors ${
      isActive ? 'text-brand-700 font-semibold' : 'text-slate-600 hover:text-brand-700'
    }`

  return (
    <header className="sticky top-0 z-50 border-b border-brand-100/80 bg-white/90 backdrop-blur-xl">
      {/* Top Announcement Strip */}
      <div className="bg-gradient-to-r from-brand-800 via-brand-700 to-skyaccent-600 px-4 py-1.5 text-center text-xs font-medium text-white">
        Use code <span className="rounded bg-white/20 px-1.5 py-0.5 font-bold">WELCOME15</span> for 15% OFF your first study download • Instant PDF Delivery via UPI & Cards
      </div>

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <Link to="/" className="flex shrink-0 items-center gap-2.5 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-700 to-skyaccent-500 text-white shadow-md shadow-brand-500/25 transition group-hover:scale-105">
            <BookOpen className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="font-display text-xl font-extrabold tracking-tight text-slate-900">
              Note<span className="bg-gradient-to-r from-brand-700 to-skyaccent-500 bg-clip-text text-transparent">Nest</span>
            </span>
            <p className="hidden text-[10px] font-medium text-slate-500 xl:block">Your Knowledge, Just a Click Away.</p>
          </div>
        </Link>

        {/* Desktop Links */}
        <nav className="hidden items-center gap-5 lg:flex">
          <NavLink to="/" end className={navClass}>Home</NavLink>
          <NavLink to="/ebooks" className={navClass}>Explore Books</NavLink>
          <NavLink to="/notes" className={navClass}>Handwritten Notes</NavLink>

          {/* Categories Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setCatOpen(true)}
            onMouseLeave={() => setCatOpen(false)}
          >
            <button
              type="button"
              onClick={() => setCatOpen((v) => !v)}
              className="flex items-center gap-1 text-sm font-medium text-slate-600 transition hover:text-brand-700"
            >
              Categories <ChevronDown className="h-3.5 w-3.5" />
            </button>
            {catOpen && (
              <div className="absolute left-0 top-full pt-2 w-72">
                <div className="rounded-2xl border border-brand-100 bg-white p-2 shadow-2xl">
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/ebooks?category=${cat.slug}`}
                      onClick={() => setCatOpen(false)}
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-brand-50 hover:text-brand-700"
                    >
                      <span>{cat.name}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">
                        {cat.product_count ?? 0}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          <NavLink to="/submit-pdf" className={navClass}>Post Your PDF</NavLink>
          <NavLink to="/about" className={navClass}>About Us</NavLink>
        </nav>

        {/* Live Search Bar */}
        <div ref={searchRef} className="relative hidden flex-1 max-w-xs xl:max-w-sm md:block">
          <form onSubmit={submitSearch} className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => suggestions.length > 0 && setShowSuggest(true)}
              placeholder="Search books, notes, DBMS, OS..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/90 py-2 pl-10 pr-4 text-xs text-slate-800 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-500/10"
            />
          </form>

          {showSuggest && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-2 overflow-hidden rounded-2xl border border-brand-100 bg-white shadow-2xl">
              {suggestions.map((item) => (
                <Link
                  key={item.id}
                  to={`/product/${item.slug}`}
                  onClick={() => {
                    setShowSuggest(false)
                    setQuery('')
                  }}
                  className="flex items-center gap-3 border-b border-slate-100 px-3 py-2.5 last:border-0 hover:bg-brand-50/70"
                >
                  <img src={item.cover_image_url} alt={item.title} className="h-10 w-8 rounded-md object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-800">{item.title}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      {item.product_type === 'handwritten_notes' ? 'Handwritten Notes' : 'E-Book'} • {item.author_name}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-brand-700">{formatINR(item.discount_price)}</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Right Actions: Cart + User Profile / Login + Mobile Toggle */}
        <div className="flex items-center gap-2">
          {/* Shopping Cart */}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open shopping cart"
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
          >
            <ShoppingCart className="h-4.5 w-4.5" />
            {cart.count > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-gradient-to-r from-brand-600 to-skyaccent-500 px-1 text-[10px] font-bold text-white shadow">
                {cart.count}
              </span>
            )}
          </button>

          {/* User Profile or Login/Register */}
          {user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2 rounded-xl border border-brand-200 bg-brand-50/70 px-3 py-2 text-xs font-semibold text-brand-800 transition hover:bg-brand-100"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-700 text-[11px] font-bold text-white">
                  {user.name?.[0]?.toUpperCase() || 'U'}
                </span>
                <span className="hidden sm:inline max-w-[90px] truncate">{user.name.split(' ')[0]}</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>

              {profileOpen && (
                <div
                  className="absolute right-0 top-full mt-2 w-56 rounded-2xl border border-brand-100 bg-white p-2 shadow-2xl"
                  onMouseLeave={() => setProfileOpen(false)}
                >
                  <div className="border-b border-slate-100 px-3 py-2">
                    <p className="truncate text-xs font-bold text-slate-900">{user.name}</p>
                    <p className="truncate text-[11px] text-slate-500">{user.email}</p>
                  </div>
                  <Link to="/dashboard?tab=library" onClick={() => setProfileOpen(false)} className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-brand-50 hover:text-brand-700">
                    <Library className="h-4 w-4" /> My Library (PDFs)
                  </Link>
                  <Link to="/dashboard?tab=profile" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-brand-50 hover:text-brand-700">
                    <User className="h-4 w-4" /> User Dashboard
                  </Link>
                  <Link to="/dashboard?tab=wishlist" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-brand-50 hover:text-brand-700">
                    <Heart className="h-4 w-4" /> My Wishlist
                  </Link>
                  <Link to="/submit-pdf" onClick={() => setProfileOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-brand-50 hover:text-brand-700">
                    <Upload className="h-4 w-4" /> Post Your PDF
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false)
                      logoutUser()
                      navigate('/')
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" /> Logout
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link to="/login" className="rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                Login
              </Link>
              <Link to="/register" className="btn-primary !px-4 !py-2 !text-xs">
                Register
              </Link>
            </div>
          )}

          {admin && (
            <Link
              to="/admin"
              title="Admin Panel"
              className="hidden sm:inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-800"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-skyaccent-400" /> Admin
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 lg:hidden"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-100 bg-white px-4 pb-5 pt-3 lg:hidden">
          <form onSubmit={submitSearch} className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search E-books & handwritten notes..."
              className="input-field !pl-9 !py-2"
            />
          </form>
          <div className="flex flex-col gap-1">
            {[
              ['/', 'Home'],
              ['/ebooks', 'Explore Books'],
              ['/notes', 'Handwritten Notes'],
              ['/submit-pdf', 'Post Your PDF'],
              ['/about', 'About Us'],
              ['/contact', 'Contact Us'],
              ['/admin/login', 'Admin Portal'],
            ].map(([to, label]) => (
              <Link
                key={to}
                to={to}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-brand-50 hover:text-brand-700"
              >
                {label}
              </Link>
            ))}
          </div>
          {!user && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link to="/login" onClick={() => setMobileOpen(false)} className="btn-secondary !py-2">
                Login
              </Link>
              <Link to="/register" onClick={() => setMobileOpen(false)} className="btn-primary !py-2">
                Register
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  )
}
