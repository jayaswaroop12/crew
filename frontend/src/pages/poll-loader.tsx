import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { ErrorCard, LoadingCards } from '@/components/page-states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ApiError } from '@/lib/api'
import { crewApi, keys, type Poll } from '@/lib/crew-api'
import { LIVE } from '@/lib/polls'
import { useCommunity } from '@/lib/use-community'

/** Loads the poll from the address, keeps its results live, and handles loading, errors and a deleted poll. */
export function PollLoader({ children }: { children: (poll: Poll) => ReactNode }) {
  const community = useCommunity()
  const { pollId = '' } = useParams()
  const poll = useQuery({
    queryKey: keys.poll(community.id, pollId),
    queryFn: () => crewApi.poll(community.id, pollId),
    refetchInterval: (query) => (query.state.error ? false : LIVE),
  })
  const status = poll.error instanceof ApiError ? poll.error.status : 0

  if (status === 400 || status === 404) {
    return (
      <Card className="mx-auto grid max-w-lg justify-items-center gap-3 py-10 text-center">
        <title>Poll not found | Crew</title>
        <h1 className="text-section">This poll does not exist</h1>
        <p className="text-muted-foreground">It may have been deleted.</p>
        <Button asChild>
          <Link to={`/communities/${community.id}`}>Back to community</Link>
        </Button>
      </Card>
    )
  }
  // After a short connection problem the last results stay visible, but not for a removed member (403).
  if (poll.data && status !== 403) return children(poll.data)
  if (poll.error) return <ErrorCard message={poll.error.message} onRetry={() => void poll.refetch()} />
  return <LoadingCards />
}
