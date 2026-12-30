import React from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { CartProvider } from './context/CartContext'

import Navbar from './components/Navbar'
import Footer from './components/Footer'
import CartDrawer from './components/CartDrawer'

import HomePage from './pages/HomePage'
import EbooksPage from './pages/EbooksPage'
import HandwrittenNotesPage from './pages/HandwrittenNotesPage'
import ProductDetailPage from './pages/ProductDetailPage'
import CartPage from './pages/CartPage'
import CheckoutPage from './pages/CheckoutPage'
import { LoginPage, RegisterPage, ForgotResetPasswordPage, AdminLoginPage } from './pages/AuthPages'
import UserDashboardPage from './pages/UserDashboardPage'
import SubmitPdfPage from './pages/SubmitPdfPage'
import AdminDashboardPage from './pages/AdminDashboardPage'
import SecurePdfReaderPage from './pages/SecurePdfReaderPage'
import { AboutPage, ContactPage, PolicyPage } from './pages/AboutContactPages'

function AppShell() {
  const { pathname } = useLocation()
  const isStandaloneLayout = pathname.startsWith('/admin') || pathname.startsWith('/reader')

  return (
    <div className="flex min-h-screen flex-col">
      {!isStandaloneLayout && <Navbar />}
      {!isStandaloneLayout && <CartDrawer />}
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/ebooks" element={<EbooksPage />} />
          <Route path="/notes" element={<HandwrittenNotesPage />} />
          <Route path="/product/:slug" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotResetPasswordPage />} />
          <Route path="/dashboard" element={<UserDashboardPage />} />
          <Route path="/reader/:productId" element={<SecurePdfReaderPage />} />
          <Route path="/submit-pdf" element={<SubmitPdfPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/policy/:type" element={<PolicyPage />} />

          {/* Isolated Admin Panel Routes */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
        </Routes>
      </div>
      {!isStandaloneLayout && <Footer />}
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <AppShell />
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
