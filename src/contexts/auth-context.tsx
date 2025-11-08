"use client"

import React, { createContext, useContext, useState, useEffect } from 'react'

interface User {
  id: string
  email: string
  name: string
  role: 'ADMIN' | 'TRADER' | 'VIEWER'
  balance: number
  margin: number
  dailyLossLimit: number
  positionLimit: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

interface AuthContextType {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<boolean>
  register: (email: string, password: string, name: string, role?: 'TRADER' | 'VIEWER') => Promise<boolean>
  logout: () => void
  updateProfile: (data: { name?: string; dailyLossLimit?: number; positionLimit?: number }) => Promise<boolean>
  isAuthenticated: boolean
  hasRole: (role: string) => boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

interface AuthProviderProps {
  children: React.ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  // Check for existing token on mount
  useEffect(() => {
    const token = localStorage.getItem('auth_token')
    if (token) {
      verifyToken(token)
    } else {
      setLoading(false)
    }
  }, [])

  const verifyToken = async (token: string) => {
    try {
      const response = await fetch('/api/auth', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (response.ok) {
        const userData = await response.json()
        setUser(userData)
        localStorage.setItem('auth_token', token)
      } else {
        localStorage.removeItem('auth_token')
      }
    } catch (error) {
      console.error('Token verification error:', error)
      localStorage.removeItem('auth_token')
    } finally {
      setLoading(false)
    }
  }

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password })
      })

      if (response.ok) {
        const data = await response.json()
        setUser(data.user)
        localStorage.setItem('auth_token', data.token)
        return true
      } else {
        const errorData = await response.json()
        console.error('Login error:', errorData.error)
        return false
      }
    } catch (error) {
      console.error('Login error:', error)
      return false
    }
  }

  const register = async (
    email: string, 
    password: string, 
    name: string, 
    role: 'TRADER' | 'VIEWER' = 'TRADER'
  ): Promise<boolean> => {
    try {
      const response = await fetch('/api/auth', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password, name, role })
      })

      if (response.ok) {
        const data = await response.json()
        setUser(data.user)
        localStorage.setItem('auth_token', data.token)
        return true
      } else {
        const errorData = await response.json()
        console.error('Registration error:', errorData.error)
        return false
      }
    } catch (error) {
      console.error('Registration error:', error)
      return false
    }
  }

  const logout = () => {
    setUser(null)
    localStorage.removeItem('auth_token')
  }

  const updateProfile = async (data: { 
    name?: string; 
    dailyLossLimit?: number; 
    positionLimit?: number 
  }): Promise<boolean> => {
    try {
      const token = localStorage.getItem('auth_token')
      if (!token) return false

      const response = await fetch('/api/auth', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(data)
      })

      if (response.ok) {
        const userData = await response.json()
        setUser(userData)
        return true
      } else {
        const errorData = await response.json()
        console.error('Profile update error:', errorData.error)
        return false
      }
    } catch (error) {
      console.error('Profile update error:', error)
      return false
    }
  }

  const hasRole = (role: string): boolean => {
    if (!user) return false
    
    const roleHierarchy = {
      'ADMIN': 3,
      'TRADER': 2,
      'VIEWER': 1
    }
    
    return roleHierarchy[user.role as keyof typeof roleHierarchy] >= roleHierarchy[role as keyof typeof roleHierarchy]
  }

  const value: AuthContextType = {
    user,
    loading,
    login,
    register,
    logout,
    updateProfile,
    isAuthenticated: !!user,
    hasRole
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}