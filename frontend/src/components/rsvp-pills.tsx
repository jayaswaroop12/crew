import { Pill } from '@/components/ui/pill'
import type { CrewEvent, RsvpStatus } from '@/lib/crew-api'
import { hasStarted, rsvpNames } from '@/lib/format'
import { useAnswer } from '@/lib/use-answer'

/** Going, Maybe and Can't go, with counts. Switched off once the event has started. */
export function RsvpPills({ communityId, event }: { communityId: number; event: CrewEvent }) {
  const answer = useAnswer(communityId, event.id)
  const closed = hasStarted(event.eventDate)
  const pills: { status: RsvpStatus; count: number }[] = [
    { status: 'GOING', count: event.rsvpCounts.going },
    { status: 'MAYBE', count: event.rsvpCounts.maybe },
    { status: 'NOT_GOING', count: event.rsvpCounts.notGoing },
  ]
  return (
    <div role="group" aria-label={`Your RSVP for ${event.title}`} className="flex flex-wrap gap-2">
      {pills.map(({ status, count }) => (
        <Pill
          key={status}
          selected={event.myRsvp === status}
          disabled={answer.isPending || closed}
          onClick={() => answer.mutate(status)}
          className={closed ? 'opacity-60' : undefined}
        >
          {rsvpNames[status]} {count}
        </Pill>
      ))}
    </div>
  )
}
