import { Link } from 'react-router'
import { DateBadge } from '@/components/date-badge'
import { Badge } from '@/components/ui/badge'
import type { UpcomingEvent } from '@/lib/crew-api'
import { formatTime, rsvpNames } from '@/lib/format'

/** One line of "Next up" and of the Events page. */
export function UpcomingEventItem({ event }: { event: UpcomingEvent }) {
  return (
    <li className="flex items-start gap-3">
      <DateBadge date={event.eventDate} />
      <div className="grid min-w-0 justify-items-start gap-0.5">
        <h3 className="text-sm wrap-anywhere">
          <Link to={`/communities/${event.communityId}/events/${event.id}`} className="hover:underline">
            {event.title}
          </Link>
        </h3>
        <p className="text-small wrap-anywhere text-muted-foreground">
          {formatTime(event.eventDate)},{' '}
          <Link to={`/communities/${event.communityId}`} className="text-accent-foreground underline">
            {event.communityName}
          </Link>
        </p>
        <Badge className="mt-1">{event.myRsvp ? rsvpNames[event.myRsvp] : 'Not answered'}</Badge>
      </div>
    </li>
  )
}
