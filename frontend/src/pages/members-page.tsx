import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Lock, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useAuth } from '@/auth/auth-context'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { CopyInviteButton } from '@/components/copy-invite-button'
import { ErrorCard, LoadingCards } from '@/components/page-states'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Select } from '@/components/ui/select'
import { Table, TableCell, TableHead } from '@/components/ui/table'
import { crewApi, keys, type Community, type Member, type Role } from '@/lib/crew-api'
import { formatDate, roleNames } from '@/lib/format'
import { useCommunity } from '@/lib/use-community'

const roleCards: { role: string; can: string[] }[] = [
  { role: 'Owner', can: ['Do everything an admin can', 'Promote and demote admins', 'Delete the community'] },
  {
    role: 'Admin',
    can: ['Remove members', 'Create, edit and delete events and polls', 'Edit and delete any expense', 'Share and renew the invite link'],
  },
  { role: 'Member', can: ['See members and events', 'RSVP, vote and add expenses', 'Leave the community'] },
]

export function MembersPage() {
  const community = useCommunity()
  const members = useQuery({ queryKey: keys.members(community.id), queryFn: () => crewApi.members(community.id) })
  return (
    <div className="grid gap-6">
      <title>{`Members of ${community.name} | Crew`}</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-title">Members and roles</h1>
          <p className="wrap-anywhere text-muted-foreground">{community.name}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {community.inviteCode && (
            <>
              <CopyInviteButton code={community.inviteCode} label="Copy invite link" />
              <NewInviteLinkButton />
            </>
          )}
          <Button asChild variant="outline">
            <Link to={`/communities/${community.id}`}>Back to community</Link>
          </Button>
        </div>
      </div>
      {members.data ? (
        <MembersTable members={members.data} />
      ) : members.error ? (
        <ErrorCard message={members.error.message} onRetry={() => void members.refetch()} />
      ) : (
        <LoadingCards />
      )}
      <div className="grid gap-4 md:grid-cols-3">
        {roleCards.map(({ role, can }) => (
          <Card key={role}>
            <h2 className="text-section">{role}</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {can.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      <LeaveOrDelete />
    </div>
  )
}

function NewInviteLinkButton() {
  const { id } = useCommunity()
  const queryClient = useQueryClient()
  const [asking, setAsking] = useState(false)
  const renew = useMutation({
    mutationFn: () => crewApi.newInviteCode(id),
    onSuccess: ({ inviteCode }) => {
      setAsking(false)
      toast.success('New invite link created')
      queryClient.setQueryData<Community>(keys.community(id), (old) => old && { ...old, inviteCode })
      void queryClient.invalidateQueries({ queryKey: keys.activity(id) })
    },
    onError: (error) => toast.error(error.message),
  })
  return (
    <>
      <Button variant="outline" onClick={() => setAsking(true)}>
        <RefreshCw aria-hidden="true" />
        New invite link
      </Button>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title="Create a new invite link?"
        description="The old link stops working at once. People who are already members stay."
        confirmLabel="Create new link"
        onConfirm={() => renew.mutate()}
        pending={renew.isPending}
      />
    </>
  )
}

/** The owner can only delete the community; everyone else can only leave it. */
function LeaveOrDelete() {
  const { id, name, myRole } = useCommunity()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [asking, setAsking] = useState(false)
  const isOwner = myRole === 'OWNER'
  const action = isOwner ? 'Delete community' : 'Leave community'
  const goAway = useMutation({
    mutationFn: () => (isOwner ? crewApi.deleteCommunity(id) : crewApi.leave(id)),
    onSuccess: () => {
      toast.success(isOwner ? `${name} was deleted` : `You left ${name}`)
      void navigate('/dashboard', { replace: true })
      for (const queryKey of [keys.community(id), keys.communities, keys.mine]) {
        queryClient.removeQueries({ queryKey })
      }
    },
    onError: (error) => toast.error(error.message),
  })
  return (
    <div className="flex justify-end">
      <Button variant="outline" className="text-destructive" onClick={() => setAsking(true)}>
        {action}
      </Button>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title={isOwner ? `Delete ${name}?` : `Leave ${name}?`}
        description={
          isOwner
            ? 'All its members, events, polls, expenses and activity are deleted for good. This cannot be undone.'
            : 'Your balance must be zero. You lose access at once. Your answers to upcoming events and your votes in open polls are deleted. You need an invite link to come back.'
        }
        confirmLabel={action}
        onConfirm={() => goAway.mutate()}
        pending={goAway.isPending}
        danger
      />
    </div>
  )
}

function MembersTable({ members }: { members: Member[] }) {
  const { id, myRole } = useCommunity()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [toRemove, setToRemove] = useState<Member | null>(null)

  // Refreshes the community, its members and its activity, whether the change worked or not.
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: keys.communities })
    return queryClient.invalidateQueries({ queryKey: keys.community(id) })
  }
  const changeRole = useMutation({
    mutationFn: ({ member, role }: { member: Member; role: Role }) => crewApi.changeRole(id, member.userId, role),
    onSuccess: (updated) => toast.success(`${updated.name} is now ${updated.role === 'ADMIN' ? 'an admin' : 'a member'}`),
    onError: (error) => toast.error(error.message),
    onSettled: refresh,
  })
  const remove = useMutation({
    mutationFn: (member: Member) => crewApi.removeMember(id, member.userId),
    onSuccess: (_, member) => toast.success(`${member.name} was removed`),
    onError: (error) => toast.error(error.message),
    onSettled: () => {
      setToRemove(null)
      return refresh()
    },
  })

  // The same rules as the backend, which checks them again: an admin can remove only normal members.
  const mayRemove = (member: Member) =>
    member.role !== 'OWNER' && (myRole === 'OWNER' || (myRole === 'ADMIN' && member.role === 'MEMBER'))

  return (
    <>
      <Table label="Members and roles">
        <thead>
          <tr>
            <TableHead>Member</TableHead>
            {myRole !== 'MEMBER' && <TableHead>Email</TableHead>}
            <TableHead>Role</TableHead>
            <TableHead>Joined</TableHead>
            {myRole !== 'MEMBER' && <TableHead>Actions</TableHead>}
          </tr>
        </thead>
        <tbody>
          {members.map((member) => (
            <tr key={member.userId}>
              <TableCell>
                <span className="flex items-center gap-3 font-medium">
                  <Avatar name={member.name} />
                  <span className="min-w-20 wrap-anywhere">
                    {member.name}
                    {member.userId === user?.id && ' (you)'}
                  </span>
                </span>
              </TableCell>
              {myRole !== 'MEMBER' && (
                <TableCell className="text-muted-foreground">
                  <Email address={member.email ?? ''} />
                </TableCell>
              )}
              <TableCell>
                {myRole === 'OWNER' && member.role !== 'OWNER' ? (
                  <Select<Role>
                    label={`Role of ${member.name}`}
                    value={member.role}
                    disabled={changeRole.isPending}
                    onChange={(role) => changeRole.mutate({ member, role })}
                    options={[
                      { value: 'ADMIN', label: 'Admin' },
                      { value: 'MEMBER', label: 'Member' },
                    ]}
                  />
                ) : (
                  <Badge>
                    {member.role === 'OWNER' && <Lock aria-hidden="true" />}
                    {roleNames[member.role]}
                  </Badge>
                )}
              </TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(member.joinedAt)}</TableCell>
              {myRole !== 'MEMBER' && (
                <TableCell>
                  {mayRemove(member) && (
                    <Button
                      variant="outline"
                      className="text-destructive"
                      aria-label={`Remove ${member.name}`}
                      onClick={() => setToRemove(member)}
                    >
                      Remove
                    </Button>
                  )}
                </TableCell>
              )}
            </tr>
          ))}
        </tbody>
      </Table>
      <ConfirmDialog
        open={toRemove !== null}
        onClose={() => setToRemove(null)}
        title={`Remove ${toRemove?.name ?? 'member'}?`}
        description="They lose access at once, and their answers to upcoming events are deleted. Money they owe or get back stays visible until it is settled. Then create a new invite link, or they could join again with the old one."
        confirmLabel="Remove member"
        onConfirm={() => toRemove && remove.mutate(toRemove)}
        pending={remove.isPending}
        danger
      />
    </>
  )
}

/** On a narrow screen the address breaks before the "@" and not in the middle of a word. */
function Email({ address }: { address: string }) {
  const at = address.lastIndexOf('@')
  return (
    <span className="block min-w-28 wrap-anywhere">
      {address.slice(0, at)}
      <wbr />
      {address.slice(at)}
    </span>
  )
}
