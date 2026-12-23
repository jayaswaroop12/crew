import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { clamp } from '@/lib/motion'
import { Slide } from '@/lib/slide'
import { swipe } from '@/lib/swipe'
import { cn } from '@/lib/utils'

type Props = {
  label: string
  cards: { key: string | number; name: string; content: ReactNode }[]
  /** The card in front at the beginning. */
  start?: number
  /** Stands beside the arrows. */
  heading?: ReactNode
  /** The width of one card, as a Tailwind class. */
  cardWidth: string
  className?: string
}

/**
 * Cards that slide in 3D: one is in front, the others stand turned beside it.
 * Swipe, drag, press the arrows, use the arrow keys, or click on a card at the side.
 */
export function CardDeck({ label, cards, start = 0, heading, cardWidth, className }: Props) {
  const deck = useRef<HTMLDivElement>(null)
  const [slide] = useState(() => new Slide(start, 50))
  const [chosen, setChosen] = useState(start)
  const last = cards.length - 1
  const front = Math.min(chosen, last)

  function goTo(card: number) {
    const next = clamp(card, 0, last)
    setChosen(next)
    slide.to(next)
  }

  // Puts every card where it belongs at this moment
  useLayoutEffect(() => {
    function draw() {
      const places = Array.from(deck.current?.children ?? []) as HTMLElement[]
      const width = places[0]?.offsetWidth ?? 0
      places.forEach(({ style }, i) => {
        const away = i - slide.now
        const far = Math.abs(away)
        const x = Math.sign(away) * width * (Math.min(1, far) * 0.86 + Math.max(0, far - 1) * 0.5)
        style.transform =
          far > 0.001 ? `translate3d(${x}px, 0, ${Math.min(far, 3) * -150}px) rotateY(${clamp(away, -1, 1) * -42}deg)` : ''
        style.zIndex = String(20 - Math.round(far * 4))
        style.opacity = String(clamp(2.6 - far))
        style.filter = far > 0.02 ? `brightness(${1 - Math.min(far, 1.6) * 0.16})` : ''
      })
    }
    const stopWatching = slide.watch(draw)
    window.addEventListener('resize', draw)
    return () => {
      stopWatching()
      window.removeEventListener('resize', draw)
    }
  }, [slide, last])

  useEffect(() => {
    if (slide.goal > last) slide.to(Math.max(0, last)) // the last card has disappeared
    const first = deck.current?.firstElementChild
    if (!deck.current || !(first instanceof HTMLElement) || last < 1) return
    return swipe(deck.current, {
      slide,
      step: () => first.offsetWidth * 0.8,
      range: () => [0, last],
      onEnd: (card) => {
        setChosen(card)
        slide.to(card)
      },
    })
  }, [slide, last])

  function press(event: KeyboardEvent) {
    const way = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!way || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    event.preventDefault()
    goTo(front + way)
  }

  /** Cards at the side cannot be used, so a click on one arrives here. */
  function click(event: MouseEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return
    const { left, width } = event.currentTarget.getBoundingClientRect()
    goTo(front + (event.clientX > left + width / 2 ? 1 : -1))
  }

  return (
    <div role="group" aria-label={label} data-keys onKeyDown={press} className={cn('grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {heading}
        {last > 0 && (
          <div className="flex items-center gap-3">
            <Arrow way="before" card={cards[front - 1]?.name} onClick={() => goTo(front - 1)} />
            <span aria-hidden="true" className="flex gap-1.5">
              {cards.map(({ key }, i) => (
                <i key={key} className={cn('h-2.5 rounded-pill bg-current transition-[width,opacity] duration-300', i === front ? 'w-7' : 'w-2.5 opacity-45')} />
              ))}
            </span>
            <Arrow way="after" card={cards[front + 1]?.name} onClick={() => goTo(front + 1)} />
            <span className="sr-only" aria-live="polite">
              {cards[front]?.name}, card {front + 1} of {cards.length}
            </span>
          </div>
        )}
      </div>
      <div
        ref={deck}
        onClick={click}
        className={cn('grid touch-pan-y touch-pinch-zoom py-3 select-none perspective-[1200px]', last > 0 && 'cursor-grab active:cursor-grabbing')}
      >
        {cards.map(({ key, content }, i) => (
          <div key={key} inert={i !== front} className={cn('col-start-1 row-start-1 justify-self-center', cardWidth)}>
            {content}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Stays in place at both ends, so that the keyboard does not lose it. */
function Arrow({ way, card, onClick }: { way: 'before' | 'after'; card?: string; onClick: () => void }) {
  const Icon = way === 'before' ? ArrowLeft : ArrowRight
  return (
    <button
      type="button"
      aria-label={card ? `Show ${card}` : `No card ${way} this one`}
      aria-disabled={!card}
      onClick={onClick}
      className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full border-2 border-current transition-colors hover:bg-accent hover:text-accent-foreground aria-disabled:cursor-default aria-disabled:opacity-50"
    >
      <Icon aria-hidden="true" className="size-5" />
    </button>
  )
}
