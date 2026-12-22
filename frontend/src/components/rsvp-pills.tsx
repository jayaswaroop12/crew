import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { crewApi, keys, type CrewEvent, type RsvpStatus } from '@/lib/crew-api'
import { hasStarted, rsvpNames } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Going, Maybe and Can't go, with counts. Switched off once the event has started. */
export function RsvpPills({ communityId, event }: { communityId: number; event: CrewEvent }) {
  const queryClient = useQueryClient()
  const answer = useMutation({
    mutationFn: (status: RsvpStatus) => crewApi.answer(communityId, event.id, status),
    onSuccess: (updated) => {
      // The backend returns the event with its new counts, so put it straight into the list.
      queryClient.setQueryData<CrewEvent[]>(keys.events(communityId), (events) =>
        events?.map((old) => (old.id === updated.id ? updated : old)),
      )
      queryClient.setQueryData(keys.event(communityId, event.id), updated)
      void queryClient.invalidateQueries({ queryKey: keys.attendees(communityId, event.id) })
      void queryClient.invalidateQueries({ queryKey: keys.activity(communityId) })
      void queryClient.invalidateQueries({ queryKey: keys.myEvents })
    },
    onError: (error) => toast.error(error.message),
  })
  const closed = hasStarted(event.eventDate)
  const pills: { status: RsvpStatus; count: number }[] = [
    { status: 'GOING', count: event.rsvpCounts.going },
    { status: 'MAYBE', count: event.rsvpCounts.maybe },
    { status: 'NOT_GOING', count: event.rsvpCounts.notGoing },
  ]
  return (
    <div role="group" aria-label={`Your RSVP for ${event.title}`} className="flex flex-wrap gap-2">
      {pills.map(({ status, count }) => (
        <button
          key={status}
          type="button"
          aria-pressed={event.myRsvp === status}
          disabled={answer.isPending || closed}
          onClick={() => answer.mutate(status)}
          className={cn(
            'h-9 cursor-pointer rounded-pill border px-3.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed',
            event.myRsvp === status
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-input bg-card enabled:hover:bg-accent',
            closed && 'opacity-60',
          )}
        >
          {rsvpNames[status]} {count}
        </button>
      ))}
    </div>
  )
}
