import { Bell, Menu, X } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { toast } from 'sonner'
import { useAuth } from '@/auth/auth-context'
import { Logo } from '@/components/logo'
import { PageBoundary } from '@/components/page-boundary'
import { LoadingCards } from '@/components/page-states'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import type { User } from '@/lib/api'
import { cn } from '@/lib/utils'

const menu = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/community', label: 'Community' },
  { to: '/events', label: 'Events' },
  { to: '/polls', label: 'Polls' },
  { to: '/expenses', label: 'Expenses' },
]

function MenuLinks({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation()
  return menu.map(({ to, label }) => (
    <NavLink
      key={to}
      to={to}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex h-10 items-center rounded-control px-3 text-sm font-medium transition-colors hover:bg-accent',
          // The pages of one community belong to "Community" too.
          isActive || (to === '/community' && pathname.startsWith('/communities/'))
            ? 'bg-accent text-accent-foreground'
            : 'text-muted-foreground',
        )
      }
    >
      {label}
    </NavLink>
  ))
}

/** The top bar and the page area. Every page except /auth is shown inside it. */
export function AppShell({ user }: { user: User }) {
  const { logout } = useAuth()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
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

  const logoutButton = (
    <Button variant="link" size="inline" className="h-10" onClick={handleLogout} disabled={loggingOut}>
      Log out
    </Button>
  )

  return (
    <>
      <a
        href="#content"
        className="sr-only z-20 rounded-control bg-card px-4 py-2 focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <header
        className="border-b bg-card"
        onKeyDown={(event) => {
          if (event.key === 'Escape') setMenuOpen(false)
        }}
      >
        <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-4 px-5">
          <Link to="/dashboard" className="rounded-control">
            <Logo />
          </Link>
          <nav aria-label="Main" className="ml-4 hidden gap-1 lg:flex">
            <MenuLinks />
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Button asChild variant="ghost" size="icon">
              <Link to="/notifications" aria-label="Notifications">
                <Bell className="size-5!" />
              </Link>
            </Button>
            <Avatar name={user.name} />
            <span className="hidden max-w-40 truncate text-sm font-medium lg:block" title={user.name}>
              {user.name}
            </span>
            <span className="hidden lg:block">{logoutButton}</span>
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="phone-menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X className="size-5!" /> : <Menu className="size-5!" />}
            </Button>
          </div>
        </div>
        <div id="phone-menu" hidden={!menuOpen} className="border-t px-5 py-3 lg:hidden">
          <nav aria-label="Main" className="grid gap-1">
            <MenuLinks onNavigate={() => setMenuOpen(false)} />
          </nav>
          <div className="mt-3 flex items-center justify-between gap-4 border-t pt-2 pl-3">
            <span className="min-w-0 truncate text-sm font-medium">{user.name}</span>
            {logoutButton}
          </div>
        </div>
      </header>
      <main id="content" tabIndex={-1} className="mx-auto max-w-[1240px] px-5 py-8 outline-none">
        <PageBoundary resetKey={pathname} fallback={<LoadingCards />}>
          <Outlet />
        </PageBoundary>
      </main>
    </>
  )
}
