import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { PollSummary } from '@/components/poll-summary'
import { Link } from 'react-router'
import { useAuth } from '@/auth/auth-context'
import { CopyInviteButton } from '@/components/copy-invite-button'
import { EventCard } from '@/components/event-card'
import { FilterPills } from '@/components/filter-pills'
import { ErrorCard } from '@/components/page-states'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { crewApi, keys, type Community } from '@/lib/crew-api'
import { formatDateTime, formatMoney, hasStarted, plural, roleNames } from '@/lib/format'
import { inviteLink } from '@/lib/invite'
import { isOpen, LIVE, useNow } from '@/lib/polls'
import { useCommunity } from '@/lib/use-community'
import { cn } from '@/lib/utils'

export function CommunityPage() {
  const community = useCommunity()
  return (
    <div className="grid gap-6">
      <title>{`${community.name} | Crew`}</title>
      <Hero community={community} />
      <div className="grid items-start gap-6 lg:grid-cols-3">
        <div className="grid gap-6 lg:col-span-2">
          <EventsCard community={community} />
          <RecentActivity community={community} />
        </div>
        <div className="grid gap-6">
          <PollCard community={community} />
          <BalancesCard community={community} />
        </div>
      </div>
    </div>
  )
}

/** Both the banner and the list use this, but TanStack Query asks the backend only once. */
function useEvents(communityId: number) {
  return useQuery({
    queryKey: keys.events(communityId),
    queryFn: () => crewApi.events(communityId),
    // The backend sorts by date, so the past ones are turned around: the newest first
    select: (events) => ({
      Upcoming: events.filter((event) => !hasStarted(event.eventDate)),
      Past: events.filter((event) => hasStarted(event.eventDate)).reverse(),
    }),
  })
}

/** Like the events: the banner and the card share one answer. It is fetched again every few seconds. */
function useOpenPolls(communityId: number) {
  const now = useNow()
  const polls = useQuery({
    queryKey: keys.polls(communityId),
    queryFn: () => crewApi.polls(communityId),
    refetchInterval: LIVE,
  })
  return { ...polls, data: polls.data?.filter((poll) => isOpen(poll, now)) }
}

const FACES = 5

function Hero({ community }: { community: Community }) {
  const members = useQuery({ queryKey: keys.members(community.id), queryFn: () => crewApi.members(community.id) })
  const events = useEvents(community.id)
  const polls = useOpenPolls(community.id)
  const hidden = community.memberCount - FACES
  return (
    <section className="flex flex-col gap-6 rounded-hero bg-hero p-5 text-white sm:p-8 lg:flex-row lg:items-end lg:justify-between">
      <div className="grid min-w-0 justify-items-start gap-3">
        <Badge>You are the {roleNames[community.myRole].toLowerCase()}</Badge>
        <h1 className="text-title wrap-anywhere">{community.name}</h1>
        {community.description && <p className="wrap-anywhere text-hero-muted">{community.description}</p>}
        <p className="text-sm text-hero-muted">
          {plural(community.memberCount, 'member')}
          {events.data && `, ${plural(events.data.Upcoming.length, 'upcoming event')}`}
          {polls.data && `, ${plural(polls.data.length, 'open poll')}`}
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <div aria-hidden="true" className="flex h-10 -space-x-2">
            {members.data?.slice(0, FACES).map((member) => (
              <Avatar key={member.userId} name={member.name} className="size-10 border-2 border-hero-from" />
            ))}
            {hidden > 0 && (
              <span className="inline-flex h-10 min-w-10 items-center justify-center rounded-full border-2 border-hero-from bg-card px-1.5 text-small font-semibold text-foreground">
                +{hidden}
              </span>
            )}
          </div>
          <Link
            to={`/communities/${community.id}/members`}
            className="text-sm font-semibold text-white underline underline-offset-4 outline-white hover:no-underline focus-visible:outline-white"
          >
            {community.myRole === 'MEMBER' ? 'View members and roles' : 'Manage members and roles'}
          </Link>
        </div>
      </div>
      {community.inviteCode && (
        <div className="grid min-w-0 gap-3 rounded-card bg-card p-5 text-foreground lg:w-80 lg:shrink-0">
          <h2 className="text-sm">Invite link</h2>
          <p className="truncate text-small text-muted-foreground" title={inviteLink(community.inviteCode)}>
            {inviteLink(community.inviteCode)}
          </p>
          <CopyInviteButton code={community.inviteCode} label="Copy" />
        </div>
      )}
    </section>
  )
}

