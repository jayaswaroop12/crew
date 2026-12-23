import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router'
import { FlyingWord } from '@/components/flying-word'
import { PageBoundary } from '@/components/page-boundary'
import { LoadingCards } from '@/components/page-states'
import { PhotoBefore } from '@/components/photo-before'
import { SpinScene } from '@/components/spin-scene'
import type { Look } from '@/lib/crew-spin'
import { clamp, mayMove, mix, smooth } from '@/lib/motion'
import { joy, mainPages, mainSlide, pageAt, rise, showArea, Stage, stageSlides } from '@/lib/stage'
import { swipe } from '@/lib/swipe'
import { areaOf } from '@/lib/themes'
import { cn } from '@/lib/utils'

type Spot = Pick<Look, 'x' | 'y' | 'size'>

const indexOf = (pathname: string) => mainPages.findIndex(({ area }) => area === areaOf(pathname))

/**
 * The stage of the five main pages and of one community. The friends, the big words and the slanted panel stay on the
 * screen when the page changes, so that they can move to their next place. lib/stage.ts moves them.
 */
export function OverviewLayout() {
  const location = useLocation()
  const { pathname } = location
  const navigate = useNavigate()
  const index = Math.max(0, indexOf(pathname))
  const inside = pathname.startsWith('/communities/')
  const root = useRef<HTMLDivElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const stage = useRef<Stage>(null)
  const insideNow = useRef(inside)
  const spots = useRef<Spot[]>([])

  useLayoutEffect(() => {
    if (!root.current) return
    const moves = (stage.current = new Stage(root.current))
    rise.jump(insideNow.current ? 1 : 0)
    const stopWatching = [mainSlide.watch(moves.draw), rise.watch(moves.draw)]
    return () => stopWatching.forEach((stop) => stop())
  }, [])

  useLayoutEffect(() => {
    insideNow.current = inside
    showArea(index)
    rise.to(inside ? 1 : 0)
    stage.current?.show(mainSlide.goal, inside)
  }, [index, inside, location])

  // Where the friend stands: the two empty places in the scene say it, for every screen size
  useEffect(() => {
    const box = scene.current
    if (!box || !('ResizeObserver' in window)) return
    const measure = () => {
      spots.current = Array.from(box.querySelectorAll<HTMLElement>('[data-spot]'), (spot) => ({
        x: (spot.offsetLeft + spot.parentElement!.offsetLeft + spot.offsetWidth / 2) / box.offsetWidth,
        y: (spot.offsetTop + spot.offsetHeight / 2) / box.offsetHeight,
        size: spot.offsetHeight / box.offsetHeight,
      }))
    }
    const resized = new ResizeObserver(measure)
    measure()
    resized.observe(box)
    return () => resized.disconnect()
  }, [])

  function look(): Look {
    const up = smooth(rise.now)
    const [page = { x: 0.5, y: 0.5, size: 1 }, corner = page] = spots.current
    const between = (key: keyof Spot) => mix(page[key], corner[key], up)
    return { at: mainSlide.now, x: between('x'), y: between('y'), size: between('size'), joy: clamp(joy.now) }
  }

  // Swiping, dragging the friend, and the arrow keys
  useEffect(() => {
    const place = root.current
    if (!place) return
    function goTo(next: number) {
      mainSlide.to(next)
      if (next !== stage.current?.place) void navigate(mainPages[pageAt(next)].to)
    }
    const stopSwiping = swipe(place, {
      slide: mainSlide,
      step: () => window.innerWidth * 0.7,
      // The mouse can mark text on a page, so it slides only beside the page. A finger can slide everywhere.
      accepts: ({ pointerType, target }) =>
        !insideNow.current && (pointerType !== 'mouse' || !(target as Element).closest('[data-page]')),
      onEnd: goTo,
    })
    function press(event: KeyboardEvent) {
      const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
      if (!way || insideNow.current || event.defaultPrevented) return
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return // Alt and an arrow is "back"
      const target = event.target as Element
      const free = target === document.body || target.closest('main, nav') !== null
      if (free && !target.closest('input, textarea, select, [role=combobox], [data-keys]')) goTo(Math.round(mainSlide.goal) + way)
    }
    // The "back" button of the browser: the friends walk at once, even if the page was not loaded yet
    function back() {
      const page = indexOf(window.location.pathname)
      if (page >= 0) showArea(page)
    }
    window.addEventListener('keydown', press)
    window.addEventListener('popstate', back)
    return () => {
      stopSwiping()
      window.removeEventListener('keydown', press)
      window.removeEventListener('popstate', back)
    }
  }, [navigate])

  // The other main pages are downloaded in advance, so that they are ready when someone slides
  useEffect(() => {
    if (!mayMove()) return
    const waiting = setTimeout(() => {
      const pages = [
        import('@/pages/dashboard-page'),
        import('@/pages/events-page'),
        import('@/pages/polls-page'),
        import('@/pages/expenses-page'),
        import('@/pages/communities-page'),
        import('@/pages/community-page'),
      ]
      void Promise.allSettled(pages)
    }, 1500)
    return () => clearTimeout(waiting)
  }, [])

  return (
    <div ref={root} data-overview className={cn('flow-root touch-pan-y touch-pinch-zoom', !inside && 'lg:cursor-grab lg:active:cursor-grabbing')}>
      <div
        data-panel
        aria-hidden="true"
        className="invisible fixed inset-x-0 top-0 -z-8 h-dvh bg-shade [clip-path:polygon(0_7vw,100%_0,100%_100%,0_100%)]"
      />
      <div ref={scene} className="absolute inset-x-0 top-0 -z-6 h-[330px] overflow-hidden lg:fixed lg:h-dvh">
        <div className="relative mx-auto h-full max-w-[1440px]">
          {mainPages.map(({ word }) => (
            <FlyingWord
              key={word}
              word={word}
              className="absolute inset-x-0 top-[70px] text-center text-[length:var(--small)] lg:top-[13%] lg:right-auto lg:w-[54%] lg:text-[length:var(--large)]"
              style={{ '--small': `${Math.round(196 / word.length)}vw`, '--large': `min(300px, ${Math.round(92 / word.length)}vw)` }}
            />
          ))}
          <i data-spot="page" className="absolute inset-x-0 top-[51px] h-[290px] lg:top-[5%] lg:right-auto lg:h-[95%] lg:w-[52%]" />
          <i data-spot="corner" className="absolute top-[47px] right-0 h-[143px] w-2/5 lg:top-[3%] lg:right-[8%] lg:h-1/2 lg:w-[24%]" />
        </div>
        <SpinScene kind="friends" slides={stageSlides} look={look} label={mainPages[index].friend} className="absolute inset-0" />
      </div>
      <div data-photos />
      <PhotoBefore
        data-page
        id={inside ? pathname : mainPages[index].area}
        onLeave={(photo) => stage.current?.leave(photo)}
        className={cn(
          '@container min-w-0 cursor-auto',
          // On the slanted panel the lighter colour stands out, not the darker one
          inside && '[--color-accent:var(--color-background)] [--color-shade:var(--color-background)]',
          !inside && 'mt-[230px] lg:mt-0 lg:ml-[54%] lg:flex lg:min-h-[calc(100dvh-210px)] lg:flex-col lg:justify-center',
        )}
      >
        {/* Its own boundary, so that the friend stays while the next page is loading */}
        <PageBoundary resetKey={pathname} fallback={<LoadingCards />}>
          <Outlet />
        </PageBoundary>
      </PhotoBefore>
    </div>
  )
}

/** The big word is only decoration. This gives the page its real title, and one short line that everyone sees. */
export function OverviewTitle({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h1 className="sr-only">{title}</h1>
      <p className="font-heading text-lead">{children}</p>
    </div>
  )
}
