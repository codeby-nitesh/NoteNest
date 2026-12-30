import React from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Mail, ShieldCheck, Github, Twitter, Linkedin, Instagram } from 'lucide-react'

export default function Footer() {
  return (
    <footer className="border-t border-brand-100 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div>
            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand-600 to-skyaccent-500 text-white">
                <BookOpen className="h-5 w-5" />
              </div>
              <span className="font-display text-xl font-extrabold text-white">
                Note<span className="text-skyaccent-400">Nest</span>
              </span>
            </Link>
            <p className="mt-3 text-sm font-semibold text-brand-300">Your Knowledge, Just a Click Away.</p>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              India's student-first digital marketplace for high-quality E-books, neat handwritten topper notes,
              and exam-ready academic PDFs.
            </p>
            <div className="mt-5 flex items-center gap-3">
              {[Twitter, Instagram, Linkedin, Github].map((Icon, idx) => (
                <a
                  key={idx}
                  href="#social"
                  onClick={(e) => e.preventDefault()}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-slate-400 transition hover:bg-brand-600 hover:text-white"
                >
                  <Icon className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>

          {/* Marketplace */}
          <div>
            <h4 className="font-display text-sm font-bold text-white">Marketplace</h4>
            <ul className="mt-4 space-y-2.5 text-xs">
              <li><Link to="/ebooks" className="hover:text-skyaccent-400">Explore E-Books</Link></li>
              <li><Link to="/notes" className="hover:text-skyaccent-400">Handwritten Notes</Link></li>
              <li><Link to="/ebooks?category=computer-science" className="hover:text-skyaccent-400">Computer Science</Link></li>
              <li><Link to="/ebooks?category=ai-ml" className="hover:text-skyaccent-400">AI & Machine Learning</Link></li>
              <li><Link to="/notes?course=B.Tech" className="hover:text-skyaccent-400">B.Tech & BCA/MCA Notes</Link></li>
              <li><Link to="/submit-pdf" className="hover:text-skyaccent-400">Post Your PDF</Link></li>
            </ul>
          </div>

          {/* Company & Support */}
          <div>
            <h4 className="font-display text-sm font-bold text-white">Company & Policies</h4>
            <ul className="mt-4 space-y-2.5 text-xs">
              <li><Link to="/about" className="hover:text-skyaccent-400">About NoteNest</Link></li>
              <li><Link to="/contact" className="hover:text-skyaccent-400">Contact & FAQs</Link></li>
              <li><Link to="/policy/privacy" className="hover:text-skyaccent-400">Privacy Policy</Link></li>
              <li><Link to="/policy/terms" className="hover:text-skyaccent-400">Terms of Service</Link></li>
              <li><Link to="/policy/refund" className="hover:text-skyaccent-400">Digital Refund Policy</Link></li>
              <li><Link to="/policy/copyright" className="hover:text-skyaccent-400">Copyright & DMCA Takedown</Link></li>
            </ul>
          </div>

          {/* Contact & Admin */}
          <div>
            <h4 className="font-display text-sm font-bold text-white">Contact & Portals</h4>
            <div className="mt-4 space-y-3 text-xs">
              <p className="flex items-center gap-2 text-slate-400">
                <Mail className="h-4 w-4 text-skyaccent-400" /> support@notenest.in
              </p>
              <p className="text-slate-400">Payments secured by Razorpay • UPI • Cards • NetBanking</p>
              <div className="pt-2">
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-brand-500 hover:text-white"
                >
                  <ShieldCheck className="h-4 w-4 text-brand-400" /> Admin Panel Login
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-800/80 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>© {new Date().getFullYear()} NoteNest Digital Learning Marketplace. All rights reserved.</p>
          <p>Built for students, educators, and verified note creators across India.</p>
        </div>
      </div>
    </footer>
  )
}
