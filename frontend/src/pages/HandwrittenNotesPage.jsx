import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FileText, Search, RotateCcw, Sparkles } from 'lucide-react'
import { api } from '../api/client'
import ProductCard from '../components/ProductCard'

const QUICK_FILTERS = [
  { label: 'All Notes', key: '', type: 'all' },
  { label: 'B.Tech', key: 'B.Tech', type: 'course' },
  { label: 'BCA', key: 'BCA', type: 'course' },
  { label: 'MCA', key: 'MCA', type: 'course' },
  { label: 'Computer Science', key: 'Computer Science', type: 'branch' },
  { label: 'AIML', key: 'AIML', type: 'branch' },
  { label: 'Mathematics', key: 'Mathematics', type: 'subject' },
  { label: 'Physics', key: 'Physics', type: 'subject' },
  { label: 'Chemistry', key: 'Chemistry', type: 'subject' },
  { label: 'DBMS', key: 'DBMS', type: 'subject' },
  { label: 'Data Structures', key: 'Data Structures', type: 'subject' },
  { label: 'Operating Systems', key: 'Operating Systems', type: 'subject' },
  { label: 'AI and Machine Learning', key: 'AI and Machine Learning', type: 'subject' },
]

export default function HandwrittenNotesPage() {
  const [searchParams] = useSearchParams()
  const [notes, setNotes] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [activeChip, setActiveChip] = useState(searchParams.get('course') || '')
  const [chipType, setChipType] = useState(searchParams.get('course') ? 'course' : 'all')
  const [semester, setSemester] = useState('')
  const [sort, setSort] = useState('popular')

  useEffect(() => {
    setLoading(true)
    const params = {
      product_type: 'handwritten_notes',
      sort,
      page_size: 24,
    }
    if (search.trim()) params.search = search.trim()
    if (semester) params.semester = semester
    if (activeChip) {
      if (chipType === 'course') params.course = activeChip
      else if (chipType === 'branch') params.branch = activeChip
      else if (chipType === 'subject') params.subject = activeChip
    }

    api
      .get('/api/products', { params })
      .then((r) => setNotes(r.data.products || []))
      .finally(() => setLoading(false))
  }, [search, activeChip, chipType, semester, sort])

  const resetAll = () => {
    setSearch('')
    setActiveChip('')
    setChipType('all')
    setSemester('')
    setSort('popular')
  }

  return (
    <div className="min-h-screen bg-slate-50/70 pb-16">
      {/* Header */}
      <div className="border-b border-skyaccent-100 bg-gradient-to-r from-skyaccent-50 via-white to-brand-50 py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-skyaccent-100 px-3 py-1 text-xs font-semibold text-skyaccent-700">
            <Sparkles className="h-3.5 w-3.5" /> Verified Toppers’ Scanned PDFs
          </span>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900">
            Handwritten Notes Marketplace
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Neat, color-coded handwritten notes by university rankers & toppers. Filter by B.Tech, BCA, MCA,
            branch, subject, or semester and preview pages before buying.
          </p>

          {/* Required Quick Filter Pills */}
          <div className="mt-6 flex flex-wrap gap-2">
            {QUICK_FILTERS.map((f) => {
              const selected = activeChip === f.key
              return (
                <button
                  key={f.label}
                  type="button"
                  onClick={() => {
                    setActiveChip(f.key)
                    setChipType(f.type)
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    selected
                      ? 'bg-gradient-to-r from-brand-700 to-skyaccent-500 text-white shadow-md'
                      : 'border border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:text-brand-700'
                  }`}
                >
                  {f.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Controls & Results */}
      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="card-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subject, university (AKTU, VTU, CBSE), author..."
              className="input-field !pl-10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select value={semester} onChange={(e) => setSemester(e.target.value)} className="input-field !w-auto">
              <option value="">All Semesters</option>
              <option value="1st">1st / 2nd Sem</option>
              <option value="3rd">3rd Sem</option>
              <option value="4th">4th Sem</option>
              <option value="5th">5th Sem</option>
              <option value="6th">6th Sem</option>
              <option value="Full Year">Board / Full Year</option>
            </select>

            <select value={sort} onChange={(e) => setSort(e.target.value)} className="input-field !w-auto">
              <option value="popular">Most Popular</option>
              <option value="newest">Latest Uploaded</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>

            <button type="button" onClick={resetAll} className="btn-subtle !py-2.5">
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-96 animate-pulse rounded-2xl bg-slate-200/70" />
            ))}
          </div>
        ) : notes.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <FileText className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 font-display text-lg font-bold text-slate-800">No handwritten notes matched that filter</p>
            <button type="button" onClick={resetAll} className="btn-primary mt-4">Show All Handwritten Notes</button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {notes.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