function EventsCard({ community }: { community: Community }) {
  const [filter, setFilter] = useState<'Upcoming' | 'Past'>('Upcoming')
  const events = useEvents(community.id)
  const shown = events.data?.[filter]
  const mayCreate = community.myRole !== 'MEMBER'
  return (
    <Card aria-labelledby="events" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="events" className="text-section">
          Events
        </h2>
        {mayCreate && (
          <Button asChild>
            <Link to={`/communities/${community.id}/events/new`}>
              <Plus aria-hidden="true" />
              New event
            </Link>
          </Button>
        )}
      </div>
      {events.data && (
        <FilterPills
          label="Filter events"
          options={[
            { value: 'Upcoming', count: events.data.Upcoming.length },
            { value: 'Past', count: events.data.Past.length },
          ]}
          selected={filter}
          onSelect={setFilter}
        />
      )}
      {shown ? (
        shown.length > 0 ? (
          <ul className="grid gap-4">
            {shown.map((event) => (
              <EventCard key={event.id} communityId={community.id} event={event} />
            ))}
          </ul>
        ) : filter === 'Past' ? (
          <p className="text-muted-foreground">No past events yet.</p>
        ) : (
          <p className="text-muted-foreground">
            No upcoming events. {mayCreate ? 'Plan the next one.' : 'The owner or an admin can plan one.'}
          </p>
        )
      ) : events.error ? (
        <ErrorCard message={events.error.message} onRetry={() => void events.refetch()} />
      ) : (
        <ListLoading />
      )}
    </Card>
  )
}

/** The newest open poll with its live results. */
function PollCard({ community }: { community: Community }) {
  const polls = useOpenPolls(community.id)
  const mayCreate = community.myRole !== 'MEMBER'
  return (
    <Card aria-labelledby="polls" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="polls" className="text-section">
          Polls
        </h2>
        {mayCreate && (
          <Button asChild>
            <Link to={`/communities/${community.id}/polls/new`}>
              <Plus aria-hidden="true" />
              New poll
            </Link>
          </Button>
        )}
      </div>
      {polls.data ? (
        polls.data.length > 0 ? (
          <PollSummary poll={polls.data[0]} />
        ) : (
          <p className="text-sm text-muted-foreground">
            No open polls. {mayCreate ? 'Ask your crew something.' : 'The owner or an admin can create one.'}
          </p>
        )
      ) : polls.error ? (
        <ErrorCard message={polls.error.message} onRetry={() => void polls.refetch()} />
      ) : (
        <ListLoading />
      )}
      <Button asChild variant="outline">
        <Link to="/polls">Open polls</Link>
      </Button>
    </Card>
  )
}

/** Only the payments that concern me: green is money for me, red is money that I owe. */
function BalancesCard({ community }: { community: Community }) {
  const { user } = useAuth()
  const balances = useQuery({ queryKey: keys.balances(community.id), queryFn: () => crewApi.balances(community.id) })
  const mine = balances.data?.payments.filter((one) => one.toUserId === user?.id || one.fromUserId === user?.id)
  return (
    <Card aria-labelledby="balances" className="grid gap-4">
      <h2 id="balances" className="text-section">
        Balances
      </h2>
      {mine ? (
        mine.length > 0 ? (
          <ul className="grid gap-2 text-sm">
            {mine.map((payment) => {
              const forMe = payment.toUserId === user?.id
              return (
                <li key={`${payment.fromUserId}-${payment.toUserId}`} className="flex justify-between gap-3">
                  <span className="min-w-0 wrap-anywhere">{forMe ? `${payment.from} owes you` : `You owe ${payment.to}`}</span>
                  <span className={cn('shrink-0 font-semibold', forMe ? 'text-success' : 'text-destructive')}>
                    {formatMoney(payment.amount)}
                  </span>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">You are settled up.</p>
        )
      ) : balances.error ? (
        <ErrorCard message={balances.error.message} onRetry={() => void balances.refetch()} />
      ) : (
        <ListLoading />
      )}
      <Button asChild variant="outline">
        <Link to={`/communities/${community.id}/expenses`}>Open expenses</Link>
      </Button>
    </Card>
  )
}

function RecentActivity({ community }: { community: Community }) {
  const activity = useQuery({ queryKey: keys.activity(community.id), queryFn: () => crewApi.activity(community.id) })
  return (
    <Card aria-labelledby="recent-activity" className="grid gap-4">
      <h2 id="recent-activity" className="text-section">
        Recent activity
      </h2>
      {activity.data ? (
        activity.data.items.length > 0 ? (
          <ul className="grid gap-3">
            {activity.data.items.slice(0, 8).map((item) => (
              <li key={item.id} className="flex items-start gap-3 text-sm">
                <Avatar name={item.userName} />
                <p className="min-w-0 wrap-anywhere">
                  <strong className="font-semibold">{item.userName}</strong> {item.action}
                  <time dateTime={item.createdAt} className="block text-small text-muted-foreground">
                    {formatDateTime(item.createdAt)}
                  </time>
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">Nothing has happened yet.</p>
        )
      ) : activity.error ? (
        <ErrorCard message={activity.error.message} onRetry={() => void activity.refetch()} />
      ) : (
        <ListLoading />
      )}
    </Card>
  )
}

function ListLoading() {
  return (
    <div role="status" className="grid gap-3">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-14" />
      <Skeleton className="h-14" />
    </div>
  )
}
