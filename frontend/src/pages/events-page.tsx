import { useQuery } from '@tanstack/react-query'
import { CalendarDays } from 'lucide-react'
import { EventRow } from '@/components/event-row'
import { OverviewTitle } from '@/components/overview-layout'
import { EmptyState, ErrorCard, LoadingCards } from '@/components/page-states'
import { crewApi, keys } from '@/lib/crew-api'

/** The "Events" menu link: upcoming events of all my communities. */
export function EventsPage() {
  const events = useQuery({ queryKey: keys.myEvents, queryFn: crewApi.myUpcomingEvents })
  return (
    <div className="grid gap-6">
      <title>Events | Crew</title>
      <OverviewTitle title="Events">Events from all your communities. Tap an answer to change it.</OverviewTitle>
      {events.data ? (
        events.data.length > 0 ? (
          <ul className="grid gap-3.5">
            {events.data.map((event, i) => (
              <EventRow key={event.id} event={event} index={i} />
            ))}
          </ul>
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
