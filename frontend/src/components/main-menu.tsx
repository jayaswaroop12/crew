import { useLayoutEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router'
import { mix, smooth } from '@/lib/motion'
import { mainPages, mainSlide, pageAt, showArea } from '@/lib/stage'
import { areaOf } from '@/lib/themes'
import { cn } from '@/lib/utils'

/** The dark pill at the bottom. It stays on the screen while the page scrolls, and its colour glides to the open area. */
export function MainMenu() {
  const { pathname } = useLocation()
  const active = mainPages.findIndex(({ area }) => area === areaOf(pathname))
  const marker = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    if (active >= 0) showArea(active)
  }, [active])

  useLayoutEffect(
    () =>
      mainSlide.watch(() => {
        const last = Math.floor(mainSlide.now)
        const place = mix(pageAt(last), pageAt(last + 1), smooth(mainSlide.now - last))
        if (marker.current) marker.current.style.transform = `translateX(${place * 100}%)`
      }),
    [],
  )

  return (
    <nav
      aria-label="Main"
      className="on-ink sticky bottom-3 z-10 mb-3 w-[calc(100%-20px)] self-center rounded-pill p-1.5 sm:bottom-6 sm:mb-6 sm:w-auto"
    >
      <div className="relative grid grid-cols-5">
        <span
          ref={marker}
          aria-hidden="true"
          className={cn('absolute inset-y-0 left-0 w-1/5 rounded-pill bg-primary transition-opacity', active < 0 && 'opacity-0')}
        />
        {mainPages.map((page, i) => (
          <Link
            key={page.to}
            to={page.to}
            // "page" is this very page, "true" a page inside this area. Screen readers say "current".
            aria-current={page.to === pathname ? 'page' : i === active ? 'true' : undefined}
            className={cn(
              'relative flex h-12 items-center justify-center rounded-pill font-heading text-xl transition-colors sm:h-[54px] sm:min-w-28 sm:text-[23px]',
              i === active ? 'text-primary-foreground' : 'hover:bg-cream/15',
            )}
          >
            {page.label}
          </Link>
        ))}
      </div>
    </nav>
  )
}
