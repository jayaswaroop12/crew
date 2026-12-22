import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Role } from '@/lib/crew-api'
import { readInviteCode } from '@/lib/invite'
import { asha, fakeBackend } from '@/test/fake-backend'

const soon = '2099-01-10T03:30:00Z'
const trek = {
  id: 9,
  title: 'Sunrise trek',
  venue: 'Hill',
  eventDate: soon,
  budget: 1500,
  rsvpCounts: { going: 1, maybe: 0, notGoing: 0 },
  myRsvp: null,
}
const people = [
  { userId: 2, name: 'Olga Owner', role: 'OWNER', joinedAt: soon },
  { userId: 3, name: 'Adam Admin', role: 'ADMIN', joinedAt: soon },
  { userId: 4, name: 'Mina Member', role: 'MEMBER', joinedAt: soon },
]

/** A backend with one community, "Trekkers", in which the logged-in user has the given role. */
function backendAs(role: Role, extra: Parameters<typeof fakeBackend>[0] = {}) {
  const community = {
    id: 7,
    name: 'Trekkers',
    myRole: role,
    memberCount: 3,
    ...(role !== 'MEMBER' && { inviteCode: 'abc123' }), // the real backend also hides it from members
  }
  return fakeBackend({
    'POST /api/auth/refresh': () => ({ body: { accessToken: 't' } }),
    'GET /api/me': () => ({ body: asha }),
    'GET /api/me/events': () => ({
      body: [{ ...trek, communityId: 7, communityName: 'Trekkers', myRsvp: 'MAYBE' }],
    }),
    'GET /api/communities': () => ({ body: [community] }),
    'GET /api/communities/7': () => ({ body: community }),
    'GET /api/communities/7/members': () => ({ body: people }),
    'GET /api/communities/7/events': () => ({
      body: [{ ...trek, id: 8, title: 'Old trek', eventDate: '2020-01-01T00:00:00Z' }, trek],
    }),
    'GET /api/communities/7/activity': () => ({
      body: { items: [{ id: 1, userName: 'Mina Member', action: 'joined the community', createdAt: soon }] },
    }),
    ...extra,
  })
}

beforeEach(() => vi.resetModules())

async function open(path: string) {
  window.history.replaceState(null, '', path)
  const { default: App } = await import('../App')
  render(<App />)
  return userEvent.setup()
}

