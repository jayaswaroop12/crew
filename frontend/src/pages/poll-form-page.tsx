import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react'
import { useRef } from 'react'
import { flushSync } from 'react-dom'
import { useFieldArray, useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Choice } from '@/components/choice'
import { FormField } from '@/components/form-field'
import { FormMessage } from '@/components/form-message'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { crewApi, keys, type Poll } from '@/lib/crew-api'
import { showApiError } from '@/lib/form-errors'
import { MAX_OPTIONS, MIN_OPTIONS, pollSchema, toPollFields, toPollInput, type PollFields } from '@/lib/poll-form'
import { useCommunity } from '@/lib/use-community'
import { PollLoader } from '@/pages/poll-loader'

/** Create and edit use the same form. Members are sent back; the backend refuses them too. */
export function PollFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const community = useCommunity()
  if (community.myRole === 'MEMBER') return <Navigate to={`/communities/${community.id}`} replace />
  if (mode === 'create') return <PollForm />
  // The key starts the form again with the saved texts if someone votes while it is open.
  return <PollLoader>{(poll) => <PollForm key={String(poll.voterCount > 0)} poll={poll} />}</PollLoader>
}

function PollForm({ poll }: { poll?: Poll }) {
  const community = useCommunity()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const addButton = useRef<HTMLButtonElement>(null)
  const form = useForm<PollFields>({ resolver: zodResolver(pollSchema(poll)), defaultValues: toPollFields(poll) })
  const options = useFieldArray({ control: form.control, name: 'options' })
  const { errors, isSubmitting } = form.formState
  const heading = poll ? 'Edit poll' : 'Create poll'
  const locked = poll !== undefined && poll.voterCount > 0

  const submit = form.handleSubmit(async (fields) => {
    const input = toPollInput(fields, poll)
    try {
      const saved = poll
        ? await crewApi.updatePoll(community.id, poll.id, input)
        : await crewApi.createPoll(community.id, input)
      queryClient.setQueryData(keys.poll(community.id, saved.id), saved)
      void queryClient.invalidateQueries({ queryKey: keys.community(community.id) })
      void queryClient.invalidateQueries({ queryKey: keys.myPolls })
      toast.success(poll ? 'Changes saved' : 'Poll created')
      void navigate(`/communities/${community.id}/polls/${saved.id}`, { replace: true })
    } catch (error) {
      showApiError(error, form, { deadline: 'date' })
    }
  })

  function removeOption(index: number) {
    flushSync(() => options.remove(index)) // update the page first, so that the add button can take the focus
    addButton.current?.focus()
  }

  return (
    <Card className="mx-auto w-full max-w-xl sm:p-8">
      <title>{`${heading} | Crew`}</title>
      <h1 className="text-title">{heading}</h1>
      <p className="wrap-anywhere text-muted-foreground">{community.name}</p>
      <form noValidate onSubmit={submit} className="mt-6 grid gap-5">
        {errors.root && <FormMessage kind="error">{errors.root.message}</FormMessage>}
        {locked && (
          <p className="rounded-control bg-accent px-4 py-3 text-sm text-accent-foreground">
            People have already voted, so only the deadline can be changed.
          </p>
        )}
        <fieldset disabled={locked} className="grid gap-5">
          <legend className="sr-only">Question and options</legend>
          <FormField
            label="Question"
            autoComplete="off"
            error={errors.question?.message}
            {...form.register('question')}
          />
          <div className="grid gap-3">
            {options.fields.map((field, index) => (
              <div key={field.id} className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <FormField
                    label={`Option ${index + 1}`}
                    autoComplete="off"
                    error={errors.options?.[index]?.label?.message}
                    {...form.register(`options.${index}.label`)}
                  />
                </div>
                {options.fields.length > MIN_OPTIONS && !locked && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove option ${index + 1}`}
                    className="mt-7"
                    onClick={() => removeOption(index)}
                  >
                    <X aria-hidden="true" />
                  </Button>
                )}
              </div>
            ))}
            {errors.options?.message && <FormMessage kind="error">{errors.options.message}</FormMessage>}
            {!locked && (
              <Button
                ref={addButton}
                variant="outline"
                disabled={options.fields.length >= MAX_OPTIONS}
                className="justify-self-start"
                onClick={() => options.append({ label: '' })}
              >
                <Plus aria-hidden="true" />
                {options.fields.length >= MAX_OPTIONS ? `${MAX_OPTIONS} options at most` : 'Add option'}
              </Button>
            )}
          </div>
          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="mb-1.5 text-sm font-medium">How many options can people choose?</legend>
            <Choice type="radio" value="single" label="Only one" {...form.register('choice')} />
            <Choice type="radio" value="multiple" label="One or more" {...form.register('choice')} />
          </fieldset>
          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="mb-1.5 text-sm font-medium">Who can see the votes?</legend>
            <Choice
              type="radio"
              value="named"
              label="Named"
              hint="Everyone sees who voted"
              {...form.register('names')}
            />
            <Choice
              type="radio"
              value="anonymous"
              label="Anonymous"
              hint="Everyone sees only the numbers"
              {...form.register('names')}
            />
          </fieldset>
        </fieldset>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <FormField label="Closing date" type="date" error={errors.date?.message} {...form.register('date')} />
          <FormField label="Closing time" type="time" error={errors.time?.message} {...form.register('time')} />
        </div>
        <div className="mt-2 flex flex-wrap justify-end gap-3">
          <Button asChild variant="outline">
            <Link to={`/communities/${community.id}${poll ? `/polls/${poll.id}` : ''}`}>Cancel</Link>
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : poll ? 'Save changes' : 'Create poll'}
          </Button>
        </div>
      </form>
    </Card>
  )
}
