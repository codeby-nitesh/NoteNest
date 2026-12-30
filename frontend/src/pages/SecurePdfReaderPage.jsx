import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ShieldCheck,
  Lock,
  BookOpen,
  ZoomIn,
  ZoomOut,
  Eye,
  AlertTriangle,
} from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'

export default function SecurePdfReaderPage() {
  const { productId } = useParams()
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()

  const [session, setSession] = useState(null)
  const [blobUrl, setBlobUrl] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [zoom, setZoom] = useState(100)

  // Block common Save / Print keyboard shortcuts inside the protected reader
  useEffect(() => {
    const onKeyDown = (e) => {
      const key = e.key?.toLowerCase()
      if ((e.ctrlKey || e.metaKey) && (key === 's' || key === 'p' || key === 'u')) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    const onContext = (e) => e.preventDefault()
    window.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('contextmenu', onContext)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('contextmenu', onContext)
    }
  }, [])

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      navigate(`/login?redirect=/reader/${productId}`)
      return
    }

    let objectUrl = ''
    let cancelled = false

    const loadProtectedDocument = async () => {
      setLoading(true)
      setError('')
      try {
        const sessRes = await api.post(`/api/library/${productId}/view-session`)
        if (cancelled) return
        setSession(sessRes.data)

        // Fetch PDF bytes strictly with Bearer JWT + short-lived X-View-Token header (never public URL)
        const pdfRes = await api.get(sessRes.data.stream_url, {
          responseType: 'blob',
          headers: {
            'X-View-Token': sessRes.data.view_token,
          },
        })
        if (cancelled) return
        const pdfBlob = new Blob([pdfRes.data], { type: 'application/pdf' })
        objectUrl = URL.createObjectURL(pdfBlob)
        setBlobUrl(objectUrl)
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.detail || 'You do not have access to view this document. Purchase it first to unlock Web Reader access.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadProtectedDocument()

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [productId, user, authLoading, navigate])

  return (
    <div
      className="no-print-reader flex h-screen flex-col bg-slate-950 text-white select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Top Protected Reader Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to="/dashboard?tab=library"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> My Library
          </Link>
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold text-white">
              {session?.product?.title || 'NoteNest Secure Web Reader'}
            </p>
            <p className="truncate text-[11px] text-slate-400">
              {session?.product ? `${session.product.author_name} • ${session.product.num_pages} Pages` : 'Loading protected study material...'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-2 py-1 text-xs sm:flex">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(70, z - 15))}
              className="rounded p-1 hover:bg-slate-700"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="w-11 text-center font-mono text-[11px] font-bold">{zoom}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(160, z + 15))}
              className="rounded p-1 hover:bg-slate-700"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-300">
            <Lock className="h-3.5 w-3.5" /> View-Only • No Public Download
          </span>
        </div>
      </header>

      {/* Main Protected Document Viewport */}
      <div className="relative flex-1 overflow-hidden bg-slate-900">
        {loading ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-slate-300">
            <BookOpen className="h-10 w-10 animate-pulse text-brand-400" />
            <p className="text-sm font-semibold">Decrypting view-only study session...</p>
          </div>
        ) : error ? (
          <div className="flex h-full flex-col items-center justify-center px-4 text-center">
            <AlertTriangle className="h-12 w-12 text-amber-400" />
            <h1 className="mt-4 font-display text-xl font-bold text-white">Protected Document Locked</h1>
            <p className="mt-2 max-w-md text-xs text-slate-400">{error}</p>
            <div className="mt-6 flex gap-3">
              <Link to="/dashboard?tab=library" className="btn-secondary">Back to My Library</Link>
              <Link to="/ebooks" className="btn-primary">Browse Marketplace</Link>
            </div>
          </div>
        ) : (
          <div className="relative h-full w-full overflow-auto">
            {/* Inline Protected PDF Object (toolbar & download buttons hidden) */}
            <div
              className="mx-auto h-full transition-all"
              style={{ width: `${zoom}%`, minWidth: '100%' }}
            >
              <iframe
                src={`${blobUrl}#toolbar=0&navpanes=0&view=FitH`}
                title={session?.product?.title || 'Protected PDF'}
                className="h-full w-full border-0 bg-slate-800"
              />
            </div>

            {/* Subtle Diagonal User Watermark Overlay (pointer-events-none so scrolling still works) */}
            <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center overflow-hidden opacity-[0.11]">
              <div className="grid -rotate-24 grid-cols-2 gap-24 whitespace-nowrap font-display text-xl font-extrabold tracking-widest text-brand-200">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <span key={idx}>{session?.watermark || `VIEW ONLY • ${user?.email} • NOTENEST`}</span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Anti-Piracy Status Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-950 px-5 py-2 text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-skyaccent-400" />
          Protected Web-Only Viewer • Licensed exclusively to <strong className="text-slate-200">{user?.email}</strong>
        </span>
        <span className="flex items-center gap-1 text-slate-500">
          <Eye className="h-3.5 w-3.5" /> Public downloading, printing & link sharing are disabled
        </span>
      </footer>
    </div>
  )
}
