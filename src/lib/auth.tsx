import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, setUnauthorizedHandler, tokenStore } from './api'
import { setMonitoringUser } from './monitoring'
import type { AuthUser } from './roles'

interface LoginResponse {
  accessToken: string
  expiresIn: number
  user: AuthUser
}

interface AuthContextValue {
  user: AuthUser | null
  /** True while the stored token is being checked on page load. */
  isLoading: boolean
  login: (email: string, password: string) => Promise<AuthUser>
  logout: () => void
  /** Swap in a new token for the same user (after a password change). */
  replaceToken: (token: string) => void
  /** End every session of this user on all devices, then sign out here. */
  signOutEverywhere: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [token, setToken] = useState(() => tokenStore.get())

  const logout = useCallback(() => {
    tokenStore.clear()
    setToken(null)
    queryClient.clear() // drop every cached patient record from memory
  }, [queryClient])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    return () => setUnauthorizedHandler(null)
  }, [logout])

  const me = useQuery({
    queryKey: ['auth', 'me', token],
    queryFn: () => api<AuthUser>('/auth/me'),
    enabled: !!token,
    staleTime: 5 * 60_000,
    retry: false,
  })

  // Error reports carry only the staff id, never names.
  const signedInId = token ? (me.data?.id ?? null) : null
  useEffect(() => {
    setMonitoringUser(signedInId)
  }, [signedInId])

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await api<LoginResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      tokenStore.set(result.accessToken)
      queryClient.setQueryData(['auth', 'me', result.accessToken], result.user)
      setToken(result.accessToken)
      return result.user
    },
    [queryClient],
  )

  const replaceToken = useCallback(
    (next: string) => {
      const current = token ? queryClient.getQueryData<AuthUser>(['auth', 'me', token]) : undefined
      tokenStore.set(next)
      if (current) queryClient.setQueryData(['auth', 'me', next], current)
      setToken(next)
    },
    [queryClient, token],
  )

  const signOutEverywhere = useCallback(async () => {
    await api('/auth/sign-out-everywhere', { method: 'POST' })
    logout()
  }, [logout])

  const value = useMemo<AuthContextValue>(
    () => ({
      user: token ? (me.data ?? null) : null,
      isLoading: !!token && me.isPending,
      login,
      logout,
      replaceToken,
      signOutEverywhere,
    }),
    [token, me.data, me.isPending, login, logout, replaceToken, signOutEverywhere],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth() {
  const context = use(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}
