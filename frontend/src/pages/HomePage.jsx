import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  FileText,
  ArrowRight,
  Cpu,
  Terminal,
  Brain,
  BarChart3,
  GraduationCap,
  Award,
  Target,
  Code2,
  Briefcase,
  ShieldCheck,
  Zap,
  Eye,
  Sparkles,
  IndianRupee,
  Upload,
  Star,
  Mail,
} from 'lucide-react'
import { api } from '../api/client'
import HeroIllustration from '../components/HeroIllustration'
import ProductCard from '../components/ProductCard'
import { useToast } from '../context/ToastContext'

const ICON_MAP = {
  Cpu,
  Terminal,
  Brain,
  BarChart3,
  GraduationCap,
  BookOpen,
  Award,
  Target,
  Code2,
  Briefcase,
}

export default function HomePage() {
  const { pushToast } = useToast()
  const [data, setData] = useState(null)
  const [activeShelf, setActiveShelf] = useState('bestsellers')
  const [newsletterEmail, setNewsletterEmail] = useState('')
  const [submittingNews, setSubmittingNews] = useState(false)

  useEffect(() => {
    api.get('/api/home').then((r) => setData(r.data)).catch(() => {})
  }, [])

  const handleNewsletter = async (e) => {
    e.preventDefault()
    if (!newsletterEmail.trim()) return
    setSubmittingNews(true)
    try {
      const res = await api.post('/api/newsletter/subscribe', { email: newsletterEmail })
      pushToast(res.data.message)
      setNewsletterEmail('')
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Could not subscribe right now.', 'error')
    } finally {
      setSubmittingNews(false)
    }
  }

  const shelfProducts =
    activeShelf === 'bestsellers'
      ? data?.bestsellers || []
      : activeShelf === 'latest_notes'
      ? data?.latest_notes || []
      : activeShelf === 'trending'
      ? data?.trending || []
      : data?.top_rated_ebooks || []

  return (
    <div className="min-h-screen">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 via-white to-skyaccent-50/40 pt-10 pb-16 lg:pt-16 lg:pb-24">
        <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-brand-300/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-skyaccent-300/25 blur-3xl" />

        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-brand-700 shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-skyaccent-500" />
              Your Knowledge, Just a Click Away.
            </span>

            <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-slate-900 sm:text-5xl lg:text-[54px]">
              Discover Knowledge.{' '}
              <span className="bg-gradient-to-r from-brand-700 via-brand-600 to-skyaccent-500 bg-clip-text text-transparent">
                Learn Smarter.
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Explore thousands of digital books, handwritten notes and study materials at affordable prices.
              Preview sample pages before you buy and download PDFs instantaneously.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link to="/ebooks" className="btn-primary !px-6 !py-3.5 !text-sm">
                <BookOpen className="h-4.5 w-4.5" /> Explore E-Books
              </Link>
              <Link to="/notes" className="btn-secondary !px-6 !py-3.5 !text-sm">
                <FileText className="h-4.5 w-4.5 text-skyaccent-600" /> Explore Handwritten Notes
              </Link>
            </div>

            {/* Trust Stats */}
            <div className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-brand-100 pt-6">
              <div>
                <p className="font-display text-2xl font-extrabold text-brand-700">
                  {(data?.stats?.total_students || 12400).toLocaleString('en-IN')}+
                </p>
                <p className="text-xs font-medium text-slate-500">Active Learners</p>
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold text-skyaccent-600">100%</p>
                <p className="text-xs font-medium text-slate-500">Instant PDF Access</p>
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold text-slate-900">4.9/5</p>
                <p className="text-xs font-medium text-slate-500">Student Rating</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <HeroIllustration />
          </div>
        </div>
      </section>

      {/* POPULAR CATEGORIES */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600">Browse by Stream</span>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">Popular Categories</h2>
          </div>
          <Link to="/ebooks" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-900">
            View all subjects <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-7 grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-5">
          {(data?.categories || []).map((cat) => {
            const Icon = ICON_MAP[cat.icon] || BookOpen
            return (
              <Link
                key={cat.id}
                to={`/ebooks?category=${cat.slug}`}
                className="group flex flex-col items-start rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-brand-300 hover:shadow-card-hover"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-50 to-skyaccent-100 text-brand-700 transition group-hover:from-brand-600 group-hover:to-skyaccent-500 group-hover:text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-3.5 font-display text-sm font-bold leading-snug text-slate-900 group-hover:text-brand-700">
                  {cat.name}
                </h3>
                <p className="mt-1 text-[11px] font-medium text-slate-500">
                  {cat.product_count} {cat.product_count === 1 ? 'Resource' : 'Resources'}
                </p>
              </Link>
            )
          })}
        </div>
      </section>

      {/* FEATURED PRODUCTS */}
      <section className="bg-gradient-to-b from-slate-50 via-brand-50/35 to-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-skyaccent-600">Editor's Picks</span>
              <h2 className="mt-1 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">Featured Study Resources</h2>
            </div>
            <div className="flex gap-2">
              <Link to="/ebooks" className="btn-secondary !py-2 !text-xs">All E-Books</Link>
              <Link to="/notes" className="btn-primary !py-2 !text-xs">All Handwritten Notes</Link>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {(data?.featured || []).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* CURATED SHELVES: Best Selling Books / Latest Uploaded Notes / Trending / Top Rated E-books */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-brand-600">Curated Collections</span>
            <h2 className="mt-1 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Discover What Students Love Most
            </h2>
          </div>

          <div className="flex flex-wrap gap-2 rounded-2xl bg-slate-100 p-1.5">
            {[
              ['bestsellers', 'Best Selling Books'],
              ['latest_notes', 'Latest Uploaded Notes'],
              ['trending', 'Trending Study Materials'],
              ['top_rated', 'Top Rated E-Books'],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveShelf(key)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  activeShelf === key
                    ? 'bg-white text-brand-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shelfProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* WHY CHOOSE NOTENEST */}
      <section className="bg-gradient-to-br from-brand-900 via-brand-800 to-slate-900 py-16 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-skyaccent-300">
              Built for Modern Learners
            </span>
            <h2 className="mt-3 font-display text-3xl font-extrabold sm:text-4xl">Why Choose NoteNest?</h2>
            <p className="mt-3 text-sm text-brand-100/90">
              Verified academic materials, preview-before-buy transparency, and instant encrypted PDF delivery.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Zap,
                title: 'Instant PDF Library Access',
                desc: 'Get immediate, lifetime access inside My Library the second your payment is verified.',
              },
              {
                icon: Eye,
                title: 'Sample Preview Before Purchase',
                desc: 'Inspect real sample pages & handwriting neatness before spending a single rupee.',
              },
              {
                icon: ShieldCheck,
                title: 'Verified Razorpay & UPI Payments',
                desc: 'Server-verified HMAC signatures and webhook security for UPI, Cards, and Net Banking.',
              },
              {
                icon: IndianRupee,
                title: 'Student-Friendly Pricing',
                desc: 'Affordable notes starting at ₹89 with regular student coupons and exam bundles.',
              },
              {
                icon: FileText,
                title: 'Toppers’ Handwritten Clarity',
                desc: 'Neat color-coded diagrams, derivations, and solved previous-year university questions.',
              },
              {
                icon: Upload,
                title: 'Post Your PDF for Review',
                desc: 'Share your own handwritten notes or study PDFs easily — Admin reviews & adds approved files to the store.',
              },
            ].map((item, i) => (
              <div
                key={i}
                className="rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-md transition hover:border-skyaccent-400/40 hover:bg-white/10"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-skyaccent-400 text-white shadow-lg">
                  <item.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-white">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-brand-100/80">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* STUDENT TESTIMONIALS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-600">Loved Across Campuses</span>
          <h2 className="mt-1 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">Student Testimonials</h2>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {(data?.testimonials || []).map((t) => (
            <div key={t.id} className="card-surface flex flex-col p-6">
              <div className="flex gap-1 text-amber-400">
                {Array.from({ length: t.rating }).map((_, idx) => (
                  <Star key={idx} className="h-4 w-4 fill-current" />
                ))}
              </div>
              <p className="mt-4 flex-1 text-xs leading-relaxed text-slate-600">“{t.quote}”</p>
              <div className="mt-5 border-t border-slate-100 pt-3">
                <p className="font-display text-sm font-bold text-slate-900">{t.name}</p>
                <p className="text-[11px] font-medium text-brand-600">{t.role}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* BECOME A SELLER CTA + NEWSLETTER */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-r from-brand-700 via-brand-600 to-skyaccent-500 p-8 text-white shadow-2xl sm:p-12">
          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">Weekly Study Drops & Coupons</span>
              <h2 className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">
                Get Free Formula Sheets & Exclusive Student Discounts
              </h2>
              <p className="mt-2 max-w-xl text-sm text-brand-50">
                Join 12,400+ students receiving exam-week revision PDFs, new topper note alerts, and special discount codes.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link
                  to="/submit-pdf"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-brand-700 shadow transition hover:bg-brand-50"
                >
                  <Upload className="h-4 w-4" /> Post Your PDF for Admin Review
                </Link>
              </div>
            </div>

            <form onSubmit={handleNewsletter} className="lg:col-span-5">
              <div className="rounded-2xl bg-white/15 p-5 backdrop-blur-md">
                <label className="text-xs font-semibold text-white">Subscribe to our Newsletter</label>
                <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row">
                  <div className="relative flex-1">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={newsletterEmail}
                      onChange={(e) => setNewsletterEmail(e.target.value)}
                      placeholder="you@college.edu"
                      className="w-full rounded-xl bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingNews}
                    className="rounded-xl bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
                  >
                    {submittingNews ? 'Joining...' : 'Subscribe'}
                  </button>
                </div>
                <p className="mt-2 text-[11px] text-brand-100">No spam ever. Unsubscribe with one click.</p>
              </div>
            </form>
          </div>
        </div>
      </section>
    </div>
  )
}
