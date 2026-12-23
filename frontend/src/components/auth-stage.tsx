import { LockKeyhole, ShieldCheck, Users } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { Logo } from '@/components/logo'
import { PageBoundary } from '@/components/page-boundary'
import { LoadingCards } from '@/components/page-states'
import { SpinScene } from '@/components/spin-scene'
import { clamp, mix } from '@/lib/motion'
import { Slide } from '@/lib/slide'

const benefits = [
  { icon: LockKeyhole, text: 'Secure JWT sign-in' },
  { icon: Users, text: 'Owner, Admin and Member roles' },
  { icon: ShieldCheck, text: 'Only your crew sees your plans' },
]

/**
 * The stage of all pages where people log in: words and a 3D phone on one half, the form of the page on the other.
 * To log in, the form is on the left; to register, on the right. Between the two everything slides across.
 * On phones only the headline stays, so that the form is visible at once.
 */
export function AuthStage() {
  const { pathname, search } = useLocation()
  const left = pathname === '/forgot-password' || new URLSearchParams(search).get('tab') === 'login'
  const root = useRef<HTMLDivElement>(null)
  const [slides] = useState(() => [new Slide(left ? 1 : 0)])
  const [side] = slides // 0: the form is on the right, 1: on the left

  useLayoutEffect(() => side.to(left ? 1 : 0), [side, left])

  useLayoutEffect(() => {
    const stage = root.current
    if (!stage) return
    const [band, talk, form] = ['band', 'talk', 'form'].map((name) => stage.querySelector<HTMLElement>(`[data-${name}]`)!)
    function move() {
      const large = window.innerWidth >= 1024
      const half = stage!.clientWidth / 2
      const middle = Math.sin(Math.PI * clamp(side.now)) // 1 in the middle of the way, 0 at both ends
      const turn = middle > 0.01 ? `perspective(1200px) rotateY(${middle * (large ? -38 : 28)}deg)` : ''
      band.style.transform = `translateX(${mix(half * 1.04, half * -0.28, side.now)}px) skewX(-9deg)`
      talk.style.transform = large ? `translateX(${side.now * half}px)` : ''
      form.style.transform = large ? `translateX(${(1 - side.now) * half}px) ${turn}` : turn
    }
    const stopWatching = side.watch(move)
    window.addEventListener('resize', move)
    return () => {
      stopWatching()
      window.removeEventListener('resize', move)
    }
  }, [side])

  return (
    <div ref={root} className="relative isolate min-h-dvh overflow-x-clip">
      <div data-band aria-hidden="true" className="absolute inset-y-0 left-0 -z-10 w-[120%] bg-shade lg:w-[62%]" />
      <header className="px-page py-4">
        <Link to="/" className="inline-block rounded-md">
          <Logo />
        </Link>
        <SpinScene
          kind="phones"
          slides={slides}
          look={() => ({ at: clamp(side.now), turn: side.now, x: mix(0.25, 0.75, side.now), y: 0.62, size: 0.62 })}
          label="3D phone with four small friends around it"
          className="absolute inset-x-0 top-0 -z-10 hidden h-dvh lg:block"
        />
      </header>
      <section
        data-talk
        aria-label="About Crew"
        className="flex flex-col px-page pb-5 lg:absolute lg:top-20 lg:left-0 lg:h-[calc(100dvh-80px)] lg:min-h-[520px] lg:w-1/2"
      >
        <h1 className="text-[2.1rem] leading-[0.9] sm:text-[clamp(2.5rem,4.5vw,4.25rem)] lg:max-w-[13ch]">
          Plan, split and decide with your crew.
        </h1>
        <p className="mt-2.5 hidden font-heading text-[clamp(1.25rem,1.9vw,1.7rem)] leading-tight lg:block">
          One place for your group's events, polls and shared costs.
        </p>
        <ul className="mt-auto hidden flex-wrap gap-x-6 gap-y-2 text-sm font-semibold lg:flex">
          {benefits.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-2">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Icon aria-hidden="true" className="size-4" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </section>
      <main
        data-form
        className="flex justify-center px-page pb-8 lg:-mt-10 lg:min-h-[calc(100dvh-40px)] lg:w-1/2 lg:items-center"
      >
        <PageBoundary resetKey={pathname} fallback={<LoadingCards />}>
          <Outlet />
        </PageBoundary>
      </main>
    </div>
  )
}
