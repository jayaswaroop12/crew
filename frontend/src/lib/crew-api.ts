import { request } from '@/lib/api'

// The shapes of the backend's answers for communities, members and events.
export type Role = 'OWNER' | 'ADMIN' | 'MEMBER'
export type RsvpStatus = 'GOING' | 'MAYBE' | 'NOT_GOING'

export type Community = {
  id: number
  name: string
  description?: string
  myRole: Role
  memberCount: number
  inviteCode?: string // only the owner and admins receive it
}
// Only the owner and admins receive the emails.
export type Member = { userId: number; name: string; email?: string; role: Role; joinedAt: string }
export type CrewEvent = {
  id: number
  title: string
  description: string | null
  venue: string
  eventDate: string
  budget: number | null
  createdBy: string
  rsvpCounts: { going: number; maybe: number; notGoing: number }
  myRsvp: RsvpStatus | null
}
export type UpcomingEvent = {
  id: number
  communityId: number
  communityName: string
  title: string
  venue: string
  eventDate: string
  myRsvp: RsvpStatus | null
}
export type Attendee = { userId: number; name: string; status: RsvpStatus }
export type EventInput = {
  title: string
  description: string
  venue: string
  eventDate: string
  budget: number | null
}
export type Voter = { userId: number; name: string }
export type Poll = {
  id: number
  communityId: number
  communityName: string
  question: string
  multipleChoice: boolean
  anonymous: boolean
  deadline: string
  createdBy: string
  voterCount: number // people, not ticks
  options: { id: number; label: string; votes: number; voters: Voter[] | null }[] // no voters in lists and anonymous polls
  myOptionIds: number[]
}
export type PollInput = {
  question: string
  options: string[]
  multipleChoice: boolean
  anonymous: boolean
  deadline: string
}
export type SplitType = 'EQUAL' | 'EXACT' | 'PERCENT'
export type Expense = {
  id: number
  title: string
  amount: number
  paidById: number
  paidBy: string
  expenseDate: string // a day without a time, for example 2027-01-10
  splitType: SplitType
  shares: { userId: number; name: string; amount: number; percentage: number | null }[]
  createdBy: string
  createdAt: string
  mayEdit: boolean
}
export type ExpenseInput = {
  title: string
  amount: number
  paidById: number
  expenseDate: string
  splitType: SplitType
  shares: { userId: number; value?: number }[] // rupees or a percentage; none for EQUAL
}
// A balance above zero means "gets money back", below zero means "owes money".
export type PersonBalance = { userId: number; name: string; balance: number; left: boolean }
export type SuggestedPayment = {
  fromUserId: number
  from: string
  toUserId: number
  to: string
  amount: number
  mayConfirm: boolean
}
export type Balances = { people: PersonBalance[]; payments: SuggestedPayment[] }
export type Settlement = Omit<SuggestedPayment, 'mayConfirm'> & { id: number; createdAt: string; mayUndo: boolean }
export type MyBalance = { communityId: number; communityName: string; balance: number }
export type Activity = { id: number; userName: string; action: string; createdAt: string }
// targetId is the event, poll or expense to open, if there is one.
export type CrewNotification = {
  id: number
  type: 'EVENT' | 'POLL' | 'EXPENSE' | 'PAYMENT' | 'ROLE' | 'REMOVED'
  targetId: number | null
  communityId: number
  communityName: string
  message: string
  read: boolean
  createdAt: string
}
export type CreateCommunityInput = { name: string; description: string }

