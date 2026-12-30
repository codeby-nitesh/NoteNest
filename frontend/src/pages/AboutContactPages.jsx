import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BookOpen, Users, ShieldCheck, Sparkles, Mail, ChevronDown, Send } from 'lucide-react'
import { api } from '../api/client'
import { useToast } from '../context/ToastContext'

export function AboutPage() {
  return (
    <div className="min-h-screen bg-slate-50/70 pb-16">
      <section className="bg-gradient-to-br from-brand-900 via-brand-800 to-skyaccent-700 py-16 text-white">
        <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold">
            <Sparkles className="h-3.5 w-3.5" /> Our Mission
          </span>
          <h1 className="mt-4 font-display text-4xl font-extrabold sm:text-5xl">
            Making Quality Educational Resources Affordable & Accessible
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-brand-100 sm:text-base">
            NoteNest empowers students across India to discover curated E-books and crystal-clear handwritten notes from
            university toppers — while helping student creators monetize their own hard work ethically.
          </p>
        </div>
      </section>

      <section className="mx-auto -mt-10 max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {[
            { icon: BookOpen, title: 'Affordable Digital Knowledge', desc: 'Textbooks shouldn’t drain a student’s budget. Our curated PDFs & topper notebooks start at just ₹89.' },
            { icon: Users, title: 'By Students, For Students', desc: 'Approved college rankers & educators earn 85% royalties whenever their handwritten notes help someone pass an exam.' },
            { icon: ShieldCheck, title: 'Verified & Copyright-Safe', desc: 'Protected private downloads, sample previews before purchase, and proactive DMCA compliance.' },
          ].map((item, i) => (
            <div key={i} className="card-surface p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
                <item.icon className="h-6 w-6" />
              </div>
              <h2 className="mt-4 font-display text-lg font-bold text-slate-900">{item.title}</h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Link to="/ebooks" className="btn-primary !px-6 !py-3">Explore Marketplace</Link>
          <Link to="/contact" className="btn-secondary !px-6 !py-3">Contact Support & FAQs</Link>
        </div>
      </section>
    </div>
  )
}

export function ContactPage() {
  const { pushToast } = useToast()
  const [faqs, setFaqs] = useState([])
  const [openFaq, setOpenFaq] = useState(0)
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [sending, setSending] = useState(false)

  useEffect(() => {
    api.get('/api/faqs').then((r) => setFaqs(r.data.faqs || [])).catch(() => {})
  }, [])

  const submitForm = async (e) => {
    e.preventDefault()
    setSending(true)
    try {
      const res = await api.post('/api/contact', form)
      pushToast(res.data.message)
      setForm({ name: '', email: '', subject: '', message: '' })
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Could not send message.', 'error')
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50/70 py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h1 className="font-display text-3xl font-extrabold text-slate-900">Contact Us & FAQs</h1>
          <p className="mt-2 text-sm text-slate-600">Questions about downloads, payments, seller approvals, or copyright? We’re here to help.</p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Contact Form */}
          <div className="card-surface p-6 lg:col-span-6">
            <h2 className="font-display text-lg font-bold text-slate-900">Send Us a Message</h2>
            <p className="mt-1 flex items-center gap-2 text-xs text-brand-700 font-semibold">
              <Mail className="h-4 w-4" /> Direct Support: support@notenest.in
            </p>
            <form onSubmit={submitForm} className="mt-5 space-y-4">
              <input type="text" required placeholder="Your Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field" />
              <input type="email" required placeholder="Your Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-field" />
              <input type="text" required placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="input-field" />
              <textarea rows={5} required placeholder="How can we help you?" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="input-field" />
              <button type="submit" disabled={sending} className="btn-primary w-full !py-3">
                <Send className="h-4 w-4" /> {sending ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          </div>

          {/* FAQ Accordion */}
          <div className="card-surface p-6 lg:col-span-6">
            <h2 className="font-display text-lg font-bold text-slate-900">Frequently Asked Questions</h2>
            <div className="mt-4 space-y-3">
              {faqs.map((item, idx) => (
                <div key={idx} className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/70">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                    className="flex w-full items-center justify-between px-4 py-3.5 text-left text-xs font-bold text-slate-900"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-brand-600 transition ${openFaq === idx ? 'rotate-180' : ''}`} />
                  </button>
                  {openFaq === idx && (
                    <div className="border-t border-slate-200 bg-white px-4 py-3 text-xs leading-relaxed text-slate-600">
                      {item.a}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function PolicyPage() {
  const { type } = useParams()
  const policies = {
    privacy: {
      title: 'Privacy Policy',
      body: 'NoteNest collects only the minimum account data required to process orders, secure your digital PDF library, and prevent unauthorized file sharing. Payment details are handled securely via Razorpay; we never store card numbers or UPI PINs.',
    },
    terms: {
      title: 'Terms of Service',
      body: 'All E-books and Handwritten Notes purchased on NoteNest are licensed for personal educational study. Redistributing, reselling, or publicly sharing purchased PDFs is strictly prohibited.',
    },
    refund: {
      title: 'Digital Refund Policy',
      body: 'Because digital PDFs are unlocked instantaneously after verified payment, refunds are evaluated only in cases of duplicate payments, corrupted files, or materially misdescribed study materials reported within 48 hours of purchase.',
    },
    copyright: {
      title: 'Copyright & DMCA Takedown Policy',
      body: 'Sellers may only upload original study notes or material they are authorized to distribute. Rights holders can file a takedown report directly from any product page or by emailing compliance@notenest.in. Verified claims result in swift content takedown.',
    },
  }
  const doc = policies[type] || policies.privacy
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <div className="card-surface p-8">
        <h1 className="font-display text-3xl font-extrabold text-slate-900">{doc.title}</h1>
        <p className="mt-4 text-sm leading-relaxed text-slate-600">{doc.body}</p>
        <Link to="/" className="btn-secondary mt-8">← Back to Homepage</Link>
      </div>
    </div>
  )
}
