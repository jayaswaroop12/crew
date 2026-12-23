import { Link, useLocation } from 'react-router'
import { areaOf, type Area } from '@/lib/themes'
import { cn } from '@/lib/utils'

const menu: { area: Area; to: string; label: string }[] = [
  { area: 'home', to: '/dashboard', label: 'Home' },
  { area: 'events', to: '/events', label: 'Events' },
  { area: 'polls', to: '/polls', label: 'Polls' },
  { area: 'bills', to: '/expenses', label: 'Bills' },
  { area: 'friends', to: '/community', label: 'Friends' },
]

/** The dark pill at the bottom. It stays on the screen while the page scrolls. */
export function MainMenu() {
  const { pathname } = useLocation()
  const area = areaOf(pathname)
  return (
    <nav
      aria-label="Main"
      className="on-ink sticky bottom-3 z-10 mx-2.5 mb-3 flex gap-1 self-center rounded-pill p-1.5 sm:bottom-6 sm:mb-6"
    >
      {menu.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          // "page" is this very page, "true" a page inside this area. Screen readers say "current".
          aria-current={item.to === pathname ? 'page' : item.area === area ? 'true' : undefined}
          className={cn(
            'flex h-12 min-w-14 items-center justify-center rounded-pill px-2 font-heading text-xl transition-colors sm:h-[54px] sm:min-w-28 sm:text-[23px]',
            item.area === area ? 'bg-primary text-primary-foreground' : 'hover:bg-cream/15',
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  )
}
