import { useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { toast } from 'sonner'
import { useAuth } from '@/auth/auth-context'
import { Logo } from '@/components/logo'
import { MainMenu } from '@/components/main-menu'
import { NotificationBell } from '@/components/notification-bell'
import { PageBoundary } from '@/components/page-boundary'
import { LoadingCards } from '@/components/page-states'
import { Button } from '@/components/ui/button'
import type { User } from '@/lib/api'

/** The top bar, the page area and the menu. Every page for logged-in users is shown inside it. */
export function AppShell({ user }: { user: User }) {
  const { logout } = useAuth()
  const { pathname } = useLocation()
  const [loggingOut, setLoggingOut] = useState(false)

  async function handleLogout() {
    setLoggingOut(true)
    try {
      await logout()
    } catch {
      toast.error('Could not log out. Please try again.')
      setLoggingOut(false)
    }
  }

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip">
      <a
        href="#content"
        className="on-cream sr-only z-20 rounded-control bg-card px-4 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <header className="flex items-center justify-between gap-4 px-page py-4">
        <Link to="/dashboard" className="rounded-md">
          <Logo />
        </Link>
        <div className="flex min-w-0 items-center gap-4">
          <NotificationBell />
          <span className="hidden max-w-60 truncate font-semibold sm:block" title={user.name}>
            {user.name}
          </span>
          <Button variant="link" size="inline" className="h-11 text-body font-semibold" onClick={handleLogout} disabled={loggingOut}>
            Log out
          </Button>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="mx-auto w-full max-w-[1288px] flex-1 px-page py-6 has-data-overview:max-w-[1440px] outline-none">
        <PageBoundary resetKey={pathname} fallback={<LoadingCards />}>
          <Outlet />
        </PageBoundary>
      </main>
      <MainMenu />
    </div>
  )
}
