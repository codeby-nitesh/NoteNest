import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../api/client'
import { useAuth } from './AuthContext'
import { useToast } from './ToastContext'

const CartContext = createContext(null)

export function CartProvider({ children }) {
  const { user } = useAuth()
  const { pushToast } = useToast()
  const [cart, setCart] = useState({ items: [], count: 0, subtotal: 0, discount_amount: 0, total_amount: 0 })
  const [wishlistIds, setWishlistIds] = useState(new Set())
  const [drawerOpen, setDrawerOpen] = useState(false)

  const refreshCart = useCallback(async (couponCode = '') => {
    if (!user) {
      setCart({ items: [], count: 0, subtotal: 0, discount_amount: 0, total_amount: 0 })
      return
    }
    try {
      const res = await api.get('/api/cart', { params: couponCode ? { coupon_code: couponCode } : {} })
      setCart(res.data)
    } catch {}
  }, [user])

  const refreshWishlist = useCallback(async () => {
    if (!user) {
      setWishlistIds(new Set())
      return
    }
    try {
      const res = await api.get('/api/wishlist')
      setWishlistIds(new Set((res.data.items || []).map((i) => i.id)))
    } catch {}
  }, [user])

  useEffect(() => {
    refreshCart()
    refreshWishlist()
  }, [refreshCart, refreshWishlist])

  const addToCart = async (productId, openDrawer = true) => {
    if (!user) {
      pushToast('Please log in to add items to your cart.', 'info')
      return false
    }
    try {
      const res = await api.post('/api/cart/add', { product_id: productId })
      setCart(res.data.cart)
      pushToast('Added to your shopping cart!')
      if (openDrawer) setDrawerOpen(true)
      return true
    } catch (err) {
      pushToast(err.response?.data?.detail || 'Could not add item to cart.', 'error')
      return false
    }
  }

  const removeFromCart = async (productId) => {
    try {
      const res = await api.delete(`/api/cart/remove/${productId}`)
      setCart(res.data.cart)
      pushToast('Removed from cart.', 'info')
    } catch {
      pushToast('Failed to remove item.', 'error')
    }
  }

  const toggleWishlist = async (productId) => {
    if (!user) {
      pushToast('Please log in to save items to your wishlist.', 'info')
      return false
    }
    try {
      const res = await api.post(`/api/wishlist/toggle/${productId}`)
      setWishlistIds((prev) => {
        const next = new Set(prev)
        if (res.data.wishlisted) next.add(productId)
        else next.delete(productId)
        return next
      })
      pushToast(res.data.message, res.data.wishlisted ? 'success' : 'info')
      return res.data.wishlisted
    } catch {
      pushToast('Could not update wishlist.', 'error')
      return false
    }
  }

  return (
    <CartContext.Provider
      value={{
        cart,
        wishlistIds,
        drawerOpen,
        setDrawerOpen,
        refreshCart,
        refreshWishlist,
        addToCart,
        removeFromCart,
        toggleWishlist,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export const useCart = () => useContext(CartContext)
