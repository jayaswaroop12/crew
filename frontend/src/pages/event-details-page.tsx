import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, MapPin, Pencil, Trash2, UserRound, Wallet, type LucideIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ErrorCard } from '@/components/page-states'
import { RsvpPills } from '@/components/rsvp-pills'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { crewApi, keys, type CrewEvent, type RsvpStatus } from '@/lib/crew-api'
import { formatDateTime, formatMoney, hasStarted, rsvpNames } from '@/lib/format'
import { useCommunity } from '@/lib/use-community'
import { EventLoader } from '@/pages/event-loader'

export function EventDetailsPage() {
  return (
    <EventLoader>
      {(event) => (
        <div className="grid items-start gap-6 lg:grid-cols-3">
          <EventInfo event={event} />
          <Attendees event={event} />
        </div>
      )}
    </EventLoader>
  )
}

function EventInfo({ event }: { event: CrewEvent }) {
  const community = useCommunity()
  return (
    <Card className="grid gap-5 lg:col-span-2">
      <title>{`${event.title} | Crew`}</title>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid min-w-0 justify-items-start gap-2">
          <Link to={`/communities/${community.id}`} className="max-w-full rounded-pill">
            <Badge className="shrink wrap-anywhere hover:underline">{community.name}</Badge>
          </Link>
          <h1 className="text-title wrap-anywhere">{event.title}</h1>
        </div>
        {community.myRole !== 'MEMBER' && <AdminButtons event={event} />}
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        <Detail icon={UserRound} label="Created by">
          {event.createdBy}
        </Detail>
        <Detail icon={CalendarDays} label="Date and time">
          <time dateTime={event.eventDate}>{formatDateTime(event.eventDate)}</time>
        </Detail>
        <Detail icon={MapPin} label="Venue">
          {event.venue}
        </Detail>
        <Detail icon={Wallet} label="Budget">
          {event.budget === null ? 'Not set' : formatMoney(event.budget)}
        </Detail>
      </dl>
      {event.description && <p className="wrap-anywhere whitespace-pre-line">{event.description}</p>}
      <div className="grid gap-2 border-t pt-5">
        <h2 className="text-section">Your RSVP</h2>
        <RsvpPills communityId={community.id} event={event} />
        {hasStarted(event.eventDate) && (
          <p className="text-small text-muted-foreground">This event has started, so answers are closed.</p>
        )}
      </div>
    </Card>
  )
}

function Detail({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-accent-foreground" />
      <div className="min-w-0">
        <dt className="text-small text-muted-foreground">{label}</dt>
        <dd className="font-medium wrap-anywhere">{children}</dd>
      </div>
    </div>
  )
}

function AdminButtons({ event }: { event: CrewEvent }) {
  const { id } = useCommunity()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [asking, setAsking] = useState(false)
  const remove = useMutation({
    mutationFn: () => crewApi.deleteEvent(id, event.id),
    onSuccess: () => {
      toast.success('Event deleted')
      void navigate(`/communities/${id}`, { replace: true })
      // Forget every list that still contains the event.
      for (const queryKey of [keys.event(id, event.id), keys.events(id), keys.activity(id), keys.myEvents]) {
        queryClient.removeQueries({ queryKey })
      }
    },
    onError: (error) => toast.error(error.message),
  })
  return (
    <div className="flex gap-3">
      <Button asChild variant="outline">
        <Link to={`/communities/${id}/events/${event.id}/edit`}>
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
        title={`Delete ${event.title}?`}
        description="The event and everyone's answers are deleted for good."
        confirmLabel="Delete event"
        onConfirm={() => remove.mutate()}
        pending={remove.isPending}
        danger
      />
    </div>
  )
}

const groups: RsvpStatus[] = ['GOING', 'MAYBE', 'NOT_GOING']

function Attendees({ event }: { event: CrewEvent }) {
  const { id } = useCommunity()
  const attendees = useQuery({
    queryKey: keys.attendees(id, event.id),
    queryFn: () => crewApi.attendees(id, event.id),
  })
  return (
    <Card aria-labelledby="attendees" className="grid gap-4">
      <h2 id="attendees" className="text-section">
        Attendees
      </h2>
      {attendees.data ? (
        attendees.data.length > 0 ? (
          groups.map((status) => {
            const people = attendees.data.filter((person) => person.status === status)
            if (people.length === 0) return null
            return (
              <section key={status} className="grid gap-3">
                <h3 className="font-sans text-small font-semibold text-muted-foreground">
                  {rsvpNames[status]} ({people.length})
                </h3>
                <ul className="grid gap-3">
                  {people.map((person) => (
                    <li key={person.userId} className="flex items-center gap-3 text-sm">
                      <Avatar name={person.name} />
                      <span className="min-w-0 flex-1 font-medium wrap-anywhere">{person.name}</span>
                      <Badge>{rsvpNames[status]}</Badge>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })
        ) : (
          <p className="text-muted-foreground">Nobody has answered yet.</p>
        )
      ) : attendees.error ? (
        <ErrorCard message={attendees.error.message} onRetry={() => void attendees.refetch()} />
      ) : (
        <div role="status" className="grid gap-3">
          <span className="sr-only">Loading</span>
          <Skeleton className="h-9" />
          <Skeleton className="h-9" />
        </div>
      )}
    </Card>
  )
}
