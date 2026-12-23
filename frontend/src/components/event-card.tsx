import { Clock, MapPin, Wallet } from 'lucide-react'
import { Link } from 'react-router'
import { DateBadge } from '@/components/date-badge'
import { Money } from '@/components/money'
import { RsvpPills } from '@/components/rsvp-pills'
import type { CrewEvent } from '@/lib/crew-api'
import { formatDateTime, formatTime, hasStarted, rsvpNames } from '@/lib/format'

export function EventCard({ communityId, event }: { communityId: number; event: CrewEvent }) {
  const past = hasStarted(event.eventDate)
  return (
    <li className="flex gap-4 border-t pt-4 first:border-t-0 first:pt-0">
      <DateBadge date={event.eventDate} />
      <div className="grid min-w-0 flex-1 gap-2">
        <h3 className="text-base wrap-anywhere">
          <Link to={`/communities/${communityId}/events/${event.id}`} className="hover:underline">
            {event.title}
          </Link>
        </h3>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0">
          <li className="flex gap-1.5">
            <Clock aria-hidden="true" />
            {past ? formatDateTime(event.eventDate) : formatTime(event.eventDate)}
          </li>
          <li className="flex min-w-0 gap-1.5 wrap-anywhere">
            <MapPin aria-hidden="true" />
            {event.venue}
          </li>
          {event.budget !== null && (
            <li className="flex gap-1.5">
              <Wallet aria-hidden="true" />
              <Money amount={event.budget} />
            </li>
          )}
        </ul>
        {past ? <FinalAnswers event={event} /> : <RsvpPills communityId={communityId} event={event} />}
      </div>
    </li>
  )
}

function FinalAnswers({ event }: { event: CrewEvent }) {
  const { going, maybe, notGoing } = event.rsvpCounts
  return (
    <p className="text-sm">
      {going} going, {maybe} maybe, {notGoing} can't go.{' '}
      {event.myRsvp ? `You answered "${rsvpNames[event.myRsvp]}".` : 'You did not answer.'}
    </p>
  )
}
