import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Upload, Clock, CheckCircle2, FileText, Trash2, Sparkles, XCircle } from 'lucide-react'
import { api, formatINR } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import ProductUploadStudio from '../components/ProductUploadStudio'

export default function SubmitPdfPage() {
  const { user, loading } = useAuth()
  const { pushToast } = useToast()
  const [tab, setTab] = useState('post')
  const [submissions, setSubmissions] = useState([])

  const loadMine = () => {
    if (!user) return
    api.get('/api/submissions/mine').then((r) => setSubmissions(r.data.submissions || [])).catch(() => {})
  }

  useEffect(() => {
    if (user) loadMine()
  }, [user])

  const withdrawSubmission = async (id) => {
    if (!window.confirm('Withdraw this pending PDF submission?')) return
    try {
      await api.delete(`/api/submissions/${id}`)
      pushToast('Submission withdrawn.', 'info')
      loadMine()
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Could not withdraw submission.', 'error')
    }
  }

  if (loading) return null

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <div className="card-surface p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-700 to-skyaccent-500 text-white shadow-lg">
            <Upload className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-extrabold text-slate-900">
            Post Your PDF or Handwritten Notes
          </h1>
          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-600">
            Have great handwritten notes, study guides, or academic PDFs? Sign in and post your PDF directly — our Admin will review it and add approved materials straight to the NoteNest store!
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/login?redirect=/submit-pdf" className="btn-primary !px-6 !py-3">Login to Post PDF</Link>
            <Link to="/register" className="btn-secondary !px-6 !py-3">Create Free Account</Link>
          </div>
        </div>
      </div>
    )
  }

  const pendingCount = submissions.filter((s) => s.status === 'pending_review').length

  return (
    <div className="min-h-screen bg-slate-50/70 py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="badge-pill bg-brand-100 text-brand-700">
              <Sparkles className="h-3.5 w-3.5" /> Community Study Contributions
            </span>
            <h1 className="mt-1.5 font-display text-3xl font-extrabold text-slate-900">Post Your PDF</h1>
            <p className="mt-1 text-xs text-slate-600">
              No separate seller account required — simply upload your PDF or handwritten notebook scans. Admin reviews and adds approved PDFs directly to NoteNest products.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('post')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                tab === 'post' ? 'bg-brand-700 text-white shadow' : 'border border-slate-200 bg-white text-slate-700 hover:bg-brand-50'
              }`}
            >
              <Upload className="h-4 w-4" /> Post New PDF
            </button>
            <button
              type="button"
              onClick={() => { setTab('mine'); loadMine() }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                tab === 'mine' ? 'bg-brand-700 text-white shadow' : 'border border-slate-200 bg-white text-slate-700 hover:bg-brand-50'
              }`}
            >
              <FileText className="h-4 w-4" /> My Submitted PDFs ({submissions.length})
              {pendingCount > 0 && (
                <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                  {pendingCount}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="mt-8">
          {tab === 'post' ? (
            <ProductUploadStudio
              mode="submit"
              onSaved={() => {
                loadMine()
                setTab('mine')
              }}
            />
          ) : (
            <div className="card-surface p-6">
              <h2 className="font-display text-lg font-bold text-slate-900">My Submitted PDFs ({submissions.length})</h2>
              <p className="mt-1 text-xs text-slate-500">
                Track whether your posted PDFs are awaiting Admin review or approved and live in NoteNest.
              </p>

              {submissions.length === 0 ? (
                <div className="py-12 text-center">
                  <FileText className="mx-auto h-10 w-10 text-slate-300" />
                  <p className="mt-3 text-sm font-semibold text-slate-700">You haven’t posted any PDFs yet.</p>
                  <button type="button" onClick={() => setTab('post')} className="btn-primary mt-4">
                    Post Your First PDF
                  </button>
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  {submissions.map((item) => (
                    <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
                      <div className="flex items-center gap-3.5 min-w-0">
                        {item.cover_image_url ? (
                          <img src={item.cover_image_url} alt={item.title} className="h-16 w-12 shrink-0 rounded-xl object-cover shadow-sm" />
                        ) : (
                          <div className="flex h-16 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
                            <FileText className="h-6 w-6" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-display text-sm font-bold text-slate-900">{item.title}</p>
                          <p className="text-xs text-slate-500">
                            {item.product_type === 'handwritten_notes' ? 'Handwritten Notes' : 'E-Book'} • {item.num_pages} pages • {formatINR(item.discount_price)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        {item.status === 'pending_review' && (
                          <span className="badge-pill bg-amber-100 text-amber-800">
                            <Clock className="h-3.5 w-3.5" /> Pending Admin Approval
                          </span>
                        )}
                        {item.status === 'published' && (
                          <Link to={`/product/${item.slug}`} className="badge-pill bg-emerald-100 text-emerald-700 hover:bg-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approved & Live →
                          </Link>
                        )}
                        {(item.status === 'draft' || item.status === 'taken_down') && (
                          <span className="badge-pill bg-rose-100 text-rose-700">
                            <XCircle className="h-3.5 w-3.5" /> Not Approved
                          </span>
                        )}

                        {item.status === 'pending_review' && (
                          <button
                            type="button"
                            onClick={() => withdrawSubmission(item.id)}
                            title="Withdraw submission"
                            className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
