import React, { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { BookOpen, Mail, Lock, User, Phone, ShieldCheck, CheckCircle2 } from 'lucide-react'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

export function LoginPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const redirect = searchParams.get('redirect') || '/dashboard'
  const { loginUser } = useAuth()
  const { pushToast } = useToast()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await loginUser(email, password)
      pushToast('Welcome back to NoteNest!')
      navigate(redirect)
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Login failed.', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-[82vh] items-center justify-center bg-gradient-to-br from-brand-50 via-white to-skyaccent-50 px-4 py-12">
      <div className="card-surface w-full max-w-md p-8">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-700 to-skyaccent-500 text-white shadow-lg">
            <BookOpen className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-slate-900">Welcome Back</h1>
          <p className="mt-1 text-xs text-slate-500">Sign in to read your purchased PDFs, wishlist & post study notes.</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-700">Email Address</label>
            <div className="relative mt-1">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="input-field !pl-10" />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">Password</label>
              <Link to="/forgot-password" className="text-xs font-semibold text-brand-600 hover:underline">Forgot password?</Link>
            </div>
            <div className="relative mt-1">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="input-field !pl-10" />
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full !py-3">
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-600">
          New to NoteNest? <Link to="/register" className="font-bold text-brand-700 hover:underline">Create an account</Link>
        </p>
        <p className="mt-2 text-center text-[11px] text-slate-400">
          Administrator? <Link to="/admin/login" className="font-semibold text-brand-700 hover:underline">Admin Portal</Link>
        </p>
      </div>
    </div>
  )
}

export function RegisterPage() {
  const navigate = useNavigate()
  const { registerUser } = useAuth()
  const { pushToast } = useToast()

  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' })
  const [loading, setLoading] = useState(false)
  const [verifyToken, setVerifyToken] = useState('')

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      const res = await registerUser(form)
      setVerifyToken(res.verification_token_demo || '')
      pushToast('Account created! Verify your email below or jump straight into NoteNest.')
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Registration failed.', 'error')
    } finally {
      setLoading(false)
    }
  }

  const verifyNow = async () => {
    try {
      await api.post('/api/auth/verify-email', { token: verifyToken })
      pushToast('Email verified successfully!')
      navigate('/dashboard')
    } catch {
      pushToast('Verification failed.', 'error')
    }
  }

  return (
    <div className="flex min-h-[82vh] items-center justify-center bg-gradient-to-br from-brand-50 via-white to-skyaccent-50 px-4 py-12">
      <div className="card-surface w-full max-w-md p-8">
        <h1 className="font-display text-2xl font-extrabold text-slate-900 text-center">Create Your NoteNest Account</h1>
        <p className="mt-1 text-center text-xs text-slate-500">Join thousands of students buying & selling study notes.</p>

        {verifyToken ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
            <h2 className="mt-3 font-display text-base font-bold text-emerald-900">Verify Your Email</h2>
            <p className="mt-1 text-xs text-emerald-800">Click below to confirm your email address instantly.</p>
            <button type="button" onClick={verifyNow} className="btn-primary mt-4 w-full">
              Verify Email & Enter Dashboard
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-700">Full Name</label>
              <div className="relative mt-1">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ananya Sharma" className="input-field !pl-10" />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Email Address</label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@college.edu" className="input-field !pl-10" />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Phone (optional)</label>
              <div className="relative mt-1">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98765 43210" className="input-field !pl-10" />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700">Password</label>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input type="password" required minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="At least 6 characters" className="input-field !pl-10" />
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full !py-3">
              {loading ? 'Creating Account...' : 'Create Free Account'}
            </button>
          </form>
        )}

        <p className="mt-5 text-center text-xs text-slate-600">
          Already have an account? <Link to="/login" className="font-bold text-brand-700 hover:underline">Sign In</Link>
        </p>
      </div>
    </div>
  )
}

export function ForgotResetPasswordPage() {
  const navigate = useNavigate()
  const { pushToast } = useToast()
  const [step, setStep] = useState('forgot')
  const [email, setEmail] = useState('')
  const [token, setToken] = useState('')
  const [newPassword, setNewPassword] = useState('')

  const requestReset = async (e) => {
    e.preventDefault()
    try {
      const res = await api.post('/api/auth/forgot-password', { email })
      pushToast(res.data.message)
      if (res.data.reset_token_demo) {
        setToken(res.data.reset_token_demo)
        setStep('reset')
      }
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Request failed.', 'error')
    }
  }

  const submitReset = async (e) => {
    e.preventDefault()
    try {
      const res = await api.post('/api/auth/reset-password', { token, new_password: newPassword })
      pushToast(res.data.message)
      navigate('/login')
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Reset failed.', 'error')
    }
  }

  return (
    <div className="flex min-h-[78vh] items-center justify-center bg-slate-50 px-4 py-12">
      <div className="card-surface w-full max-w-md p-8">
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          {step === 'forgot' ? 'Reset Your Password' : 'Choose a New Password'}
        </h1>
        {step === 'forgot' ? (
          <form onSubmit={requestReset} className="mt-5 space-y-4">
            <p className="text-xs text-slate-500">Enter your registered email address to receive a secure password reset token.</p>
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@student.in" className="input-field" />
            <button type="submit" className="btn-primary w-full">Send Reset Token</button>
          </form>
        ) : (
          <form onSubmit={submitReset} className="mt-5 space-y-4">
            <p className="text-xs text-emerald-700 font-medium">Reset token issued! Enter your new password below.</p>
            <input type="text" required value={token} onChange={(e) => setToken(e.target.value)} placeholder="Reset Token" className="input-field font-mono text-xs" />
            <input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (min 6 chars)" className="input-field" />
            <button type="submit" className="btn-primary w-full">Update Password</button>
          </form>
        )}
      </div>
    </div>
  )
}

export function AdminLoginPage() {
  const navigate = useNavigate()
  const { loginAdmin } = useAuth()
  const { pushToast } = useToast()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await loginAdmin(email, password)
      pushToast('Authenticated into NoteNest Admin Panel.')
      navigate('/admin')
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Invalid administrator credentials.', 'error')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-950 via-brand-950 to-slate-900 px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900/90 p-8 text-white shadow-2xl backdrop-blur-xl">
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-skyaccent-500 shadow-lg">
            <ShieldCheck className="h-7 w-7 text-white" />
          </div>
          <span className="mt-4 inline-block rounded-full bg-brand-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-300">
            Protected Admin Portal
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold">NoteNest Admin Sign In</h1>
          <p className="mt-1 text-xs text-slate-400">Separate role-isolated authentication strictly for platform administrators.</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-300">Admin Email</label>
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter admin email"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-brand-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-300">Admin Password</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter admin password"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-brand-500 focus:outline-none"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full !py-3">
            {loading ? 'Verifying Admin Session...' : 'Access Admin Dashboard'}
          </button>
        </form>

        <div className="mt-5 text-center">
          <Link to="/" className="text-xs text-slate-400 hover:text-white">← Return to NoteNest Storefront</Link>
        </div>
      </div>
    </div>
  )
}
