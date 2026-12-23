import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link } from 'react-router'
import { AnswerButton, AnswerChoices } from '@/components/answer-choices'
import { BigDate, Row } from '@/components/row'
import type { UpcomingEvent } from '@/lib/crew-api'
import { formatTime } from '@/lib/format'

/** An event of the Events page. One tap on my answer opens the three choices. */
export function EventRow({ event, index }: { event: UpcomingEvent; index: number }) {
  const [asking, setAsking] = useState(false)
  const button = useRef<HTMLButtonElement>(null)

  function close() {
    flushSync(() => setAsking(false)) // the button must be back before it can get the focus
    button.current?.focus()
  }

  return (
    <Row index={index}>
      <BigDate date={event.eventDate} />
      <div className="min-w-0 flex-1 basis-28">
        <h2 className="font-sans text-lg leading-snug font-bold wrap-anywhere">
          <Link to={`/communities/${event.communityId}/events/${event.id}`} className="hover:underline">
            {event.title}
          </Link>
        </h2>
        <p className="text-sm wrap-anywhere">
          {formatTime(event.eventDate)},{' '}
          <Link to={`/communities/${event.communityId}`} className="underline">
            {event.communityName}
          </Link>
        </p>
      </div>
      {asking ? (
        <AnswerChoices event={event} onDone={close} className="animate-[choices_0.35s_ease-out] @max-xl:w-full" />
      ) : (
        <AnswerButton ref={button} event={event} onClick={() => setAsking(true)} />
      )}
    </Row>
  )
}
