import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, Ticket } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { z } from 'zod'
import { FormField, TextareaField } from '@/components/form-field'
import { FormMessage } from '@/components/form-message'
import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { crewApi, keys, type Community, type CreateCommunityInput } from '@/lib/crew-api'
import { showApiError } from '@/lib/form-errors'
import { readInviteCode } from '@/lib/invite'

const createSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name can have at most 100 characters'),
  description: z.string().trim().max(1000, 'Description can have at most 1000 characters'),
})

const joinSchema = z.object({
  code: z.string().refine((text) => readInviteCode(text) !== '', 'Enter an invite code or link'),
})

/** The "Create community" and "Join with invite code" buttons with their dialogs. */
export function CommunityActions() {
  const [open, setOpen] = useState<'create' | 'join' | null>(null)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const close = () => setOpen(null)

  function openCommunity(community: Community) {
    void queryClient.invalidateQueries({ queryKey: keys.communities })
    void queryClient.invalidateQueries({ queryKey: keys.myEvents })
    void navigate(`/communities/${community.id}`)
  }

  return (
    <div className="flex flex-wrap gap-3">
      <Button onClick={() => setOpen('create')}>
        <Plus aria-hidden="true" />
        Create community
      </Button>
      <Button variant="outline" onClick={() => setOpen('join')}>
        <Ticket aria-hidden="true" />
        Join with invite code
      </Button>
      <Dialog
        open={open === 'create'}
        onOpenChange={close}
        title="Create community"
        description="You will be the owner. You can invite friends next."
      >
        <CreateForm onDone={openCommunity} />
      </Dialog>
      <Dialog
        open={open === 'join'}
        onOpenChange={close}
        title="Join with invite code"
        description="Paste the code or the whole invite link that a friend sent you."
      >
        <JoinForm onDone={openCommunity} />
      </Dialog>
    </div>
  )
}

function CreateForm({ onDone }: { onDone: (community: Community) => void }) {
  const form = useForm<CreateCommunityInput>({
    resolver: zodResolver(createSchema),
    defaultValues: { name: '', description: '' },
  })
  const { errors, isSubmitting } = form.formState
  const submit = form.handleSubmit(async (input) => {
    try {
      onDone(await crewApi.createCommunity(input))
    } catch (error) {
      showApiError(error, form)
    }
  })
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      {errors.root && <FormMessage kind="error">{errors.root.message}</FormMessage>}
      <FormField label="Name" autoComplete="off" error={errors.name?.message} {...form.register('name')} />
      <TextareaField
        label="Description (optional)"
        error={errors.description?.message}
        {...form.register('description')}
      />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Creating...' : 'Create community'}
      </Button>
    </form>
  )
}

function JoinForm({ onDone }: { onDone: (community: Community) => void }) {
  const form = useForm<{ code: string }>({ resolver: zodResolver(joinSchema), defaultValues: { code: '' } })
  const { errors, isSubmitting } = form.formState
  const submit = form.handleSubmit(async ({ code }) => {
    try {
      onDone(await crewApi.join(readInviteCode(code)))
    } catch (error) {
      showApiError(error, form)
    }
  })
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      {errors.root && <FormMessage kind="error">{errors.root.message}</FormMessage>}
      <FormField
        label="Invite code or link"
        autoComplete="off"
        error={errors.code?.message}
        {...form.register('code')}
      />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Joining...' : 'Join community'}
      </Button>
    </form>
  )
}
