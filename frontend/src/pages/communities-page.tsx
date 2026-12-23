import { useQuery } from '@tanstack/react-query'
import { Users } from 'lucide-react'
import { CommunityActions } from '@/components/community-actions'
import { CommunityRows } from '@/components/community-rows'
import { OverviewTitle } from '@/components/overview-layout'
import { EmptyState, ErrorCard, LoadingCards } from '@/components/page-states'
import { crewApi, keys } from '@/lib/crew-api'

/** The "Community" menu link: all my communities, using the same cards as the dashboard. */
export function CommunitiesPage() {
  const communities = useQuery({ queryKey: keys.communities, queryFn: crewApi.communities })
  const events = useQuery({ queryKey: keys.myEvents, queryFn: crewApi.myUpcomingEvents })
  const error = communities.error ?? events.error
  return (
    <div className="grid gap-6">
      <title>Your communities | Crew</title>
      <OverviewTitle title="Your communities">Your communities, in one place</OverviewTitle>
      <CommunityActions />
      {communities.data && events.data ? (
        communities.data.length > 0 ? (
          <>
            <h2 className="sr-only">All communities</h2>
            <CommunityRows communities={communities.data} events={events.data} />
          </>
        ) : (
          <EmptyState icon={Users} title="No communities yet">
            Create one for your group, or join a friend's with an invite code.
          </EmptyState>
        )
      ) : error ? (
        <ErrorCard
          message={error.message}
          onRetry={() => {
            void communities.refetch()
            void events.refetch()
          }}
        />
      ) : (
        <LoadingCards />
      )}
    </div>
  )
}
