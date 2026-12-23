import { useEffect, useState, type ReactNode } from 'react'
import { Outlet, useLocation } from 'react-router'
import { PageBoundary } from '@/components/page-boundary'
import { LoadingCards } from '@/components/page-states'
import { SpinScene } from '@/components/spin-scene'
import { Slide } from '@/lib/slide'
import { areaOf, type Area } from '@/lib/themes'

/** In the order of the menu: the friend turns forwards for a later page and backwards for an earlier one. */
const stages: { area: Area; word: string; friend: string }[] = [
  { area: 'home', word: 'Hello', friend: '3D friend wearing a party hat' },
  { area: 'events', word: 'Events', friend: '3D friend wearing a party hat' },
  { area: 'polls', word: 'Polls', friend: '3D friend holding a sign with a bar chart' },
  { area: 'bills', word: 'Bills', friend: '3D friend with gold coins circling around' },
  { area: 'friends', word: 'Friends', friend: '3D friend wearing a gold crown' },
]

/**
 * The five main pages: a big word with the 3D friend on the left, the page itself on the right.
 * The friend stays on the screen when the page changes, so it can turn to its next colour.
 */
export function OverviewLayout() {
  const { pathname } = useLocation()
  const step = Math.max(0, stages.findIndex(({ area }) => area === areaOf(pathname)))
  const { word, friend } = stages[step]
  const [slides] = useState(() => [new Slide(step)])
  useEffect(() => slides[0].to(step), [slides, step])
  return (
    <div data-overview className="grid gap-x-12 gap-y-4 lg:grid-cols-[1.25fr_1fr] lg:items-start">
      <div className="@container relative h-[300px] lg:sticky lg:top-6 lg:h-[clamp(420px,100dvh-210px,620px)]">
        <p
          aria-hidden="true"
          className="absolute inset-x-0 top-0 text-center font-heading leading-[0.85] font-black whitespace-nowrap uppercase lg:top-[4%]"
          style={{ fontSize: `min(300px, ${Math.round(196 / word.length)}cqw)` }}
        >
          {word}
        </p>
        <SpinScene
          kind="friends"
          slides={slides}
          look={() => ({ at: slides[0].now, x: 0.5, y: 0.55, size: 0.9 })}
          label={friend}
          className="absolute inset-x-0 -top-6 bottom-0" />
      </div>
      <div className="@container min-w-0 lg:flex lg:min-h-[clamp(420px,100dvh-210px,620px)] lg:flex-col lg:justify-center">
        {/* Its own boundary, so that the friend stays while the next page is loading */}
        <PageBoundary resetKey={pathname} fallback={<LoadingCards />}>
          <Outlet />
        </PageBoundary>
      </div>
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
