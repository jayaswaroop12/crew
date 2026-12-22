import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'
import { FormMessage } from '@/components/form-message'
import { ErrorCard, LoadingCards } from '@/components/page-states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ApiError } from '@/lib/api'
import { crewApi, keys } from '@/lib/crew-api'

/** Opened from an invite link. Visitors register or log in first, then come back here. */
export function JoinPage() {
  const { code = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const preview = useQuery({ queryKey: ['invite', code], queryFn: () => crewApi.invitePreview(code) })
  const join = useMutation({
    mutationFn: () => crewApi.join(code),
    onSuccess: (community) => {
      void queryClient.invalidateQueries({ queryKey: keys.communities })
      void queryClient.invalidateQueries({ queryKey: keys.myEvents })
      void navigate(`/communities/${community.id}`, { replace: true })
    },
  })

  if (preview.error && !(preview.error instanceof ApiError && preview.error.status === 404)) {
    return <ErrorCard message={preview.error.message} onRetry={() => void preview.refetch()} />
  }
  if (preview.isPending) return <LoadingCards />

  return (
    <Card className="mx-auto grid max-w-lg justify-items-center gap-4 py-10 text-center">
      <title>Join a community | Crew</title>
      {preview.data ? (
        <>
          <p className="text-muted-foreground">You are invited to join</p>
          <h1 className="text-title wrap-anywhere">{preview.data.communityName}</h1>
          {join.error && <FormMessage kind="error">{join.error.message}</FormMessage>}
          <Button size="lg" disabled={join.isPending} onClick={() => join.mutate()}>
            {join.isPending ? 'Joining...' : 'Join community'}
          </Button>
        </>
      ) : (
        <>
          <h1 className="text-section">This invite link does not work</h1>
          <p className="text-muted-foreground">It may have been replaced. Ask your friend for a new one.</p>
        </>
      )}
      <Button asChild variant="link" size="inline">
        <Link to="/dashboard">Go to dashboard</Link>
      </Button>
    </Card>
  )
}
