import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '@/auth/auth-context'
import { AppShell } from '@/components/app-shell'

/** Pages for logged-in users. Others go to /auth and come back to the same page after logging in. */
export function RequireAuth() {
  const { user, endReason } = useAuth()
  const location = useLocation()
  if (user) return <AppShell user={user} />
  // After "Log out" the next person starts at the dashboard, not at the last user's page.
  const from = endReason === 'logged-out' ? undefined : location.pathname + location.search
  return <Navigate to={endReason ? '/auth?tab=login' : '/auth'} state={{ from }} replace />
}

/** Register and Login are only for visitors who are not logged in. */
export function GuestOnly() {
  const { user } = useAuth()
  const { state } = useLocation()
  return user ? <Navigate to={state?.from ?? '/dashboard'} replace /> : <Outlet />
}
