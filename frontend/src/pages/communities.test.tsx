import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readInviteCode } from '@/lib/invite'
import { backendAs, openApp as open, people, trek } from '@/test/crew-backend'

beforeEach(() => vi.resetModules())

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

  it('can be used with the keyboard, and Escape returns to the button that opened the window', async () => {
    backendAs('OWNER')
    const user = await open('/dashboard')
    const button = await screen.findByRole('button', { name: 'Create community' })
    button.focus()
    await user.keyboard('{Enter}')
    expect((await screen.findByRole('dialog')).contains(document.activeElement)).toBe(true)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(button).toHaveFocus())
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

  it('shows past events, the newest first, with their final answers', async () => {
    const past = (id: number, title: string, eventDate: string) => ({ ...trek, id, title, eventDate })
    backendAs('MEMBER', {
      'GET /api/communities/7/events': () => ({
        body: [
          past(1, 'Old trek', '2020-01-01T03:30:00Z'),
          { ...past(2, 'Museum visit', '2021-05-08T03:30:00Z'), myRsvp: 'NOT_GOING' },
          trek,
        ],
      }),
    })
    const user = await open('/communities/7')
    await user.click(await screen.findByRole('button', { name: 'Past 2' }))
    const card = within(screen.getByRole('region', { name: 'Events' }))
    expect(card.getAllByRole('heading', { level: 3 }).map((title) => title.textContent)).toEqual(['Museum visit', 'Old trek'])
    expect(card.getByText(/8 May, 2021/)).toBeVisible()
    expect(card.getByText('1 going, 0 maybe, 0 can\'t go. You answered "Can\'t go".')).toBeVisible()
    expect(card.getByText(/You did not answer/)).toBeVisible()
    expect(card.queryByRole('button', { name: /^Going/ })).not.toBeInTheDocument()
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
    expect(screen.queryByRole('button', { name: /^Remove|invite link|Delete/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Email' })).not.toBeInTheDocument()
  })
})

describe('Members page extras', () => {
  it('shows emails to an admin', async () => {
    backendAs('ADMIN')
    await open('/communities/7/members')
    expect(await screen.findByText('mina@example.com')).toBeVisible()
  })

  it('replaces the invite link after confirming', async () => {
    const backend = backendAs('ADMIN', {
      'POST /api/communities/7/invite-code': () => ({ body: { inviteCode: 'new456' } }),
    })
    const user = await open('/communities/7/members')
    await user.click(await screen.findByRole('button', { name: 'New invite link' }))
    expect(backend.count('POST /api/communities/7/invite-code')).toBe(0)
    await user.click(await screen.findByRole('button', { name: 'Create new link' }))
    expect(await screen.findByText('New invite link created')).toBeInTheDocument()
  })

  it('lets a member leave, and returns to the dashboard', async () => {
    const backend = backendAs('MEMBER', { 'DELETE /api/communities/7/members/me': () => ({ status: 204 }) })
    const user = await open('/communities/7/members')
    expect(screen.queryByRole('button', { name: 'Delete community' })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Leave community' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Leave community' }))
    expect(await screen.findByRole('heading', { name: /Welcome back/ })).toBeVisible()
    expect(backend.count('DELETE /api/communities/7/members/me')).toBe(1)
  })

  it('lets only the owner delete, and the owner cannot leave', async () => {
    const backend = backendAs('OWNER', { 'DELETE /api/communities/7': () => ({ status: 204 }) })
    const user = await open('/communities/7/members')
    await user.click(await screen.findByRole('button', { name: 'Delete community' }))
    expect(screen.queryByRole('button', { name: 'Leave community' })).not.toBeInTheDocument()
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete community' }))
    expect(await screen.findByRole('heading', { name: /Welcome back/ })).toBeVisible()
    expect(backend.count('DELETE /api/communities/7')).toBe(1)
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
