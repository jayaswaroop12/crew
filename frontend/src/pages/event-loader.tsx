import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { ErrorCard, LoadingCards } from '@/components/page-states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ApiError } from '@/lib/api'
import { crewApi, keys, type CrewEvent } from '@/lib/crew-api'
import { useCommunity } from '@/lib/use-community'

/** Loads the event from the address, and handles loading, errors and a deleted event. */
export function EventLoader({ children }: { children: (event: CrewEvent) => ReactNode }) {
  const community = useCommunity()
  const { eventId = '' } = useParams()
  const event = useQuery({
    queryKey: keys.event(community.id, eventId),
    queryFn: () => crewApi.event(community.id, eventId),
  })

  if (event.error instanceof ApiError && [400, 404].includes(event.error.status)) {
    return (
      <Card className="mx-auto grid max-w-lg justify-items-center gap-3 py-10 text-center">
        <title>Event not found | Crew</title>
        <h1 className="text-section">This event does not exist</h1>
        <p className="text-muted-foreground">It may have been deleted.</p>
        <Button asChild>
          <Link to={`/communities/${community.id}`}>Back to community</Link>
        </Button>
      </Card>
    )
  }
  if (event.data) return children(event.data)
  if (event.error) return <ErrorCard message={event.error.message} onRetry={() => void event.refetch()} />
  return <LoadingCards />
}
