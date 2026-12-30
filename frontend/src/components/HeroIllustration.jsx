import React from 'react'
import { BookOpen, FileText, Sparkles, CheckCircle2, Download, Laptop } from 'lucide-react'

export default function HeroIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-lg select-none py-4">
      {/* Ambient glow */}
      <div className="absolute -inset-4 rounded-full bg-gradient-to-tr from-brand-500/20 via-skyaccent-400/20 to-indigo-400/15 blur-3xl" />

      {/* Main Laptop + Digital Library Card */}
      <div className="relative rounded-3xl border border-white/80 bg-white/90 p-5 shadow-2xl shadow-brand-900/10 backdrop-blur-xl">
        {/* Laptop Top Bar */}
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[11px] font-semibold text-brand-700">
            <Laptop className="h-3.5 w-3.5" />
            notenest.in/library
          </div>
          <span className="text-[11px] font-semibold text-skyaccent-600">PDF Ready</span>
        </div>

        {/* SVG Scene: Laptop Screen displaying Open E-book + Handwritten Spiral Notebook + PDF Stack */}
        <div className="grid grid-cols-12 gap-3.5">
          {/* Left: E-book card */}
          <div className="col-span-6 rounded-2xl bg-gradient-to-br from-brand-700 via-brand-600 to-skyaccent-500 p-4 text-white shadow-lg">
            <div className="flex items-center justify-between">
              <span className="rounded-md bg-white/20 px-2 py-0.5 text-[10px] font-bold tracking-wide">E-BOOK PDF</span>
              <BookOpen className="h-4 w-4 text-skyaccent-100" />
            </div>
            <div className="mt-4 space-y-1.5">
              <div className="h-2 w-12 rounded-full bg-skyaccent-200" />
              <p className="font-display text-sm font-bold leading-tight">AI, ML & DSA Mastery</p>
              <p className="text-[11px] text-brand-100">342 Pages • Illustrated</p>
            </div>
            <div className="mt-4 space-y-1.5 rounded-xl bg-white/15 p-2.5">
              <div className="h-1.5 w-full rounded bg-white/60" />
              <div className="h-1.5 w-4/5 rounded bg-white/45" />
              <div className="h-1.5 w-2/3 rounded bg-white/35" />
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] font-semibold">
              <span>₹249</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-brand-700">
                <Download className="h-3 w-3" /> Instant
              </span>
            </div>
          </div>

          {/* Right: Spiral Handwritten Notebook */}
          <div className="col-span-6 flex flex-col gap-3">
            <div className="relative flex-1 rounded-2xl border-2 border-brand-100 bg-[#fdfcff] p-3.5 shadow-sm">
              {/* Spiral rings */}
              <div className="absolute -left-2 top-4 flex flex-col gap-2.5">
                {[0, 1, 2, 3, 4].map((i) => (
                  <span key={i} className="h-2 w-4 rounded-full border border-slate-400 bg-slate-200" />
                ))}
              </div>
              <div className="ml-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-skyaccent-100 px-2 py-0.5 text-[10px] font-bold text-skyaccent-700">
                  <Sparkles className="h-3 w-3" /> HANDWRITTEN
                </span>
                <p className="mt-2 font-display text-xs font-bold text-slate-800">OS & DBMS Topper Notes</p>
                {/* Ruled lines */}
                <div className="mt-2.5 space-y-2 border-l-2 border-rose-200 pl-2">
                  <div className="h-1.5 w-5/6 rounded bg-indigo-300/70" />
                  <div className="h-1.5 w-full rounded bg-slate-200" />
                  <div className="h-1.5 w-3/4 rounded bg-brand-300/70" />
                  <div className="h-1.5 w-4/5 rounded bg-slate-200" />
                </div>
              </div>
            </div>

            {/* Compact PDF Chip */}
            <div className="flex items-center gap-2.5 rounded-2xl border border-skyaccent-100 bg-gradient-to-r from-skyaccent-50 to-brand-50 p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow">
                <FileText className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-800">GATE_CS_Formula.pdf</p>
                <p className="text-[11px] text-slate-500">148 Pages • Verified</p>
              </div>
            </div>
          </div>
        </div>

        {/* Laptop Base Bar */}
        <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-900 px-4 py-2.5 text-xs text-white">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            Secure Time-Limited PDF Downloads
          </span>
          <span className="rounded-md bg-brand-600 px-2 py-0.5 text-[11px] font-bold">UPI / Card</span>
        </div>
      </div>

      {/* Floating Badge Top-Right */}
      <div className="animate-float absolute -right-3 -top-2 hidden rounded-2xl border border-brand-100 bg-white px-3.5 py-2.5 shadow-xl sm:flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 font-bold text-xs">
          4.9★
        </div>
        <div>
          <p className="text-xs font-bold text-slate-900">12,400+ Students</p>
          <p className="text-[11px] text-slate-500">Learning smarter daily</p>
        </div>
      </div>

      {/* Floating Badge Bottom-Left */}
      <div className="animate-float-delayed absolute -bottom-3 -left-3 hidden rounded-2xl border border-skyaccent-100 bg-white px-3.5 py-2.5 shadow-xl sm:flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
          <FileText className="h-4 w-4" />
        </div>
        <div>
          <p className="text-xs font-bold text-slate-900">Free Sample Preview</p>
          <p className="text-[11px] text-slate-500">Check pages before buying</p>
        </div>
      </div>
    </div>
  )
}
