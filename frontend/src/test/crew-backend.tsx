import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Role } from '@/lib/crew-api'
import { asha, fakeBackend } from '@/test/fake-backend'

export const soon = '2099-01-10T03:30:00Z'
export const trek = {
  id: 9,
  title: 'Sunrise trek',
  description: 'Bring water',
  venue: 'Hill',
  eventDate: soon,
  budget: 1500,
  createdBy: 'Olga Owner',
  rsvpCounts: { going: 1, maybe: 0, notGoing: 0 },
  myRsvp: null,
}
export const weekend = {
  id: 5,
  communityId: 7,
  communityName: 'Trekkers',
  question: 'Where to?',
  multipleChoice: false,
  anonymous: false,
  deadline: soon,
  createdBy: 'Olga Owner',
  voterCount: 4,
  options: [
    { id: 51, label: 'Goa', votes: 3, voters: null },
    { id: 52, label: 'Ooty', votes: 1, voters: null },
  ],
  myOptionIds: [] as number[],
}
export const people = [
  { userId: 2, name: 'Olga Owner', email: 'olga@example.com', role: 'OWNER', joinedAt: soon },
  { userId: 3, name: 'Adam Admin', email: 'adam@example.com', role: 'ADMIN', joinedAt: soon },
  { userId: 4, name: 'Mina Member', email: 'mina@example.com', role: 'MEMBER', joinedAt: soon },
]

// Asha (user 1) paid 300 for three people, so Olga and Mina owe 100 each. Olga has already paid 40 back.
export const dinner = {
  id: 6,
  title: 'Dinner',
  amount: 300,
  paidById: 1,
  paidBy: 'Asha Rao',
  expenseDate: '2026-12-20',
  splitType: 'EQUAL',
  shares: [
    { userId: 1, name: 'Asha Rao', amount: 100, percentage: null },
    { userId: 4, name: 'Mina Member', amount: 100, percentage: null },
    { userId: 2, name: 'Olga Owner', amount: 100, percentage: null },
  ],
  createdBy: 'Mina Member',
  createdAt: '2026-12-20T10:00:00Z',
  mayEdit: false,
}
export const balances = {
  people: [
    { userId: 1, name: 'Asha Rao', balance: 160, left: false },
    { userId: 3, name: 'Adam Admin', balance: 0, left: false },
    { userId: 2, name: 'Olga Owner', balance: -60, left: false },
    { userId: 4, name: 'Mina Member', balance: -100, left: true },
  ],
  payments: [
    { fromUserId: 4, from: 'Mina Member', toUserId: 1, to: 'Asha Rao', amount: 100, mayConfirm: true },
    { fromUserId: 2, from: 'Olga Owner', toUserId: 1, to: 'Asha Rao', amount: 60, mayConfirm: true },
  ],
}
export const payback = {
  id: 3,
  fromUserId: 2,
  from: 'Olga Owner',
  toUserId: 1,
  to: 'Asha Rao',
  amount: 40,
  createdAt: '2026-12-21T10:00:00Z',
  mayUndo: true,
}

/** A backend with one community, "Trekkers", in which the logged-in user has the given role. */
export function backendAs(role: Role, extra: Parameters<typeof fakeBackend>[0] = {}) {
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
    'GET /api/communities/7/members': () => ({
      body: role === 'MEMBER' ? people.map((person) => ({ ...person, email: undefined })) : people,
    }),
    'GET /api/communities/7/events/9': () => ({ body: trek }),
    'GET /api/communities/7/events/9/rsvps': () => ({ body: [{ userId: 3, name: 'Adam Admin', status: 'GOING' }] }),
    'GET /api/communities/7/events': () => ({
      body: [{ ...trek, id: 8, title: 'Old trek', eventDate: '2020-01-01T00:00:00Z' }, trek],
    }),
    'GET /api/communities/7/activity': () => ({
      body: { items: [{ id: 1, userName: 'Mina Member', action: 'joined the community', createdAt: soon }] },
    }),
    'GET /api/me/polls': () => ({ body: [weekend, { ...weekend, id: 4, question: 'Last trip?', deadline: '2020-01-01T00:00:00Z' }] }),
    'GET /api/communities/7/polls': () => ({ body: [weekend] }),
    'GET /api/communities/7/polls/5': () => ({ body: weekend }),
    'GET /api/me/balances': () => ({ body: [{ communityId: 7, communityName: 'Trekkers', balance: 160 }] }),
    'GET /api/communities/7/expenses': () => ({ body: [dinner] }),
    'GET /api/communities/7/expenses/6': () => ({ body: dinner }),
    'GET /api/communities/7/balances': () => ({ body: balances }),
    'GET /api/communities/7/settlements': () => ({ body: [payback] }),
    'GET /api/me/notifications': () => ({ body: { items: [], hasMore: false } }),
    'GET /api/me/notifications/unread-count': () => ({ body: { count: 0 } }),
    ...extra,
  })
}

/** Opens the whole app at an address. Call vi.resetModules() before each test, so that no login is left over. */
export async function openApp(path: string) {
  window.history.replaceState(null, '', path)
  const { default: App } = await import('../App')
  render(<App />)
  return userEvent.setup()
}
