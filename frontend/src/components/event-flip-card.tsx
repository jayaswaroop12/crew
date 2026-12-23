import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AnswerButton, AnswerChoices } from '@/components/answer-choices'
import { BigDate } from '@/components/row'
import { Badge } from '@/components/ui/badge'
import type { UpcomingEvent } from '@/lib/crew-api'
import { formatTime } from '@/lib/format'
import { Slide } from '@/lib/slide'

const SIDE = 'on-cream rounded-card p-5 backface-hidden'

/** An event as a 3D card. A tap on my answer turns it around: the choices are on its back. */
export function EventFlipCard({ event }: { event: UpcomingEvent }) {
  const card = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const [turn] = useState(() => new Slide(0, 60)) // 0: the front, 1: the back
  const [asking, setAsking] = useState(false)
  const [hasBack, setHasBack] = useState(false) // the back exists only while someone can see it

  useLayoutEffect(
    () =>
      turn.watch(() => {
        if (card.current) card.current.style.transform = turn.now ? `perspective(1000px) rotateY(${turn.now * 180}deg)` : ''
        if (turn.goal === 0 && turn.now < 0.02) setHasBack(false)
      }),
    [turn],
  )

  function ask() {
    setHasBack(true)
    setAsking(true)
    turn.to(1)
  }
  function close() {
    setAsking(false)
    turn.to(0)
    requestAnimationFrame(() => button.current?.focus()) // a moment later, when the front can be used again
  }

  return (
    <div ref={card} className="grid h-full transform-3d">
      <article inert={asking} className={`${SIDE} col-start-1 row-start-1 flex min-h-60 flex-col gap-2 bg-card`}>
        <div className="flex items-start justify-between gap-3">
          <BigDate date={event.eventDate} className="text-[4rem] leading-[0.9]" />
          <Badge className="mt-1 min-w-0 shrink wrap-anywhere">
            <Link to={`/communities/${event.communityId}`} className="hover:underline">
              {event.communityName}
            </Link>
          </Badge>
        </div>
        <h3 className="line-clamp-3 text-xl leading-tight wrap-anywhere">
          <Link to={`/communities/${event.communityId}/events/${event.id}`} className="hover:underline">
            {event.title}
          </Link>
        </h3>
        <p>{formatTime(event.eventDate)}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          <span aria-hidden="true" className="text-sm">
            Your answer
          </span>
          <AnswerButton ref={button} event={event} onClick={ask} />
        </div>
      </article>
      {hasBack && (
        <div
          inert={!asking}
          className={`${SIDE} col-start-1 row-start-1 flex rotate-y-180 flex-col justify-center gap-4 bg-primary text-center`}
        >
          <p className="font-heading text-section">Are you coming?</p>
          <AnswerChoices event={event} onDone={close} className="grid [--color-primary:var(--color-cream)]" />
        </div>
      )}
    </div>
  )
}
