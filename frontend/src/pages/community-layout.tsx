import { useQuery } from '@tanstack/react-query'
import { Link, Outlet, useParams } from 'react-router'
import { ErrorCard, LoadingCards } from '@/components/page-states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ApiError } from '@/lib/api'
import { crewApi, keys } from '@/lib/crew-api'

/** Loads the community once for all pages under /communities/:id. */
export function CommunityLayout() {
  const { id = '' } = useParams()
  const community = useQuery({ queryKey: keys.community(id), queryFn: () => crewApi.community(id) })

  // Checked first, so that a removed member does not keep seeing the old copy.
  if (community.error instanceof ApiError && [400, 403, 404].includes(community.error.status)) {
    return (
      <Card className="mx-auto grid max-w-lg justify-items-center gap-3 py-10 text-center">
        <title>Community not available | Crew</title>
        <h1 className="text-section">This community is not available</h1>
        <p className="text-muted-foreground">
          You are not a member, or it no longer exists. To join, ask a friend for the invite link.
        </p>
        <Button asChild>
          <Link to="/dashboard">Back to dashboard</Link>
        </Button>
      </Card>
    )
  }
  if (community.data) return <Outlet context={community.data} />
  if (community.error) {
    return <ErrorCard message={community.error.message} onRetry={() => void community.refetch()} />
  }
  return <LoadingCards />
}
