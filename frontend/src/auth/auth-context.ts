import { createContext, use } from 'react'
import type { LoginInput, User } from '@/lib/api'

/** Why the last login ended; null if there was none in this tab. */
export type EndReason = 'logged-out' | 'expired' | null

export type AuthState = {
  user: User | null
  endReason: EndReason
  login: (input: LoginInput) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

/** Gives any component the logged-in user, login and logout. */
export function useAuth() {
  const auth = use(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside AuthProvider')
  return auth
}
