import { ArrowRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { FlyingWord } from '@/components/flying-word'
import { Logo } from '@/components/logo'
import { SpinScene } from '@/components/spin-scene'
import { Button } from '@/components/ui/button'
import { Pill } from '@/components/ui/pill'
import { clamp, mayMove, mix, moveWord, smooth } from '@/lib/motion'
import { Slide } from '@/lib/slide'
import { swipe } from '@/lib/swipe'
import type { Theme } from '@/lib/themes'
import { cn } from '@/lib/utils'

/** Slides 1 to 4. Slide 0 is the start, slide 5 the last one. */
const features: { name: string; theme: Theme; title: string; text: string }[] = [
  {
    name: 'Events',
    theme: 'sage',
    title: 'One tap says if you are coming.',
    text: 'Pick a date and a place. Everyone answers, so you know who is really coming.',
  },
  {
    name: 'Polls',
    theme: 'blue',
    title: 'The group picks, live.',
    text: 'Beach, trek or movie? Ask once and watch the bars move while your friends vote.',
  },
  {
    name: 'Bills',
    theme: 'olive',
    title: 'Fair shares, to the last paisa.',
    text: 'Add what you paid. Crew splits it and shows who owes what.',
  },
  {
    name: 'Friends',
    theme: 'rose',
    title: 'Only your crew sees your plans.',
    text: 'One invite link brings everyone in. Owners and admins run things.',
  },
]
const colours: Theme[] = ['sage', ...features.map(({ theme }) => theme)]
const LAST = features.length + 1
const SLANTED = '[clip-path:polygon(14vw_0,100%_0,100%_100%,0_100%)]'
const wide = () => window.innerWidth >= 1024

/** The page for visitors: six slides. Scrolling down moves them in from the side. */
export function HomePage() {
  const page = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLElement>(null)
  // Follows the scroll position softly: 0 is the first slide, 5 the last. One array, so that the 3D can keep watching it.
  const [slides] = useState(() => [new Slide(0, 90)])
  const [story] = slides
  const [current, setCurrent] = useState(0)

  const slideHeight = () => (page.current ? page.current.offsetHeight / (LAST + 1) : 1)
  function goTo(slide: number) {
    window.scrollTo({ top: clamp(slide, 0, LAST) * slideHeight(), behavior: mayMove() ? 'smooth' : 'auto' })
  }

  // Scrolling moves the number, and the number moves everything on the stage
  useEffect(() => {
    const place = stage.current
    if (!place) return
    const parts = partsOf(place)
    function follow() {
      const slide = window.scrollY / slideHeight()
      story.to(mayMove() ? slide : Math.round(slide))
      setCurrent(clamp(Math.round(slide), 0, LAST))
    }
    const stopWatching = story.watch(() => moveParts(parts, story.now))
    follow()
    window.addEventListener('scroll', follow, { passive: true })
    window.addEventListener('resize', follow)
    return () => {
      stopWatching()
      window.removeEventListener('scroll', follow)
      window.removeEventListener('resize', follow)
    }
  }, [story])

  // Dragging sideways and the arrow keys
  useEffect(() => {
    const place = stage.current
    if (!place) return
    const dragged = new Slide()
    const root = document.documentElement
    const stopSwiping = swipe(place, {
      slide: dragged,
      step: () => window.innerWidth * 0.7,
      range: () => [0, LAST],
      accepts: () => {
        dragged.jump(window.scrollY / slideHeight())
        return true
      },
      onEnd: (slide) => {
        delete root.dataset.dragging
        goTo(slide)
      },
    })
    const stopWatching = dragged.watch(() => {
      if (Math.abs(dragged.now * slideHeight() - window.scrollY) < 1) return
      root.dataset.dragging = '' // no snapping while the finger moves
      window.scrollTo({ top: dragged.now * slideHeight(), behavior: 'instant' })
    })
    function press(event: KeyboardEvent) {
      const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
      if (!way || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      goTo(Math.round(window.scrollY / slideHeight()) + way)
    }
    window.addEventListener('keydown', press)
    return () => {
      stopSwiping()
      stopWatching()
      delete root.dataset.dragging
      window.removeEventListener('keydown', press)
    }
  }, [])

  /** The phone starts in the middle and moves a little to the right, to make room for the words. */
  function look() {
    const begun = smooth(story.now)
    const large = wide()
    return {
      at: clamp(story.now - 1, 0, 3) + Math.max(0, story.now - LAST + 1),
      open: begun,
      turn: begun,
      x: large ? mix(0.5, 0.57, begun) : 0.5,
      y: large ? mix(0.49, 0.56, begun) : mix(0.53, 0.5, begun),
      size: large ? mix(1, 0.87, begun) : mix(0.9, 0.86, begun),
    }
  }

  const theme = colours[Math.min(current, LAST - 1)]
  return (
    <div ref={page} data-story className="relative h-[600svh]">
      <title>Crew: plan it, vote on it, split it</title>
      {/* The page stops at each of these while scrolling */}
      {[0, ...features.keys()].map((_, i) => (
        <i key={i} className="absolute h-svh w-px snap-start" style={{ top: `${(i * 100) / (LAST + 1)}%` }} />
      ))}
      <i className="absolute bottom-0 h-svh w-px snap-start" />
      <main
        ref={stage}
        data-theme={theme}
        className="theme-fade sticky top-0 h-svh min-h-[560px] touch-pan-y touch-pinch-zoom overflow-hidden bg-[#5a6f60] select-none"
      >
        <TopBar dark={current === LAST} goTo={goTo} />
        {colours.map((colour, i) => (
          <div key={i} data-panel data-theme={colour} className={cn('absolute inset-y-0 right-0 -left-[14vw] bg-background', i > 0 && SLANTED)} />
        ))}
        <h1 className="sr-only">Plans, polls, bills, friends. One Crew.</h1>
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-[clamp(78px,13%,118px)] grid grid-cols-[1fr_11vw_1fr] font-heading text-[16.6vw] leading-[0.9] font-black whitespace-nowrap lg:grid-cols-[1fr_min(17vw,260px)_1fr] lg:text-[min(15.5vw,25vh,225px)]"
        >
          {['Plans', 'Polls', 'Bills', 'Pals'].map((word, i) => (
            <span key={word} data-corner className={cn('uppercase', i % 2 === 0 ? 'text-right' : 'col-start-3')}>
              {word}
            </span>
          ))}
        </div>
        {features.map(({ name }) => (
          <FlyingWord
            key={name}
            word={name}
            className="absolute inset-x-0 top-[11%] text-center"
            style={{ fontSize: `min(${Math.round(150 / name.length + 8)}vw, 58vh)` }}
          />
        ))}
        <SpinScene
          kind="phones"
          slides={slides}
          look={look}
          label="3D phones showing an event, a poll, a bill and a group of friends"
          className="absolute inset-0"
        />
        <FlyingWord
          word="One Crew"
          data-front
          className="absolute inset-x-0 bottom-[172px] text-center text-[24.5vw] leading-[0.8] lg:bottom-[clamp(118px,17%,146px)] lg:text-[min(17vw,27vh,245px)]"
        />
        <p data-lead className="absolute inset-x-0 bottom-[134px] text-center font-heading text-[clamp(1.4rem,2.4vw,2.1rem)] leading-none lg:bottom-[90px]">
          Plan it, vote on it, split it
        </p>
        {features.map(({ name, title, text }) => (
          <section
            key={name}
            data-say
            aria-label={name}
            className="absolute right-4 bottom-[84px] left-4 grid gap-1 lg:right-auto lg:bottom-28 lg:left-[5vw] lg:w-[330px] lg:gap-2"
          >
            <h2 className="text-lead">{title}</h2>
            <p>{text}</p>
          </section>
        ))}
        <LastSlide onFocus={() => goTo(LAST)} />
        <div className={cn('transition-opacity duration-300', current === LAST && 'invisible opacity-0')}>
          <button
            type="button"
            aria-label="Next slide"
            onClick={() => goTo(current + 1)}
            className="absolute top-[44%] right-0 h-[104px] w-[52px] cursor-pointer rounded-l-full bg-primary pl-4 text-primary-foreground lg:h-[184px] lg:w-[92px] lg:pl-8"
          >
            <ArrowRight aria-hidden="true" className="size-6 lg:size-9" />
          </button>
          <div role="group" aria-label="Choose a feature" className="absolute inset-x-0 bottom-6 flex justify-center gap-2">
            {features.map(({ name }, i) => (
              <Pill key={name} selected={current === i + 1} onClick={() => goTo(i + 1)} className="px-3 sm:px-5">
                {name}
              </Pill>
            ))}
          </div>
        </div>
      </main>
    </div>
  )
}

function TopBar({ dark, goTo }: { dark: boolean; goTo: (slide: number) => void }) {
  const link = 'inline-flex h-11 cursor-pointer items-center rounded-md font-semibold hover:underline'
  return (
    <header
      className={cn(
        'absolute inset-x-0 top-0 z-10 grid grid-cols-[1fr_auto_1fr] items-center gap-4 px-page py-4 transition-colors duration-300',
        dark && 'text-ink',
      )}
    >
      <nav aria-label="Start" className="flex gap-6">
        <button type="button" className={cn(link, 'hidden lg:inline-flex')} onClick={() => goTo(1)}>
          Inside Crew
        </button>
        <button type="button" className={cn(link, 'hidden lg:inline-flex')} onClick={() => goTo(LAST)}>
          How to start
        </button>
        <Link to="/auth?tab=login" className={link}>
          Log in
        </Link>
      </nav>
      <button type="button" aria-label="Crew, back to the first slide" className="cursor-pointer rounded-md" onClick={() => goTo(0)}>
        <Logo />
      </button>
      <Button asChild className="justify-self-end">
        <Link to="/auth">Join Crew</Link>
      </Button>
    </header>
  )
}

/** Reaching its button with the keyboard brings this slide in. */
function LastSlide({ onFocus }: { onFocus: () => void }) {
  return (
    <div data-last className={cn('on-cream absolute inset-y-0 right-0 -left-[14vw] bg-cream pl-[14vw]', SLANTED)}>
      <section className="flex h-full flex-wrap content-center items-center gap-x-16 gap-y-7 px-[clamp(16px,7vw,110px)] pt-24 pb-28">
        <h2 className="flex-[1_1_320px] text-[clamp(3.25rem,8.4vw,8rem)] leading-[0.88] font-black uppercase">
          Make a crew, send one link
        </h2>
        <div className="grid flex-[1_1_280px] justify-items-start gap-6">
          <p className="max-w-[36ch] text-lg">
            Create your community, share the invite link in your group chat, and add the first plan. Only people with the
            link can join.
          </p>
          <Button asChild size="lg" className="h-14 bg-[#9a5260] px-8 text-cream hover:bg-[#7d404d]">
            <Link to="/auth" onFocus={onFocus}>
              Join Crew
            </Link>
          </Button>
        </div>
      </section>
      <footer className="on-ink absolute inset-x-0 bottom-0 py-4 pr-[clamp(16px,7vw,110px)] pl-[calc(14vw+clamp(16px,7vw,110px))] text-small">
        Crew records payments between friends. It never moves real money.
      </footer>
    </div>
  )
}

/** Finds everything that moves, once. */
function partsOf(stage: HTMLElement) {
  const all = (selector: string) => Array.from(stage.querySelectorAll<HTMLElement>(selector))
  const front = all('[data-front]')
  return {
    panels: all('[data-panel]'),
    corners: all('[data-corner]'),
    words: all('[data-word]').filter((word) => !front.includes(word)),
    front,
    lead: all('[data-lead]'),
    says: all('[data-say]'),
    last: all('[data-last]'),
  }
}

/** Puts every part where it belongs at this moment. Changing a style is much faster than asking React 60 times a second. */
function moveParts({ panels, corners, words, front, lead, says, last }: ReturnType<typeof partsOf>, now: number) {
  const begun = clamp(now)
  for (const [list, first] of [[panels, 0], [last, LAST]] as const) {
    list.forEach((panel, i) => {
      const away = first + i - now // 1: still outside on the right, 0 or less: in its place
      panel.style.visibility = away < 1 ? '' : 'hidden'
      panel.style.transform = away > 0 ? `translateX(${away * 114}vw)` : ''
    })
  }
  corners.forEach((corner, i) => {
    const side = i % 2 === 0 ? -1 : 1
    corner.style.transform = begun ? `translateX(${side * begun * 60}vw) rotate(${side * begun * 14}deg)` : ''
  })
  words.forEach((word, i) => moveWord(word, i + 1 - now))
  for (const word of front) {
    Array.from(word.children).forEach((letter, i) => {
      ;(letter as HTMLElement).style.transform = `translateY(${clamp(now * 1.25 - i * 0.035) * 75}vh)`
    })
  }
  for (const line of lead) line.style.opacity = String(1 - clamp(now * 3))
  says.forEach((say, i) => {
    const away = i + 1 - now
    say.style.opacity = String(1 - clamp(Math.abs(away) * 1.9))
    say.style.transform = away ? `translateX(${clamp(away, -1, 1) * 60}vw)` : ''
  })
}
