import React, { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ShieldCheck,
  CreditCard,
  Smartphone,
  Landmark,
  CheckCircle2,
  Library,
  Lock,
  Tag,
  ExternalLink,
  Copy,
  Clock,
  Zap,
} from 'lucide-react'
import { api, formatINR } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'

const DEFAULT_RAZORPAY_ME_URL = 'https://razorpay.me/@niteshprajapati'

export default function CheckoutPage() {
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const { cart, refreshCart } = useCart()
  const { pushToast } = useToast()

  const [couponCode, setCouponCode] = useState(searchParams.get('coupon') || '')
  const [paymentMethod, setPaymentMethod] = useState('razorpay_me')
  const [razorpayMeUrl, setRazorpayMeUrl] = useState(DEFAULT_RAZORPAY_ME_URL)
  const [processing, setProcessing] = useState(false)

  // Active checkout modal states
  const [pendingRazorpayMe, setPendingRazorpayMe] = useState(null)
  const [paymentRef, setPaymentRef] = useState('')
  const [payerNote, setPayerNote] = useState('')
  const [pendingSandbox, setPendingSandbox] = useState(null)

  // Post-submission states
  const [completedOrder, setCompletedOrder] = useState(null)
  const [awaitingVerificationOrder, setAwaitingVerificationOrder] = useState(null)

  useEffect(() => {
    api
      .get('/api/payments/config')
      .then((r) => {
        if (r.data?.razorpay_me_url) setRazorpayMeUrl(r.data.razorpay_me_url)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (user) {
      refreshCart(couponCode)
    }
  }, [user])

  const copyText = (text, label) => {
    navigator.clipboard?.writeText(String(text)).catch(() => {})
    pushToast(`${label} copied!`, 'info')
  }

  const applyCoupon = async () => {
    if (!couponCode.trim()) return
    try {
      await api.post('/api/cart/apply-coupon', { code: couponCode.trim().toUpperCase() })
      await refreshCart(couponCode.trim().toUpperCase())
      pushToast(`Coupon ${couponCode.trim().toUpperCase()} applied!`)
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Invalid coupon.', 'error')
    }
  }

  const startPayment = async () => {
    setProcessing(true)
    try {
      const res = await api.post('/api/checkout/create-order', {
        coupon_code: cart.coupon_code || couponCode.trim() || null,
        payment_method: paymentMethod,
      })
      const { order, gateway } = res.data
      const activeMeUrl = gateway.razorpay_me_url || razorpayMeUrl

      if (paymentMethod === 'razorpay_me') {
        setPendingRazorpayMe({ order, gateway, payUrl: activeMeUrl })
        setPaymentRef('')
        setPayerNote('')
      } else if (gateway.mode === 'razorpay_live' && window.Razorpay) {
        const rzp = new window.Razorpay({
          key: gateway.razorpay_key_id,
          amount: gateway.amount_paise,
          currency: gateway.currency,
          name: 'NoteNest Marketplace',
          description: `Order ${order.order_number}`,
          order_id: gateway.razorpay_order_id,
          prefill: { name: user.name, email: user.email, contact: user.phone || '' },
          theme: { color: '#6d28d9' },
          handler: async (response) => {
            await verifyServerSignature(order.id, response)
          },
        })
        rzp.open()
      } else {
        setPendingSandbox({ order, gateway })
      }
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Could not initialize payment.', 'error')
    } finally {
      setProcessing(false)
    }
  }

  const submitRazorpayMeReference = async (e) => {
    e.preventDefault()
    if (!pendingRazorpayMe) return
    setProcessing(true)
    try {
      const res = await api.post('/api/payments/razorpay-me/submit-reference', {
        order_id: pendingRazorpayMe.order.id,
        payment_reference: paymentRef.trim(),
        payer_note: payerNote.trim() || null,
      })
      setPendingRazorpayMe(null)
      if (res.data.verified) {
        setCompletedOrder(res.data.order)
        await refreshCart()
        pushToast('Payment verified with Razorpay! PDFs unlocked in My Library.')
      } else {
        setAwaitingVerificationOrder(res.data.order)
        pushToast('Payment reference submitted for verification!', 'info')
      }
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Could not submit payment reference.', 'error')
    } finally {
      setProcessing(false)
    }
  }

  const verifyServerSignature = async (orderId, rpProof) => {
    setProcessing(true)
    try {
      const res = await api.post('/api/payments/verify', {
        order_id: orderId,
        razorpay_order_id: rpProof.razorpay_order_id,
        razorpay_payment_id: rpProof.razorpay_payment_id,
        razorpay_signature: rpProof.razorpay_signature,
        method: paymentMethod,
      })
      setCompletedOrder(res.data.order)
      setPendingSandbox(null)
      await refreshCart()
      pushToast('Payment verified securely! Your PDFs are ready in My Library.')
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Payment verification failed.', 'error')
    } finally {
      setProcessing(false)
    }
  }

  const completeSandboxGateway = async () => {
    if (!pendingSandbox) return
    setProcessing(true)
    try {
      const proofRes = await api.post(`/api/payments/razorpay/sandbox-authorize/${pendingSandbox.order.id}`)
      await verifyServerSignature(pendingSandbox.order.id, proofRes.data)
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Gateway authorization failed.', 'error')
      setProcessing(false)
    }
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold">Please log in to complete checkout</h1>
        <Link to="/login?redirect=/checkout" className="btn-primary mt-5">Login to Continue</Link>
      </div>
    )
  }

  // Awaiting Verification Screen (for razorpay.me/@niteshprajapati until webhook or admin confirms receipt)
  if (awaitingVerificationOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14">
        <div className="card-surface p-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-600">
            <Clock className="h-9 w-9" />
          </div>
          <span className="mt-4 inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">
            Awaiting Server / Admin Verification
          </span>
          <h1 className="mt-3 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Payment Reference Received!
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            For security, NoteNest never unlocks paid PDFs until your payment to{' '}
            <strong className="text-brand-700">razorpay.me/@niteshprajapati</strong> is verified on our backend or approved by Admin.
            Once confirmed, all PDFs automatically unlock in <strong>My Library</strong>.
          </p>

          <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50 p-5 text-left text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500">Order ID</span>
              <span className="font-mono font-bold text-slate-900">{awaitingVerificationOrder.order_number}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Submitted Payment ID / UTR</span>
              <span className="font-mono font-bold text-brand-700">{awaitingVerificationOrder.razorpay_payment_id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Status</span>
              <span className="font-bold uppercase text-amber-700">Pending Verification</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
              <span>Order Total</span>
              <span>{formatINR(awaitingVerificationOrder.total_amount)}</span>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/dashboard?tab=orders" className="btn-primary !px-6 !py-3">
              Track Order Status
            </Link>
            <Link to="/dashboard?tab=library" className="btn-secondary !py-3">
              <Library className="h-4 w-4" /> My Library
            </Link>
          </div>
        </div>
      </div>
    )
  }

  // Verified & Unlocked Confirmation Screen
  if (completedOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14">
        <div className="card-surface p-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <span className="mt-4 inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
            Backend Payment Verified
          </span>
          <h1 className="mt-3 font-display text-3xl font-extrabold text-slate-900">Order Confirmed!</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your digital study materials have been added to <strong>My Library</strong> and are ready to read inside the protected NoteNest Web Reader.
          </p>

          <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50 p-5 text-left text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500">Order ID</span>
              <span className="font-bold text-slate-900">{completedOrder.order_number}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Payment ID</span>
              <span className="font-mono font-semibold text-slate-800">{completedOrder.razorpay_payment_id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Method</span>
              <span className="uppercase font-semibold text-brand-700">{completedOrder.payment_method}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
              <span>Amount Paid</span>
              <span>{formatINR(completedOrder.total_amount)}</span>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/dashboard?tab=library" className="btn-primary !px-6 !py-3">
              <Library className="h-4 w-4" /> Open My Library & Read Online
            </Link>
            <Link to="/ebooks" className="btn-secondary !py-3">
              Continue Browsing
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50/70 py-10">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <h1 className="font-display text-3xl font-extrabold text-slate-900">Secure Checkout</h1>
        <p className="mt-1 text-sm text-slate-600">
          Pay instantly via <strong>razorpay.me/@niteshprajapati</strong> (UPI, Cards, Net Banking) or Razorpay Gateway.
        </p>

        {cart.items.length === 0 ? (
          <div className="mt-8 rounded-3xl bg-white p-12 text-center shadow-sm">
            <p className="font-display text-lg font-bold text-slate-800">No items in cart to check out.</p>
            <Link to="/ebooks" className="btn-primary mt-5">Browse E-Books & Notes</Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Payment Method */}
            <div className="space-y-6 lg:col-span-7">
              <div className="card-surface p-6">
                <h2 className="font-display text-lg font-bold text-slate-900">1. Student Account</h2>
                <div className="mt-3 rounded-xl bg-slate-50 p-4 text-xs text-slate-700">
                  <p className="font-bold text-slate-900">{user.name}</p>
                  <p className="mt-0.5 text-slate-500">{user.email}</p>
                  <p className="mt-1 text-emerald-700 font-semibold">Digital PDFs will be licensed to this account’s Library.</p>
                </div>
              </div>

              <div className="card-surface p-6">
                <h2 className="font-display text-lg font-bold text-slate-900">2. Choose Payment Method (Razorpay)</h2>

                {/* Featured Personalised Razorpay.me Option */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod('razorpay_me')}
                  className={`mt-4 flex w-full items-start gap-3.5 rounded-2xl border-2 p-4 text-left transition ${
                    paymentMethod === 'razorpay_me'
                      ? 'border-brand-600 bg-gradient-to-r from-brand-50 via-white to-skyaccent-50 ring-2 ring-brand-200'
                      : 'border-slate-200 bg-white hover:border-brand-300'
                  }`}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-700 to-skyaccent-500 text-white shadow">
                    <Zap className="h-5 w-5" />
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-slate-900">Instant Pay via Razorpay.me</p>
                      <span className="badge-pill bg-emerald-100 text-emerald-700">Recommended</span>
                    </div>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-brand-700">razorpay.me/@niteshprajapati</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Accepts UPI (GPay, PhonePe, Paytm), Debit/Credit Cards & Net Banking directly via Nitesh Prajapati’s verified Razorpay page.
                    </p>
                  </div>
                </button>

                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    { id: 'upi', icon: Smartphone, title: 'Razorpay UPI', desc: 'Gateway HMAC Checkout' },
                    { id: 'card', icon: CreditCard, title: 'Debit / Credit Card', desc: 'Visa, Mastercard, RuPay' },
                    { id: 'netbanking', icon: Landmark, title: 'Net Banking', desc: 'All Indian banks' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`flex items-start gap-2.5 rounded-2xl border p-3.5 text-left transition ${
                        paymentMethod === m.id
                          ? 'border-brand-600 bg-brand-50/70 ring-2 ring-brand-200'
                          : 'border-slate-200 bg-white hover:border-brand-300'
                      }`}
                    >
                      <m.icon className={`mt-0.5 h-4.5 w-4.5 shrink-0 ${paymentMethod === m.id ? 'text-brand-700' : 'text-slate-400'}`} />
                      <div>
                        <p className="text-xs font-bold text-slate-900">{m.title}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500">{m.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="mt-5 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>All orders are verified securely on our backend via Razorpay API / HMAC signatures / Admin confirmation before unlocking PDFs.</span>
                </div>
              </div>
            </div>

            {/* Order Summary */}
            <div className="lg:col-span-5">
              <div className="card-surface p-6">
                <h2 className="font-display text-lg font-bold text-slate-900">Order Summary ({cart.count})</h2>
                <div className="mt-4 space-y-3">
                  {cart.items.map(({ product }) => (
                    <div key={product.id} className="flex items-center gap-3 text-xs">
                      <img src={product.cover_image_url} alt={product.title} className="h-14 w-11 rounded-lg object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold text-slate-800">{product.title}</p>
                        <p className="text-slate-500">{product.num_pages} Pages PDF</p>
                      </div>
                      <span className="font-bold text-slate-900">{formatINR(product.discount_price)}</span>
                    </div>
                  ))}
                </div>

                <div className="mt-5 flex gap-2 border-t border-slate-100 pt-4">
                  <div className="relative flex-1">
                    <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="Coupon code (WELCOME15)"
                      className="input-field !pl-8 uppercase"
                    />
                  </div>
                  <button type="button" onClick={applyCoupon} className="btn-secondary">Apply</button>
                </div>

                <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatINR(cart.subtotal)}</span>
                  </div>
                  {cart.discount_amount > 0 && (
                    <div className="flex justify-between font-semibold text-emerald-600">
                      <span>Discount ({cart.coupon_code})</span>
                      <span>-{formatINR(cart.discount_amount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-slate-100 pt-3 font-display text-xl font-extrabold text-slate-900">
                    <span>Total</span>
                    <span>{formatINR(cart.total_amount)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={processing}
                  onClick={startPayment}
                  className="btn-primary mt-6 w-full !py-3.5"
                >
                  {processing
                    ? 'Creating Order...'
                    : paymentMethod === 'razorpay_me'
                    ? `Proceed to Pay ${formatINR(cart.total_amount)} via Razorpay.me`
                    : `Pay ${formatINR(cart.total_amount)} Securely`}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* PERSONALISED RAZORPAY.ME PAYMENT MODAL */}
      {pendingRazorpayMe && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="bg-gradient-to-r from-brand-800 via-brand-700 to-skyaccent-600 px-6 py-5 text-white">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-skyaccent-200">
                    Personalised Razorpay Instant Link
                  </p>
                  <h3 className="font-display text-lg font-extrabold">Pay via razorpay.me/@niteshprajapati</h3>
                </div>
                <span className="font-display text-2xl font-extrabold">{formatINR(pendingRazorpayMe.order.total_amount)}</span>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {/* Step 1: Copy Amount & Order ID + Open razorpay.me/@niteshprajapati */}
              <div className="rounded-2xl border border-brand-100 bg-brand-50/60 p-4 space-y-2.5 text-xs">
                <p className="font-bold text-brand-900">Step 1: Complete Payment on Razorpay.me</p>
                <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 border border-brand-100">
                  <span className="text-slate-500">Exact Amount to Pay:</span>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-extrabold text-slate-900">
                      {formatINR(pendingRazorpayMe.order.total_amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(pendingRazorpayMe.order.total_amount, 'Amount')}
                      className="rounded-md p-1 text-brand-600 hover:bg-brand-50"
                      title="Copy amount"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 border border-brand-100">
                  <span className="text-slate-500">Order Reference (add in Note):</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-brand-700">{pendingRazorpayMe.order.order_number}</span>
                    <button
                      type="button"
                      onClick={() => copyText(pendingRazorpayMe.order.order_number, 'Order ID')}
                      className="rounded-md p-1 text-brand-600 hover:bg-brand-50"
                      title="Copy Order ID"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <a
                  href={pendingRazorpayMe.payUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary mt-2 w-full !py-3"
                >
                  Open razorpay.me/@niteshprajapati to Pay {formatINR(pendingRazorpayMe.order.total_amount)}
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>

              {/* Step 2: Submit Razorpay Payment ID / UTR for Backend Verification */}
              <form onSubmit={submitRazorpayMeReference} className="space-y-3">
                <p className="text-xs font-bold text-slate-900">Step 2: Submit Razorpay Payment ID / UPI UTR for Verification</p>
                <input
                  type="text"
                  required
                  minLength={5}
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="Enter Razorpay Payment ID (pay_...) or 12-digit UPI UTR"
                  className="input-field font-mono text-xs"
                />
                <input
                  type="text"
                  value={payerNote}
                  onChange={(e) => setPayerNote(e.target.value)}
                  placeholder="Optional: Payer name or UPI app used (GPay / PhonePe / Paytm)"
                  className="input-field text-xs"
                />
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setPendingRazorpayMe(null)}
                    className="btn-subtle flex-1"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={processing}
                    className="btn-primary flex-[2] !py-2.5"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {processing ? 'Submitting...' : 'Submit Payment ID for Verification'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* RAZORPAY SANDBOX VERIFICATION MODAL (for standard gateway testing) */}
      {pendingSandbox && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="bg-gradient-to-r from-brand-800 to-skyaccent-600 px-6 py-5 text-white">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-skyaccent-200">Razorpay Checkout</p>
                  <h3 className="font-display text-lg font-extrabold">NoteNest Marketplace</h3>
                </div>
                <span className="font-display text-xl font-extrabold">{formatINR(pendingSandbox.order.total_amount)}</span>
              </div>
              <p className="mt-1 font-mono text-[11px] text-brand-100">
                Gateway Order: {pendingSandbox.gateway.razorpay_order_id}
              </p>
            </div>

            <div className="p-6">
              <div className="rounded-2xl border border-brand-100 bg-brand-50/60 p-4 text-xs text-slate-700">
                <p className="font-bold text-brand-900">Signed Sandbox Gateway Mode</p>
                <p className="mt-1 leading-relaxed">
                  Click below to authorize via <strong>{paymentMethod.toUpperCase()}</strong>. Our backend will verify the cryptographic HMAC-SHA256 payment signature before marking order <strong>{pendingSandbox.order.order_number}</strong> as paid.
                </p>
              </div>

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={processing}
                  onClick={completeSandboxGateway}
                  className="btn-primary w-full !py-3"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {processing ? 'Verifying Signature on Server...' : `Authorize & Verify ${formatINR(pendingSandbox.order.total_amount)}`}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingSandbox(null)}
                  className="btn-subtle w-full"
                >
                  Cancel Payment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
