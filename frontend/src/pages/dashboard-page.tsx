import { useQuery } from '@tanstack/react-query'
import { Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useAuth } from '@/auth/auth-context'
import { CardDeck } from '@/components/card-deck'
import { CommunityActions } from '@/components/community-actions'
import { CommunityRows } from '@/components/community-rows'
import { EventFlipCard } from '@/components/event-flip-card'
import { Money } from '@/components/money'
import { EmptyState, ErrorCard, LoadingCards } from '@/components/page-states'
import { Button } from '@/components/ui/button'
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
        <div className="on-cream slides-later grid grid-cols-2 gap-y-4 rounded-card bg-card py-4 [--turn:2] @lg:grid-cols-4">
          <Stat label="Communities" value={communities.data.length} />
          <Stat label="Upcoming events" value={events.data.length} />
          <Stat label="Open polls" value={polls.data.filter((poll) => isOpen(poll)).length} />
          <Stat label="You are owed" value={<Money amount={owed} className="text-2xl" />} green />
        </div>
        <NextUp events={events.data} />
        <section aria-labelledby="my-communities" className="grid gap-4">
          <h2 id="my-communities" className="text-section">
            Your communities
          </h2>
          {communities.data.length > 0 ? (
            <CommunityRows communities={communities.data} events={events.data} />
          ) : (
            <EmptyState icon={Users} title="No communities yet">
              Create one for your group, or join a friend's with an invite code.
            </EmptyState>
          )}
        </section>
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
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <title>Dashboard | Crew</title>
      <h1 className="text-lead font-normal wrap-anywhere normal-case">Welcome back, {user?.name}</h1>
      <CommunityActions />
      {content}
    </div>
  )
}

function Stat({ label, value, green }: { label: string; value: ReactNode; green?: boolean }) {
  return (
    <section className="flex flex-col justify-between gap-1 border-l-2 px-4 nth-[2n+1]:border-l-0 @lg:nth-3:border-l-2">
      <p className="text-small leading-tight font-semibold">{label}</p>
      <p className={cn('flex h-9 items-center font-heading text-4xl leading-none font-black wrap-anywhere', green && 'text-success')}>{value}</p>
    </section>
  )
}

const SHOWN = 5

function NextUp({ events }: { events: UpcomingEvent[] }) {
  const heading = (
    <h2 id="next-up" className="text-section">
      Next up
    </h2>
  )
  return (
    <section aria-labelledby="next-up" className="grid grid-cols-[minmax(0,1fr)] gap-2">
      {events.length > 0 ? (
        <CardDeck
          label="Next events"
          heading={heading}
          cards={events.slice(0, SHOWN).map((event) => ({ key: event.id, name: event.title, content: <EventFlipCard event={event} /> }))}
          cardWidth="w-[min(300px,80cqw)]"
          className="*:last:mask-x-from-90% *:last:mask-x-to-100%"
        />
      ) : (
        <>
          {heading}
          <p>No upcoming events yet.</p>
        </>
      )}
      {events.length > SHOWN && (
        <Button asChild variant="link" size="inline" className="justify-self-start">
          <Link to="/events">See all {events.length} events</Link>
        </Button>
      )}
    </section>
  )
}
