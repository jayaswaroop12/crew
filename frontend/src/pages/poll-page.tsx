import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Pencil, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Choice } from '@/components/choice'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { FormMessage } from '@/components/form-message'
import { PollDeadline, PollResults, PollTags } from '@/components/poll-summary'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ApiError } from '@/lib/api'
import { crewApi, keys, type Poll } from '@/lib/crew-api'
import { isOpen, useNow } from '@/lib/polls'
import { useCommunity } from '@/lib/use-community'
import { PollLoader } from '@/pages/poll-loader'

export function PollPage() {
  return (
    <PollLoader>
      {(poll) => (
        <div className="grid items-start gap-6 lg:grid-cols-5">
          <PollInfo poll={poll} />
          <Card aria-labelledby="results" className="grid gap-4 lg:col-span-2">
            <h2 id="results" className="text-section">
              Results
            </h2>
            <PollResults poll={poll} />
          </Card>
        </div>
      )}
    </PollLoader>
  )
}

function PollInfo({ poll }: { poll: Poll }) {
  const community = useCommunity()
  return (
    <Card className="grid gap-5 lg:col-span-3">
      <title>{`${poll.question} | Crew`}</title>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid min-w-0 justify-items-start gap-2">
          <Link to={`/communities/${community.id}`} className="max-w-full rounded-pill">
            <Badge className="shrink wrap-anywhere hover:underline">{community.name}</Badge>
          </Link>
          <h1 className="text-title wrap-anywhere">{poll.question}</h1>
          <p className="text-small wrap-anywhere text-muted-foreground">Created by {poll.createdBy}</p>
          <PollDeadline poll={poll} />
          <PollTags poll={poll} />
        </div>
        {community.myRole !== 'MEMBER' && <AdminButtons poll={poll} />}
      </div>
      <VoteForm poll={poll} />
    </Card>
  )
}

function VoteForm({ poll }: { poll: Poll }) {
  const { id } = useCommunity()
  const queryClient = useQueryClient()
  // Null means "not touched yet". Then the form shows the saved vote, also when the live results arrive.
  const [touched, setTouched] = useState<number[] | null>(null)
  const [error, setError] = useState('')
  const open = isOpen(poll, useNow())
  const hasVoted = poll.myOptionIds.length > 0
  const existing = poll.options.map((option) => option.id)
  const chosen = (open && touched ? touched : poll.myOptionIds).filter((optionId) => existing.includes(optionId))
  const unchanged = hasVoted && chosen.length === poll.myOptionIds.length && chosen.every((one) => poll.myOptionIds.includes(one))

  const vote = useMutation({
    mutationFn: () => crewApi.vote(id, poll.id, chosen),
    onSuccess: async (updated) => {
      // Results that were requested before this vote are old, so ignore them.
      await queryClient.cancelQueries({ queryKey: keys.poll(id, poll.id) })
      queryClient.setQueryData(keys.poll(id, poll.id), updated)
      setTouched(null)
      toast.success(hasVoted ? 'Vote changed' : 'Vote saved')
      void queryClient.invalidateQueries({ queryKey: keys.polls(id) })
      void queryClient.invalidateQueries({ queryKey: keys.myPolls })
    },
    onError: (problem) => {
      setError((problem instanceof ApiError && problem.fieldErrors.optionIds) || problem.message)
      void queryClient.invalidateQueries({ queryKey: keys.poll(id, poll.id) })
    },
  })

  function choose(optionId: number, checked: boolean) {
    setError('')
    const others = poll.multipleChoice ? chosen.filter((one) => one !== optionId) : []
    setTouched(checked ? [...others, optionId] : others)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (chosen.length === 0) setError('Choose an option first')
    else vote.mutate()
  }

  return (
    <form onSubmit={submit} className="grid gap-4 border-t pt-5">
      {error && <FormMessage kind="error">{error}</FormMessage>}
      <fieldset disabled={!open} className="grid gap-2">
        <legend className="mb-2 font-heading text-section font-semibold">
          {!open ? 'Options' : poll.multipleChoice ? 'Choose one or more' : 'Choose one'}
        </legend>
        {poll.options.map((option) => (
          <Choice
            key={option.id}
            type={poll.multipleChoice ? 'checkbox' : 'radio'}
            name="vote"
            label={option.label}
            checked={chosen.includes(option.id)}
            onChange={(event) => choose(option.id, event.target.checked)}
          />
        ))}
      </fieldset>
      {open ? (
        <>
          <Button type="submit" disabled={vote.isPending || unchanged} className="justify-self-start">
            {vote.isPending ? 'Saving...' : hasVoted ? 'Change vote' : 'Vote'}
          </Button>
          <p className="text-small text-muted-foreground">
            {hasVoted && 'Your vote is saved. '}You can change your vote until the deadline.{' '}
            {poll.anonymous ? 'Nobody in the community can see who voted.' : 'Everyone in the community can see who voted.'}
          </p>
        </>
      ) : (
        <p className="text-small text-muted-foreground">This poll is closed, so votes can no longer change.</p>
      )}
    </form>
  )
}

function AdminButtons({ poll }: { poll: Poll }) {
  const { id } = useCommunity()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [asking, setAsking] = useState(false)
  const remove = useMutation({
    mutationFn: () => crewApi.deletePoll(id, poll.id),
    onSuccess: () => {
      toast.success('Poll deleted')
      void navigate(`/communities/${id}`, { replace: true })
      // Forget every list that still contains the poll.
      for (const queryKey of [keys.poll(id, poll.id), keys.polls(id), keys.activity(id), keys.myPolls]) {
        queryClient.removeQueries({ queryKey })
      }
    },
    onError: (error) => toast.error(error.message),
  })
  return (
    <div className="flex gap-3">
      <Button asChild variant="outline">
        <Link to={`/communities/${id}/polls/${poll.id}/edit`}>
          <Pencil aria-hidden="true" />
          Edit
        </Link>
      </Button>
      <Button variant="outline" className="text-destructive" onClick={() => setAsking(true)}>
        <Trash2 aria-hidden="true" />
        Delete
      </Button>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title="Delete this poll?"
        description={`"${poll.question}" and all its votes are deleted for good.`}
        confirmLabel="Delete poll"
        onConfirm={() => remove.mutate()}
        pending={remove.isPending}
        danger
      />
    </div>
  )
}
