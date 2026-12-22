import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Clock, MapPin, Wallet } from 'lucide-react'
import { toast } from 'sonner'
import { DateBadge } from '@/components/date-badge'
import { crewApi, keys, type CrewEvent, type RsvpStatus } from '@/lib/crew-api'
import { formatMoney, formatTime, rsvpNames } from '@/lib/format'
import { cn } from '@/lib/utils'

export function EventCard({ communityId, event }: { communityId: number; event: CrewEvent }) {
  return (
    <li className="flex gap-4 border-t pt-4 first:border-t-0 first:pt-0">
      <DateBadge date={event.eventDate} />
      <div className="grid min-w-0 flex-1 gap-2">
        <h3 className="text-base wrap-anywhere">{event.title}</h3>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0">
          <li className="flex gap-1.5">
            <Clock aria-hidden="true" />
            {formatTime(event.eventDate)}
          </li>
          <li className="flex min-w-0 gap-1.5 wrap-anywhere">
            <MapPin aria-hidden="true" />
            {event.venue}
          </li>
          {event.budget !== null && (
            <li className="flex gap-1.5">
              <Wallet aria-hidden="true" />
              {formatMoney(event.budget)}
            </li>
          )}
        </ul>
        <RsvpPills communityId={communityId} event={event} />
      </div>
    </li>
  )
}

function RsvpPills({ communityId, event }: { communityId: number; event: CrewEvent }) {
  const queryClient = useQueryClient()
  const answer = useMutation({
    mutationFn: (status: RsvpStatus) => crewApi.answer(communityId, event.id, status),
    onSuccess: (updated) => {
      // The backend returns the event with its new counts, so put it straight into the list.
      queryClient.setQueryData<CrewEvent[]>(keys.events(communityId), (events) =>
        events?.map((old) => (old.id === updated.id ? updated : old)),
      )
      void queryClient.invalidateQueries({ queryKey: keys.activity(communityId) })
      void queryClient.invalidateQueries({ queryKey: keys.myEvents })
    },
    onError: (error) => toast.error(error.message),
  })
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
          disabled={answer.isPending}
          onClick={() => answer.mutate(status)}
          className={cn(
            'h-9 cursor-pointer rounded-pill border px-3.5 text-sm font-semibold transition-colors disabled:cursor-wait',
            event.myRsvp === status
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-input bg-card hover:bg-accent',
          )}
        >
          {rsvpNames[status]} {count}
        </button>
      ))}
    </div>
  )
}
