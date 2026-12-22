import { act, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CrewNotification } from '@/lib/crew-api'
import { pageOf } from '@/lib/notifications'
import { backendAs, openApp as open, soon } from '@/test/crew-backend'

const LIST = 'GET /api/me/notifications'
const COUNT = 'GET /api/me/notifications/unread-count'

const note = (id: number, extra: Partial<CrewNotification> = {}): CrewNotification => ({
  id,
  type: 'EVENT',
  targetId: 9,
  communityId: 7,
  communityName: 'Trekkers',
  message: `Olga Owner did thing ${id}`,
  read: false,
  createdAt: soon,
  ...extra,
})

/** A backend that remembers what was read. */
function backendWith(notes: CrewNotification[]) {
  return backendAs('MEMBER', {
    [LIST]: ({ search }) => {
      const before = Number(search.get('before') ?? Infinity)
      const found = notes.filter((one) => one.id < before && !(search.get('unread') === 'true' && one.read))
      return { body: { items: found.slice(0, 20), hasMore: found.length > 20 } }
    },
    [COUNT]: () => ({ body: { count: notes.filter((one) => !one.read).length } }),
    'PUT /api/me/notifications/2/read': () => {
      notes.forEach((one) => (one.read ||= one.id === 2))
      return { status: 204 }
    },
    'PUT /api/me/notifications/read-all': () => {
      notes.forEach((one) => (one.read = true))
      return { status: 204 }
    },
  })
}

beforeEach(() => vi.resetModules())
afterEach(() => vi.useRealTimers())

describe('Bell', () => {
  it('shows the unread count and asks again every 30 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let count = 3
    backendAs('MEMBER', { [COUNT]: () => ({ body: { count } }) })
    await open('/events')
    expect(await screen.findByRole('link', { name: 'Notifications, 3 unread' })).toHaveTextContent('3')
    count = 12
    await act(() => vi.advanceTimersByTimeAsync(30_000))
    expect(await screen.findByRole('link', { name: 'Notifications, 12 unread' })).toHaveTextContent('9+')
  })

  it('is a plain link when there is nothing new or the count fails', async () => {
    backendAs('MEMBER', { [COUNT]: () => ({ status: 500, body: {} }) })
    await open('/events')
    expect(await screen.findByRole('link', { name: 'Notifications' })).toHaveTextContent('')
  })
})

describe('Notifications page', () => {
  it('opens the right page and marks the notification as read', async () => {
    const backend = backendWith([note(2), note(1, { read: true })])
    const user = await open('/notifications')
    const unread = await screen.findByRole('link', { name: /did thing 2/ })
    expect(within(unread).getByText('New')).toBeVisible()
    expect(within(screen.getByRole('link', { name: /did thing 1/ })).queryByText('New')).not.toBeInTheDocument()

    await user.click(unread)
    expect(await screen.findByRole('heading', { name: 'Sunrise trek' })).toBeVisible()
    expect(backend.count('PUT /api/me/notifications/2/read')).toBe(1)
    expect(await screen.findByRole('link', { name: 'Notifications' })).toBeVisible() // the count is gone
  })

  it('filters the unread ones and marks all as read', async () => {
    backendWith([note(2), note(1, { read: true })])
    const user = await open('/notifications')
    await user.click(await screen.findByRole('button', { name: 'Unread 1' }))
    await waitFor(() => expect(screen.queryByText(/did thing 1/)).not.toBeInTheDocument())
    expect(await screen.findByText(/did thing 2/)).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Mark all as read' }))
    expect(await screen.findByText('Nothing new')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeDisabled()
    expect(screen.getByRole('main')).toHaveFocus()
  })

  it('shows 20 at first and more on request', async () => {
    backendWith(Array.from({ length: 25 }, (_, index) => note(25 - index)))
    const user = await open('/notifications')
    await screen.findByText(/did thing 25/)
    expect(screen.getAllByRole('link', { name: /did thing/ })).toHaveLength(20)
    await user.click(screen.getByRole('button', { name: 'Show more' }))
    await waitFor(() => expect(screen.getAllByRole('link', { name: /did thing/ })).toHaveLength(25))
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
  })

  it('has an empty and an error state', async () => {
    let broken = true
    backendAs('MEMBER', {
      [LIST]: () =>
        broken ? { status: 403, body: { message: 'Not today' } } : { body: { items: [], hasMore: false } },
    })
    const user = await open('/notifications')
    expect(await screen.findByText('Not today')).toBeVisible()
    broken = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('No notifications yet')).toBeVisible()
  })

  it.each([
    [{ type: 'EVENT' }, '/communities/7/events/9'],
    [{ type: 'EVENT', targetId: null }, '/communities/7'],
    [{ type: 'POLL' }, '/communities/7/polls/9'],
    [{ type: 'EXPENSE' }, '/communities/7/expenses/9'],
    [{ type: 'PAYMENT', targetId: null }, '/communities/7/expenses'],
    [{ type: 'ROLE', targetId: null }, '/communities/7/members'],
    [{ type: 'REMOVED', targetId: null }, '/dashboard'],
  ] as [Partial<CrewNotification>, string][])('%o leads to %s', (extra, page) => {
    expect(pageOf(note(1, extra))).toBe(page)
  })
})
