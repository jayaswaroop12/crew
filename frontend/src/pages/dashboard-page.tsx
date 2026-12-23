import { useQuery } from '@tanstack/react-query'
import { CalendarDays, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useAuth } from '@/auth/auth-context'
import { CommunityActions } from '@/components/community-actions'
import { CommunityGrid } from '@/components/community-grid'
import { Money } from '@/components/money'
import { EmptyState, ErrorCard, LoadingCards } from '@/components/page-states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { UpcomingEventItem } from '@/components/upcoming-event-item'
import { crewApi, keys, type UpcomingEvent } from '@/lib/crew-api'
import { sumMoney } from '@/lib/money'
import { isOpen } from '@/lib/polls'
import { cn } from '@/lib/utils'

export function DashboardPage() {
  const { user } = useAuth()
  const communities = useQuery({ queryKey: keys.communities, queryFn: crewApi.communities })
  const events = useQuery({ queryKey: keys.myEvents, queryFn: crewApi.myUpcomingEvents })
  const polls = useQuery({ queryKey: keys.myPolls, queryFn: crewApi.myPolls })
  const balances = useQuery({ queryKey: keys.myBalances, queryFn: crewApi.myBalances })
  const error = communities.error ?? events.error ?? polls.error ?? balances.error

  let content: ReactNode
  if (communities.data && events.data && polls.data && balances.data) {
    const owed = sumMoney(balances.data.map(({ balance }) => Math.max(balance, 0)))
    content = (
      <>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Communities" value={communities.data.length} />
          <StatCard label="Upcoming events" value={events.data.length} />
          <StatCard label="Open polls" value={polls.data.filter((poll) => isOpen(poll)).length} />
          <StatCard label="You are owed" value={<Money amount={owed} />} green />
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
          void polls.refetch()
          void balances.refetch()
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

function StatCard({ label, value, green }: { label: string; value: ReactNode; green?: boolean }) {
  return (
    <Card>
      <p className="text-small font-medium text-muted-foreground">{label}</p>
      <p className={cn('mt-1 font-heading text-4xl leading-none font-black wrap-anywhere', green && 'text-success')}>{value}</p>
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
          <UpcomingEventItem key={event.id} event={event} />
        ))}
      </ul>
      {events.length > SHOWN && (
        <Button asChild variant="link" size="inline" className="justify-self-start">
          <Link to="/events">See all {events.length} events</Link>
        </Button>
      )}
    </Card>
  )
}