describe('Dashboard', () => {
  it('shows my communities and upcoming events', async () => {
    backendAs('ADMIN')
    await open('/dashboard')
    expect(await screen.findByRole('link', { name: 'Open community Trekkers' })).toHaveAttribute(
      'href',
      '/communities/7',
    )
    expect(screen.getByText('3 members')).toBeVisible()
    expect(within(screen.getByRole('region', { name: 'Next up' })).getByText('Maybe')).toBeVisible()
  })

  it('invites a new user to create or join', async () => {
    backendAs('OWNER', { 'GET /api/communities': () => ({ body: [] }), 'GET /api/me/events': () => ({ body: [] }) })
    await open('/dashboard')
    expect(await screen.findByText('No communities yet')).toBeVisible()
    expect(screen.getByText('No upcoming events yet.')).toBeVisible()
  })

  it('creates a community and opens it', async () => {
    const backend = backendAs('OWNER', {
      'POST /api/communities': () => ({ status: 201, body: { id: 7, name: 'Trekkers', myRole: 'OWNER', memberCount: 1 } }),
    })
    const user = await open('/dashboard')
    await user.click(await screen.findByRole('button', { name: 'Create community' }))
    const dialog = within(await screen.findByRole('dialog'))
    await user.click(dialog.getByRole('button', { name: 'Create community' }))
    expect(await dialog.findByText('Name is required')).toBeVisible()
    await user.type(dialog.getByLabelText('Name'), 'Trekkers')
    await user.click(dialog.getByRole('button', { name: 'Create community' }))
    expect(await screen.findByText('You are the owner')).toBeVisible()
    expect(backend.count('POST /api/communities')).toBe(1)
  })

  it('joins with a whole invite link and shows a clear error', async () => {
    backendAs('MEMBER', {
      'POST /api/invites/xyz/join': () => ({ status: 409, body: { message: 'You are already a member of this community' } }),
    })
    const user = await open('/dashboard')
    await user.click(await screen.findByRole('button', { name: 'Join with invite code' }))
    await user.type(await screen.findByLabelText('Invite code or link'), 'http://localhost:5173/join/xyz{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('You are already a member of this community')
  })
})

describe('Community page', () => {
  it('gives the owner "New event" and the invite link', async () => {
    backendAs('OWNER')
    await open('/communities/7')
    expect(await screen.findByRole('link', { name: 'New event' })).toBeVisible()
    expect(screen.getByText(/\/join\/abc123$/)).toBeVisible()
    expect(await screen.findByText('Sunrise trek')).toBeVisible()
    expect(screen.queryByText('Old trek')).not.toBeInTheDocument()
  })

  it('hides both from a member', async () => {
    backendAs('MEMBER')
    await open('/communities/7')
    expect(await screen.findByText('You are the member')).toBeVisible()
    expect(screen.queryByRole('link', { name: 'New event' })).not.toBeInTheDocument()
    expect(screen.queryByText('Invite link')).not.toBeInTheDocument()
  })

  it('saves an RSVP and shows the new count', async () => {
    const backend = backendAs('MEMBER', {
      'PUT /api/communities/7/events/9/rsvp': () => ({
        body: { ...trek, rsvpCounts: { going: 2, maybe: 0, notGoing: 0 }, myRsvp: 'GOING' },
      }),
    })
    const user = await open('/communities/7')
    await user.click(await screen.findByRole('button', { name: 'Going 1' }))
    expect(await screen.findByRole('button', { name: 'Going 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(backend.calls.find((call) => call.key.startsWith('PUT'))?.body).toEqual({ status: 'GOING' })
  })

  it('shows nothing about the community to an outsider', async () => {
    backendAs('MEMBER', { 'GET /api/communities/7': () => ({ status: 403, body: { message: 'Not allowed' } }) })
    await open('/communities/7')
    expect(await screen.findByText('This community is not available')).toBeVisible()
    expect(screen.queryByText('Trekkers')).not.toBeInTheDocument()
  })
})

describe('Members page', () => {
  it('lets the owner change roles, but not their own', async () => {
    const backend = backendAs('OWNER', {
      'PATCH /api/communities/7/members/4': () => ({ body: { ...people[2], role: 'ADMIN' } }),
    })
    const user = await open('/communities/7/members')
    expect(await screen.findAllByRole('combobox')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Remove Olga Owner' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('combobox', { name: 'Role of Mina Member' }))
    await user.click(await screen.findByRole('option', { name: 'Admin' }))
    expect(await screen.findByText('Mina Member is now an admin')).toBeInTheDocument()
    expect(backend.calls.find((call) => call.key.startsWith('PATCH'))?.body).toEqual({ role: 'ADMIN' })
  })

  it('lets an admin remove only normal members, after confirming', async () => {
    const backend = backendAs('ADMIN', { 'DELETE /api/communities/7/members/4': () => ({ status: 204 }) })
    const user = await open('/communities/7/members')
    const removeButtons = await screen.findAllByRole('button', { name: /^Remove/ })
    expect(removeButtons.map((button) => button.getAttribute('aria-label'))).toEqual(['Remove Mina Member'])
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()

    await user.click(removeButtons[0])
    expect(backend.count('DELETE /api/communities/7/members/4')).toBe(0)
    await user.click(await screen.findByRole('button', { name: 'Remove member' }))
    await waitFor(() => expect(backend.count('DELETE /api/communities/7/members/4')).toBe(1))
  })

  it('gives a member a list without any controls', async () => {
    backendAs('MEMBER')
    await open('/communities/7/members')
    expect(await screen.findByText('Adam Admin')).toBeVisible()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Remove|Copy invite/ })).not.toBeInTheDocument()
  })
})

describe('Invite link', () => {
  it('joins after showing the name of the community', async () => {
    backendAs('MEMBER', {
      'GET /api/invites/abc123': () => ({ body: { communityName: 'Trekkers' } }),
      'POST /api/invites/abc123/join': () => ({ status: 201, body: { id: 7 } }),
    })
    const user = await open('/join/abc123')
    expect(await screen.findByRole('heading', { name: 'Trekkers' })).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Join community' }))
    expect(await screen.findByText('You are the member')).toBeVisible()
  })

  it('explains an old link', async () => {
    backendAs('MEMBER', { 'GET /api/invites/old': () => ({ status: 404, body: { message: 'Not valid' } }) })
    await open('/join/old')
    expect(await screen.findByText('This invite link does not work')).toBeVisible()
  })

  it('reads the code from what people paste', () => {
    expect(readInviteCode(' abc123 ')).toBe('abc123')
    expect(readInviteCode('http://localhost:5173/join/abc123/?x=1')).toBe('abc123')
    expect(readInviteCode('  ')).toBe('')
  })
})
