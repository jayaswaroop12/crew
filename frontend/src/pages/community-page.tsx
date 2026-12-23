import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Plus } from 'lucide-react'
import { Fragment, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useAuth } from '@/auth/auth-context'
import { CardDeck } from '@/components/card-deck'
import { CopyInviteButton } from '@/components/copy-invite-button'
import { EventCard } from '@/components/event-card'
import { FilterPills } from '@/components/filter-pills'
import { ErrorCard } from '@/components/page-states'
import { PollSummary } from '@/components/poll-summary'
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

/** Slides up over the main pages. Its parts are cards that slide, with the events in front. */
export function CommunityPage() {
  const community = useCommunity()
  const cards = [
    { key: 'people', name: 'People', content: <PeopleCard community={community} /> },
    { key: 'events', name: 'Events', content: <EventsCard community={community} /> },
    { key: 'polls', name: 'Polls', content: <PollCard community={community} /> },
    { key: 'balances', name: 'Balances', content: <BalancesCard community={community} /> },
    { key: 'activity', name: 'Recent activity', content: <RecentActivity community={community} /> },
  ]
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <title>{`${community.name} | Crew`}</title>
      <Head community={community} />
      <CardDeck key={community.id} label={`Parts of ${community.name}`} cards={cards} start={1} cardWidth="w-[min(620px,88cqw)]" />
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

function Head({ community }: { community: Community }) {
  const events = useEvents(community.id)
  const polls = useOpenPolls(community.id)
  return (
    <header className="grid justify-items-start gap-3 lg:max-w-[62%]">
      {/* On a phone the friend stands beside the first two lines */}
      <div className="grid min-h-22 max-w-[58%] content-start justify-items-start gap-3 lg:min-h-0 lg:max-w-none">
        <Button asChild variant="link" size="inline">
          <Link to="/community">
            <ArrowLeft aria-hidden="true" />
            All communities
          </Link>
        </Button>
        <Badge className="bg-primary text-primary-foreground">You are the {roleNames[community.myRole].toLowerCase()}</Badge>
      </div>
      <h1 className="text-title wrap-anywhere">
        <RisingLetters>{community.name}</RisingLetters>
      </h1>
      {community.description && <p className="max-w-prose wrap-anywhere">{community.description}</p>}
      <p className="font-semibold">
        {plural(community.memberCount, 'member')}
        {events.data && `, ${plural(events.data.Upcoming.length, 'upcoming event')}`}
        {polls.data && `, ${plural(polls.data.length, 'open poll')}`}
      </p>
      {community.inviteCode && <CopyInviteButton code={community.inviteCode} label="Copy invite link" />}
    </header>
  )
}

const LONG_WORD = 12

/** The letters of the title rise one after the other while the community slides up (--up comes from lib/stage.ts). */
function RisingLetters({ children }: { children: string }) {
  const words = children.split(' ')
  return (
    <>
      <span className="sr-only">{children}</span>
      <span aria-hidden="true">
        {words.map((word, w) => {
          const before = words.slice(0, w).join(' ').length
          return (
            <Fragment key={w}>
              {w > 0 && ' '}
              <span className={word.length > LONG_WORD ? undefined : 'whitespace-nowrap'}>
                {Array.from(word).map((letter, i) => (
                  <span key={i} className="rises inline-block" style={{ '--place': (before + i) / children.length }}>
                    {letter}
                  </span>
                ))}
              </span>
            </Fragment>
          )
        })}
      </span>
    </>
  )
}

const FACES = 5

function PeopleCard({ community }: { community: Community }) {
  const members = useQuery({ queryKey: keys.members(community.id), queryFn: () => crewApi.members(community.id) })
  const hidden = community.memberCount - FACES
  return (
    <DeckCard id="people" title="People">
      {members.data ? (
        <ul className="grid gap-3">
          {members.data.slice(0, FACES).map((member) => (
            <li key={member.userId} className="flex items-center gap-3">
              <Avatar name={member.name} className="size-11" />
              <span className="min-w-0 flex-1 font-semibold wrap-anywhere">{member.name}</span>
              <Badge>{roleNames[member.role]}</Badge>
            </li>
          ))}
        </ul>
      ) : members.error ? (
        <ErrorCard message={members.error.message} onRetry={() => void members.refetch()} />
      ) : (
        <ListLoading />
      )}
      {hidden > 0 && <p className="text-sm">And {hidden} more.</p>}
      {community.inviteCode && (
        <div className="grid min-w-0 gap-1 border-t pt-4">
          <h3 className="text-base">Invite link</h3>
          <p className="text-sm break-all">{inviteLink(community.inviteCode)}</p>
        </div>
      )}
      <Button asChild variant="outline" className="mt-auto">
        <Link to={`/communities/${community.id}/members`}>
          {community.myRole === 'MEMBER' ? 'View members and roles' : 'Manage members and roles'}
        </Link>
      </Button>
    </DeckCard>
  )
}

/** One card of the community. */
function DeckCard({ id, title, action, children }: { id: string; title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card aria-labelledby={id} className="flex min-h-96 flex-col gap-4 sm:p-6">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
        <h2 id={id} className="text-section">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </Card>
  )
}

function NewButton({ to, children }: { to: string; children: string }) {
  return (
    <Button asChild>
      <Link to={to}>
        <Plus aria-hidden="true" />
        {children}
      </Link>
    </Button>
  )
}

const FIRST = 3

function EventsCard({ community }: { community: Community }) {
  const [filter, setFilter] = useState<'Upcoming' | 'Past'>('Upcoming')
  const [all, setAll] = useState(false)
  const events = useEvents(community.id)
  const shown = events.data?.[filter]
  const mayCreate = community.myRole !== 'MEMBER'
  return (
    <DeckCard
      id="events"
      title="Events"
      action={mayCreate && <NewButton to={`/communities/${community.id}/events/new`}>New event</NewButton>}
    >
      {events.data && (
        <FilterPills
          label="Filter events"
          options={[
            { value: 'Upcoming', count: events.data.Upcoming.length },
            { value: 'Past', count: events.data.Past.length },
          ]}
          selected={filter}
          onSelect={(value) => {
            setFilter(value)
            setAll(false)
          }}
        />
      )}
      {shown ? (
        shown.length > 0 ? (
          <ul className="grid gap-4">
            {shown.slice(0, all ? undefined : FIRST).map((event) => (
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
      {shown && shown.length > FIRST && !all && (
        <Button variant="outline" className="mt-auto" onClick={() => setAll(true)}>
          Show all {shown.length}
        </Button>
      )}
    </DeckCard>
  )
}

/** The newest open poll with its live results. */
function PollCard({ community }: { community: Community }) {
  const polls = useOpenPolls(community.id)
  const mayCreate = community.myRole !== 'MEMBER'
  return (
    <DeckCard
      id="polls"
      title="Polls"
      action={mayCreate && <NewButton to={`/communities/${community.id}/polls/new`}>New poll</NewButton>}
    >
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
      <Button asChild variant="outline" className="mt-auto">
        <Link to="/polls">Open polls</Link>
      </Button>
    </DeckCard>
  )
}

/** Only the payments that concern me: green is money for me, red is money that I owe. */
function BalancesCard({ community }: { community: Community }) {
  const { user } = useAuth()
  const balances = useQuery({ queryKey: keys.balances(community.id), queryFn: () => crewApi.balances(community.id) })
  const mine = balances.data?.payments.filter((one) => one.toUserId === user?.id || one.fromUserId === user?.id)
  return (
    <DeckCard id="balances" title="Balances">
      {mine ? (
        mine.length > 0 ? (
          <ul className="grid gap-3">
            {mine.map((payment) => {
              const forMe = payment.toUserId === user?.id
              return (
                <li key={`${payment.fromUserId}-${payment.toUserId}`} className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 wrap-anywhere">{forMe ? `${payment.from} owes you` : `You owe ${payment.to}`}</span>
                  <span className={cn('shrink-0 text-xl font-bold', forMe ? 'text-success' : 'text-destructive')}>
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
      <Button asChild variant="outline" className="mt-auto">
        <Link to={`/communities/${community.id}/expenses`}>Open expenses</Link>
      </Button>
    </DeckCard>
  )
}

function RecentActivity({ community }: { community: Community }) {
  const activity = useQuery({ queryKey: keys.activity(community.id), queryFn: () => crewApi.activity(community.id) })
  return (
    <DeckCard id="recent-activity" title="Recent activity">
      {activity.data ? (
        activity.data.items.length > 0 ? (
          <ul className="grid gap-3">
            {activity.data.items.slice(0, 6).map((item) => (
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
    </DeckCard>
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
