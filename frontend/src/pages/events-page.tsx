import { useQuery } from '@tanstack/react-query'
import { CalendarDays } from 'lucide-react'
import { EmptyState, ErrorCard, LoadingCards } from '@/components/page-states'
import { Card } from '@/components/ui/card'
import { UpcomingEventItem } from '@/components/upcoming-event-item'
import { crewApi, keys } from '@/lib/crew-api'

/** The "Events" menu link: upcoming events of all my communities. */
export function EventsPage() {
  const events = useQuery({ queryKey: keys.myEvents, queryFn: crewApi.myUpcomingEvents })
  return (
    <div className="grid gap-6">
      <title>Events | Crew</title>
      <div>
        <h1 className="text-title">Events</h1>
        <p className="text-muted-foreground">Upcoming events from all your communities</p>
      </div>
      {events.data ? (
        events.data.length > 0 ? (
          <Card>
            <h2 className="sr-only">Upcoming events</h2>
            <ul className="grid gap-5">
              {events.data.map((event) => (
                <UpcomingEventItem key={event.id} event={event} />
              ))}
            </ul>
          </Card>
        ) : (
          <EmptyState icon={CalendarDays} title="No upcoming events">
            When a community plans an event, it will appear here.
          </EmptyState>
        )
      ) : events.error ? (
        <ErrorCard message={events.error.message} onRetry={() => void events.refetch()} />
      ) : (
        <LoadingCards />
      )}
    </div>
  )
}
