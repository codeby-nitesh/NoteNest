import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, BookOpen, RotateCcw } from 'lucide-react'
import { api } from '../api/client'
import ProductCard from '../components/ProductCard'

export default function EbooksPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState(searchParams.get('search') || '')
  const [category, setCategory] = useState(searchParams.get('category') || '')
  const [maxPrice, setMaxPrice] = useState('')
  const [minRating, setMinRating] = useState('')
  const [sort, setSort] = useState('popular')
  const [page, setPage] = useState(1)
  const [includeAllTypes, setIncludeAllTypes] = useState(Boolean(searchParams.get('category') || searchParams.get('search')))

  useEffect(() => {
    api.get('/api/categories').then((r) => setCategories(r.data.categories || [])).catch(() => {})
  }, [])

  useEffect(() => {
    const spCat = searchParams.get('category') || ''
    const spSearch = searchParams.get('search') || ''
    setCategory(spCat)
    setSearch(spSearch)
    if (spCat || spSearch) setIncludeAllTypes(true)
  }, [searchParams])

  useEffect(() => {
    setLoading(true)
    const params = {
      sort,
      page,
      page_size: 12,
    }
    if (!includeAllTypes) params.product_type = 'ebook'
    if (category) params.category = category
    if (search.trim()) params.search = search.trim()
    if (maxPrice) params.max_price = maxPrice
    if (minRating) params.min_rating = minRating

    api
      .get('/api/products', { params })
      .then((r) => {
        setProducts(r.data.products || [])
        setTotal(r.data.total || 0)
        setTotalPages(r.data.total_pages || 1)
      })
      .finally(() => setLoading(false))
  }, [category, search, maxPrice, minRating, sort, page, includeAllTypes])

  const resetFilters = () => {
    setSearch('')
    setCategory('')
    setMaxPrice('')
    setMinRating('')
    setSort('popular')
    setPage(1)
    setIncludeAllTypes(false)
    setSearchParams({})
  }

  return (
    <div className="min-h-screen bg-slate-50/70 pb-16">
      {/* Header Banner */}
      <div className="border-b border-brand-100 bg-gradient-to-r from-brand-50 via-white to-skyaccent-50 py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold text-brand-700">
                <BookOpen className="h-3.5 w-3.5" /> Digital E-Book Store
              </span>
              <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900">
                {includeAllTypes && category ? 'Browse Category Resources' : 'Explore E-Books'}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Curated academic E-books, programming guides, exam handbooks & instant downloadable PDFs.
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-white p-1.5 shadow-sm border border-slate-200">
              <button
                type="button"
                onClick={() => { setIncludeAllTypes(false); setPage(1) }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${!includeAllTypes ? 'bg-brand-600 text-white' : 'text-slate-600'}`}
              >
                E-Books Only
              </button>
              <button
                type="button"
                onClick={() => { setIncludeAllTypes(true); setPage(1) }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${includeAllTypes ? 'bg-brand-600 text-white' : 'text-slate-600'}`}
              >
                All Resources
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        {/* Filter Bar */}
        <div className="card-surface p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-4">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1) }}
                placeholder="Search by book title, author, subject..."
                className="input-field !pl-10"
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={category}
                onChange={(e) => { setCategory(e.target.value); setPage(1) }}
                className="input-field"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={maxPrice}
                onChange={(e) => { setMaxPrice(e.target.value); setPage(1) }}
                className="input-field"
              >
                <option value="">Any Price</option>
                <option value="150">Under ₹150</option>
                <option value="250">Under ₹250</option>
                <option value="400">Under ₹400</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={minRating}
                onChange={(e) => { setMinRating(e.target.value); setPage(1) }}
                className="input-field"
              >
                <option value="">Any Rating</option>
                <option value="4.5">4.5★ & above</option>
                <option value="4">4.0★ & above</option>
                <option value="3">3.0★ & above</option>
              </select>
            </div>

            <div className="md:col-span-1">
              <button
                type="button"
                onClick={resetFilters}
                title="Reset filters"
                className="flex h-full w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-slate-600 hover:bg-slate-100"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <p className="text-xs font-medium text-slate-500">
              Showing <span className="font-bold text-slate-900">{products.length}</span> of{' '}
              <span className="font-bold text-slate-900">{total}</span> digital resources
            </p>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
              <span className="text-xs text-slate-500">Sort by:</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                <option value="popular">Most Popular</option>
                <option value="newest">Newest First</option>
                <option value="rating">Top Rated</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-96 animate-pulse rounded-2xl bg-slate-200/70" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="mt-12 rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="font-display text-lg font-bold text-slate-800">No matching resources found</p>
            <p className="mt-1 text-sm text-slate-500">Try adjusting your search keywords or clearing filters.</p>
            <button type="button" onClick={resetFilters} className="btn-primary mt-5">
              Clear All Filters
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-2">
            {Array.from({ length: totalPages }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setPage(idx + 1)}
                className={`h-9 w-9 rounded-xl text-xs font-bold ${
                  page === idx + 1
                    ? 'bg-brand-600 text-white shadow'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-brand-50'
                }`}
              >
                {idx + 1}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
