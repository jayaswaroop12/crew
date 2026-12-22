import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { FormField, TextareaField } from '@/components/form-field'
import { FormMessage } from '@/components/form-message'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { crewApi, keys, type CrewEvent } from '@/lib/crew-api'
import { eventSchema, toEventInput, toFields, type EventFields } from '@/lib/event-form'
import { showApiError } from '@/lib/form-errors'
import { useCommunity } from '@/lib/use-community'
import { EventLoader } from '@/pages/event-loader'

/** Create and edit use the same form. Members are sent back; the backend refuses them too. */
export function EventFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const community = useCommunity()
  if (community.myRole === 'MEMBER') return <Navigate to={`/communities/${community.id}`} replace />
  return mode === 'create' ? <EventForm /> : <EventLoader>{(event) => <EventForm event={event} />}</EventLoader>
}

function EventForm({ event }: { event?: CrewEvent }) {
  const community = useCommunity()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const form = useForm<EventFields>({ resolver: zodResolver(eventSchema(event)), defaultValues: toFields(event) })
  const { errors, isSubmitting } = form.formState
  const heading = event ? 'Edit event' : 'Create event'

  const submit = form.handleSubmit(async (fields) => {
    const input = toEventInput(fields, event)
    try {
      const saved = event
        ? await crewApi.updateEvent(community.id, event.id, input)
        : await crewApi.createEvent(community.id, input)
      queryClient.setQueryData(keys.event(community.id, saved.id), saved)
      void queryClient.invalidateQueries({ queryKey: keys.community(community.id) })
      void queryClient.invalidateQueries({ queryKey: keys.myEvents })
      toast.success(event ? 'Changes saved' : 'Event created')
      void navigate(`/communities/${community.id}/events/${saved.id}`, { replace: true })
    } catch (error) {
      showApiError(error, form, { eventDate: 'date' })
    }
  })

  return (
    <Card className="mx-auto max-w-xl sm:p-8">
      <title>{`${heading} | Crew`}</title>
      <h1 className="text-title">{heading}</h1>
      <p className="wrap-anywhere text-muted-foreground">{community.name}</p>
      <form noValidate onSubmit={submit} className="mt-6 grid gap-4">
        {errors.root && <FormMessage kind="error">{errors.root.message}</FormMessage>}
        <FormField label="Title" autoComplete="off" error={errors.title?.message} {...form.register('title')} />
        <TextareaField
          label="Description (optional)"
          error={errors.description?.message}
          {...form.register('description')}
        />
        <FormField label="Venue" autoComplete="off" error={errors.venue?.message} {...form.register('venue')} />
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <FormField label="Date" type="date" error={errors.date?.message} {...form.register('date')} />
          <FormField label="Time" type="time" error={errors.time?.message} {...form.register('time')} />
        </div>
        <FormField
          label="Budget in ₹ (optional)"
          inputMode="decimal"
          autoComplete="off"
          error={errors.budget?.message}
          {...form.register('budget')}
        />
        <div className="mt-2 flex flex-wrap justify-end gap-3">
          <Button asChild variant="outline">
            <Link to={`/communities/${community.id}${event ? `/events/${event.id}` : ''}`}>Cancel</Link>
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : event ? 'Save changes' : 'Create event'}
          </Button>
        </div>
      </form>
    </Card>
  )
}
