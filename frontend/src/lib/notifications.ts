import type { CrewNotification } from '@/lib/crew-api'

/** How often the bell and the list ask for news. */
export const REFRESH = 30_000

/** The page that a notification opens. */
export function pageOf({ type, targetId, communityId }: CrewNotification): string {
  const community = `/communities/${communityId}`
  switch (type) {
    case 'EVENT':
      return targetId ? `${community}/events/${targetId}` : community // a deleted event has no page
    case 'POLL':
      return `${community}/polls/${targetId}`
    case 'EXPENSE':
      return `${community}/expenses/${targetId}`
    case 'PAYMENT':
      return `${community}/expenses`
    case 'ROLE':
      return `${community}/members`
    case 'REMOVED':
      return '/dashboard' // the community is closed to this person now
  }
}
