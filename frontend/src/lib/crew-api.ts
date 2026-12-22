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
export type Member = { userId: number; name: string; role: Role; joinedAt: string }
export type CrewEvent = {
  id: number
  title: string
  venue: string
  eventDate: string
  budget: number | null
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
export type Activity = { id: number; userName: string; action: string; createdAt: string }
export type CreateCommunityInput = { name: string; description: string }

export const crewApi = {
  communities: () => request<Community[]>('/api/communities'),
  community: (id: string) => request<Community>(`/api/communities/${encodeURIComponent(id)}`),
  createCommunity: (body: CreateCommunityInput) => request<Community>('/api/communities', { method: 'POST', body }),

  invitePreview: (code: string) => request<{ communityName: string }>(`/api/invites/${encodeURIComponent(code)}`),
  join: (code: string) => request<Community>(`/api/invites/${encodeURIComponent(code)}/join`, { method: 'POST' }),

  members: (id: number) => request<Member[]>(`/api/communities/${id}/members`),
  changeRole: (id: number, userId: number, role: Role) =>
    request<Member>(`/api/communities/${id}/members/${userId}`, { method: 'PATCH', body: { role } }),
  removeMember: (id: number, userId: number) =>
    request<void>(`/api/communities/${id}/members/${userId}`, { method: 'DELETE' }),

  events: (id: number) => request<CrewEvent[]>(`/api/communities/${id}/events`),
  answer: (id: number, eventId: number, status: RsvpStatus) =>
    request<CrewEvent>(`/api/communities/${id}/events/${eventId}/rsvp`, { method: 'PUT', body: { status } }),
  myUpcomingEvents: () => request<UpcomingEvent[]>('/api/me/events'),
  activity: (id: number) => request<{ items: Activity[] }>(`/api/communities/${id}/activity`),
}

// TanStack Query stores each answer under a key. Everything about one community starts with
// ['community', id], so one call can refresh all of it.
export const keys = {
  communities: ['communities'],
  myEvents: ['my-events'],
  community: (id: number | string) => ['community', String(id)],
  members: (id: number) => ['community', String(id), 'members'],
  events: (id: number) => ['community', String(id), 'events'],
  activity: (id: number) => ['community', String(id), 'activity'],
}