export const crewApi = {
  communities: () => request<Community[]>('/api/communities'),
  community: (id: string) => request<Community>(`/api/communities/${encodeURIComponent(id)}`),
  createCommunity: (body: CreateCommunityInput) => request<Community>('/api/communities', { method: 'POST', body }),

  deleteCommunity: (id: number) => request<void>(`/api/communities/${id}`, { method: 'DELETE' }),

  newInviteCode: (id: number) =>
    request<{ inviteCode: string }>(`/api/communities/${id}/invite-code`, { method: 'POST' }),
  invitePreview: (code: string) => request<{ communityName: string }>(`/api/invites/${encodeURIComponent(code)}`),
  join: (code: string) => request<Community>(`/api/invites/${encodeURIComponent(code)}/join`, { method: 'POST' }),

  members: (id: number) => request<Member[]>(`/api/communities/${id}/members`),
  changeRole: (id: number, userId: number, role: Role) =>
    request<Member>(`/api/communities/${id}/members/${userId}`, { method: 'PATCH', body: { role } }),
  removeMember: (id: number, userId: number) =>
    request<void>(`/api/communities/${id}/members/${userId}`, { method: 'DELETE' }),

  leave: (id: number) => request<void>(`/api/communities/${id}/members/me`, { method: 'DELETE' }),

  events: (id: number) => request<CrewEvent[]>(`/api/communities/${id}/events`),
  event: (id: number, eventId: string) =>
    request<CrewEvent>(`/api/communities/${id}/events/${encodeURIComponent(eventId)}`),
  createEvent: (id: number, body: EventInput) =>
    request<CrewEvent>(`/api/communities/${id}/events`, { method: 'POST', body }),
  updateEvent: (id: number, eventId: number, body: EventInput) =>
    request<CrewEvent>(`/api/communities/${id}/events/${eventId}`, { method: 'PUT', body }),
  deleteEvent: (id: number, eventId: number) =>
    request<void>(`/api/communities/${id}/events/${eventId}`, { method: 'DELETE' }),
  attendees: (id: number, eventId: number) =>
    request<Attendee[]>(`/api/communities/${id}/events/${eventId}/rsvps`),
  answer: (id: number, eventId: number, status: RsvpStatus) =>
    request<CrewEvent>(`/api/communities/${id}/events/${eventId}/rsvp`, { method: 'PUT', body: { status } }),
  myUpcomingEvents: () => request<UpcomingEvent[]>('/api/me/events'),

  polls: (id: number) => request<Poll[]>(`/api/communities/${id}/polls`),
  poll: (id: number, pollId: string) =>
    request<Poll>(`/api/communities/${id}/polls/${encodeURIComponent(pollId)}`),
  createPoll: (id: number, body: PollInput) =>
    request<Poll>(`/api/communities/${id}/polls`, { method: 'POST', body }),
  updatePoll: (id: number, pollId: number, body: PollInput) =>
    request<Poll>(`/api/communities/${id}/polls/${pollId}`, { method: 'PUT', body }),
  deletePoll: (id: number, pollId: number) =>
    request<void>(`/api/communities/${id}/polls/${pollId}`, { method: 'DELETE' }),
  vote: (id: number, pollId: number, optionIds: number[]) =>
    request<Poll>(`/api/communities/${id}/polls/${pollId}/vote`, { method: 'PUT', body: { optionIds } }),
  myPolls: () => request<Poll[]>('/api/me/polls'),

  expenses: (id: number) => request<Expense[]>(`/api/communities/${id}/expenses`),
  expense: (id: number, expenseId: string) =>
    request<Expense>(`/api/communities/${id}/expenses/${encodeURIComponent(expenseId)}`),
  createExpense: (id: number, body: ExpenseInput) =>
    request<Expense>(`/api/communities/${id}/expenses`, { method: 'POST', body }),
  updateExpense: (id: number, expenseId: number, body: ExpenseInput) =>
    request<Expense>(`/api/communities/${id}/expenses/${expenseId}`, { method: 'PUT', body }),
  deleteExpense: (id: number, expenseId: number) =>
    request<void>(`/api/communities/${id}/expenses/${expenseId}`, { method: 'DELETE' }),
  balances: (id: number) => request<Balances>(`/api/communities/${id}/balances`),
  settlements: (id: number) => request<Settlement[]>(`/api/communities/${id}/settlements`),
  settle: (id: number, body: { fromUserId: number; toUserId: number; amount: number }) =>
    request<Settlement>(`/api/communities/${id}/settlements`, { method: 'POST', body }),
  undoSettlement: (id: number, settlementId: number) =>
    request<void>(`/api/communities/${id}/settlements/${settlementId}`, { method: 'DELETE' }),
  myBalances: () => request<MyBalance[]>('/api/me/balances'),

  activity: (id: number) => request<{ items: Activity[] }>(`/api/communities/${id}/activity`),

  /** 20 at a time, newest first. "before" is the last id of the previous page. */
  notifications: (unreadOnly: boolean, before?: number) =>
    request<{ items: CrewNotification[]; hasMore: boolean }>(
      `/api/me/notifications?unread=${unreadOnly}${before ? `&before=${before}` : ''}`,
    ),
  unreadCount: () => request<{ count: number }>('/api/me/notifications/unread-count'),
  markRead: (notificationId: number) =>
    request<void>(`/api/me/notifications/${notificationId}/read`, { method: 'PUT' }),
  markAllRead: () => request<void>('/api/me/notifications/read-all', { method: 'PUT' }),
}

// TanStack Query stores each answer under a key. Everything about one community starts with
// ['community', id], and everything from all my communities with ['mine'], so one call can refresh all of it.
export const keys = {
  communities: ['communities'],
  mine: ['mine'],
  myEvents: ['mine', 'events'],
  myPolls: ['mine', 'polls'],
  myBalances: ['mine', 'balances'],
  notifications: ['notifications'],
  notificationList: (filter: string) => ['notifications', 'list', filter],
  unreadCount: ['notifications', 'count'],
  community: (id: number | string) => ['community', String(id)],
  members: (id: number) => ['community', String(id), 'members'],
  events: (id: number) => ['community', String(id), 'events'],
  event: (id: number, eventId: number | string) => ['community', String(id), 'event', String(eventId)],
  attendees: (id: number, eventId: number) => ['community', String(id), 'event', String(eventId), 'attendees'],
  polls: (id: number) => ['community', String(id), 'polls'],
  poll: (id: number, pollId: number | string) => ['community', String(id), 'poll', String(pollId)],
  expenses: (id: number) => ['community', String(id), 'expenses'],
  expense: (id: number, expenseId: number | string) => ['community', String(id), 'expense', String(expenseId)],
  balances: (id: number) => ['community', String(id), 'balances'],
  settlements: (id: number) => ['community', String(id), 'settlements'],
  activity: (id: number) => ['community', String(id), 'activity'],
}
