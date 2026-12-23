import type { ComponentProps, KeyboardEvent } from 'react'
import { Pill } from '@/components/ui/pill'
import type { RsvpStatus, UpcomingEvent } from '@/lib/crew-api'
import { rsvpNames } from '@/lib/format'
import { useAnswer } from '@/lib/use-answer'
import { cn } from '@/lib/utils'

const choices: RsvpStatus[] = ['GOING', 'MAYBE', 'NOT_GOING']

/** The three answers to one event. They appear after a tap on my answer; Escape closes them again. */
export function AnswerChoices({ event, onDone, className }: { event: UpcomingEvent; onDone: () => void; className?: string }) {
  const answer = useAnswer(event.communityId, event.id)
  function press({ key }: KeyboardEvent) {
    if (key === 'Escape') onDone()
  }
  return (
    <div role="group" aria-label={`Your answer to ${event.title}`} onKeyDown={press} className={cn('flex gap-2', className)}>
      {choices.map((status) => (
        <Pill
          key={status}
          selected={event.myRsvp === status}
          // The keyboard goes on where it was: on my answer, or on the first choice
          autoFocus={status === (event.myRsvp ?? choices[0])}
          disabled={answer.isPending}
          onClick={() => answer.mutate(status, { onSuccess: onDone })}
          className="px-3.5"
        >
          {rsvpNames[status]}
        </Pill>
      ))}
    </div>
  )
}

/** Shows my answer. A tap on it asks again. */
export function AnswerButton({ event, ...props }: { event: UpcomingEvent } & Omit<ComponentProps<'button'>, 'children'>) {
  return (
    <Pill selected={event.myRsvp !== null} aria-pressed={undefined} {...props}>
      <span className="sr-only">Your answer to {event.title}: </span>
      {event.myRsvp ? rsvpNames[event.myRsvp] : 'Answer'}
    </Pill>
  )
}
