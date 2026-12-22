import { useQuery } from '@tanstack/react-query'
import { CalendarDays, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useAuth } from '@/auth/auth-context'
import { CommunityActions } from '@/components/community-actions'
import { CommunityGrid } from '@/components/community-grid'
import { DateBadge } from '@/components/date-badge'
import { EmptyState, ErrorCard, LoadingCards } from '@/components/page-states'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { crewApi, keys, type UpcomingEvent } from '@/lib/crew-api'
import { formatTime, rsvpNames } from '@/lib/format'

export function DashboardPage() {
  const { user } = useAuth()
  const communities = useQuery({ queryKey: keys.communities, queryFn: crewApi.communities })
  const events = useQuery({ queryKey: keys.myEvents, queryFn: crewApi.myUpcomingEvents })
  const error = communities.error ?? events.error

  let content: ReactNode
  if (communities.data && events.data) {
    content = (
      <>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Communities" value={communities.data.length} />
          <StatCard label="Upcoming events" value={events.data.length} />
          <StatCard label="Open polls" />
          <StatCard label="You are owed" />
        </div>
        <div className="grid items-start gap-6 lg:grid-cols-3">
          <section aria-labelledby="my-communities" className="grid gap-4 lg:col-span-2">
            <h2 id="my-communities" className="text-section">
              Your communities
            </h2>
            {communities.data.length > 0 ? (
              <CommunityGrid communities={communities.data} events={events.data} />
            ) : (
              <EmptyState icon={Users} title="No communities yet">
                Create one for your group, or join a friend's with an invite code.
              </EmptyState>
            )}
          </section>
          <NextUp events={events.data} />
        </div>
      </>
    )
  } else if (error) {
    content = (
      <ErrorCard
        message={error.message}
        onRetry={() => {
          void communities.refetch()
          void events.refetch()
        }}
      />
    )
  } else {
    content = <LoadingCards />
  }

  return (
    <div className="grid gap-6">
      <title>Dashboard | Crew</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-title wrap-anywhere">Welcome back, {user?.name}</h1>
        <CommunityActions />
      </div>
      {content}
    </div>
  )
}

/** Without a value, the card belongs to a feature that is not built yet. */
function StatCard({ label, value }: { label: string; value?: number }) {
  return (
    <Card>
      <p className="text-small font-medium text-muted-foreground">{label}</p>
      {value === undefined ? (
        <p className="mt-2 text-sm text-muted-foreground">Coming soon</p>
      ) : (
        <p className="mt-1 font-heading text-2xl font-bold">{value}</p>
      )}
    </Card>
  )
}

const SHOWN = 5

function NextUp({ events }: { events: UpcomingEvent[] }) {
  return (
    <Card aria-labelledby="next-up" className="grid gap-4">
      <h2 id="next-up" className="flex items-center gap-2 text-section">
        <CalendarDays aria-hidden="true" className="size-5 text-accent-foreground" />
        Next up
      </h2>
      {events.length === 0 && <p className="text-sm text-muted-foreground">No upcoming events yet.</p>}
      <ul className="grid gap-4">
        {events.slice(0, SHOWN).map((event) => (
          <li key={event.id} className="flex items-start gap-3">
            <DateBadge date={event.eventDate} />
            <div className="grid min-w-0 justify-items-start gap-0.5">
              <h3 className="text-sm wrap-anywhere">{event.title}</h3>
              <p className="text-small wrap-anywhere text-muted-foreground">
                {formatTime(event.eventDate)},{' '}
                <Link to={`/communities/${event.communityId}`} className="text-accent-foreground underline">
                  {event.communityName}
                </Link>
              </p>
              <Badge className="mt-1">{event.myRsvp ? rsvpNames[event.myRsvp] : 'Not answered'}</Badge>
            </div>
          </li>
        ))}
      </ul>
      {events.length > SHOWN && (
        <p className="text-small text-muted-foreground">And {events.length - SHOWN} more later.</p>
      )}
    </Card>
  )
}
