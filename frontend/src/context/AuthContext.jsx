import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, adminApi } from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [admin, setAdmin] = useState(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('notenest_user_token')
    if (!token) {
      setUser(null)
      return null
    }
    try {
      const res = await api.get('/api/auth/me')
      setUser(res.data.user)
      return res.data.user
    } catch {
      localStorage.removeItem('notenest_user_token')
      setUser(null)
      return null
    }
  }, [])

  const refreshAdmin = useCallback(async () => {
    const token = localStorage.getItem('notenest_admin_token')
    if (!token) {
      setAdmin(null)
      return null
    }
    try {
      const res = await adminApi.get('/api/auth/admin/me')
      setAdmin(res.data.admin)
      return res.data.admin
    } catch {
      localStorage.removeItem('notenest_admin_token')
      setAdmin(null)
      return null
    }
  }, [])

  useEffect(() => {
    Promise.all([refreshUser(), refreshAdmin()]).finally(() => setLoading(false))
  }, [refreshUser, refreshAdmin])

  const loginUser = async (email, password) => {
    const res = await api.post('/api/auth/login', { email, password })
    localStorage.setItem('notenest_user_token', res.data.access_token)
    setUser(res.data.user)
    return res.data
  }

  const registerUser = async (payload) => {
    const res = await api.post('/api/auth/register', payload)
    localStorage.setItem('notenest_user_token', res.data.access_token)
    setUser(res.data.user)
    return res.data
  }

  const googleLogin = async (payload) => {
    const res = await api.post('/api/auth/google', payload)
    localStorage.setItem('notenest_user_token', res.data.access_token)
    setUser(res.data.user)
    return res.data
  }

  const logoutUser = async () => {
    try {
      await api.post('/api/auth/logout')
    } catch {}
    localStorage.removeItem('notenest_user_token')
    setUser(null)
  }

  const loginAdmin = async (email, password) => {
    const res = await adminApi.post('/api/auth/admin/login', { email, password })
    localStorage.setItem('notenest_admin_token', res.data.access_token)
    setAdmin(res.data.admin)
    return res.data
  }

  const logoutAdmin = () => {
    localStorage.removeItem('notenest_admin_token')
    setAdmin(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        admin,
        loading,
        refreshUser,
        refreshAdmin,
        loginUser,
        registerUser,
        googleLogin,
        logoutUser,
        loginAdmin,
        logoutAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
