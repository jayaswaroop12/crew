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
export type Activity = { id: number; userName: string; action: string; createdAt: string }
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

  activity: (id: number) => request<{ items: Activity[] }>(`/api/communities/${id}/activity`),
}

// TanStack Query stores each answer under a key. Everything about one community starts with
// ['community', id], and everything from all my communities with ['mine'], so one call can refresh all of it.
export const keys = {
  communities: ['communities'],
  mine: ['mine'],
  myEvents: ['mine', 'events'],
  myPolls: ['mine', 'polls'],
  community: (id: number | string) => ['community', String(id)],
  members: (id: number) => ['community', String(id), 'members'],
  events: (id: number) => ['community', String(id), 'events'],
  event: (id: number, eventId: number | string) => ['community', String(id), 'event', String(eventId)],
  attendees: (id: number, eventId: number) => ['community', String(id), 'event', String(eventId), 'attendees'],
  polls: (id: number) => ['community', String(id), 'polls'],
  poll: (id: number, pollId: number | string) => ['community', String(id), 'poll', String(pollId)],
  activity: (id: number) => ['community', String(id), 'activity'],
}
