import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Lock } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { useAuth } from '@/auth/auth-context'
import { CopyInviteButton } from '@/components/copy-invite-button'
import { ErrorCard, LoadingCards } from '@/components/page-states'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Select } from '@/components/ui/select'
import { Table, TableCell, TableHead } from '@/components/ui/table'
import { crewApi, keys, type Member, type Role } from '@/lib/crew-api'
import { formatDate, roleNames } from '@/lib/format'
import { useCommunity } from '@/lib/use-community'

const roleCards: { role: string; can: string[] }[] = [
  { role: 'Owner', can: ['Do everything an admin can', 'Promote and demote admins', 'Delete the community'] },
  {
    role: 'Admin',
    can: ['Remove members', 'Create, edit and delete events and polls', 'Share and renew the invite link'],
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
          {community.inviteCode && <CopyInviteButton code={community.inviteCode} label="Copy invite link" />}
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
                  <span className="wrap-anywhere">
                    {member.name}
                    {member.userId === user?.id && ' (you)'}
                  </span>
                </span>
              </TableCell>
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
      <Dialog
        open={toRemove !== null}
        onOpenChange={() => setToRemove(null)}
        title={`Remove ${toRemove?.name ?? 'member'}?`}
        description="They lose access at once, and their answers to upcoming events are deleted. They could join again if they still have the invite link."
      >
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="outline" onClick={() => setToRemove(null)}>
            Cancel
          </Button>
          <Button
            className="bg-destructive hover:bg-destructive/90"
            disabled={remove.isPending}
            onClick={() => toRemove && remove.mutate(toRemove)}
          >
            {remove.isPending ? 'Removing...' : 'Remove member'}
          </Button>
        </div>
      </Dialog>
    </>
  )
}
