import { CalendarDays, Users } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import type { Community, UpcomingEvent } from '@/lib/crew-api'
import { formatDate, plural, roleNames } from '@/lib/format'

/** The events are sorted by date, so the first one of a community is its next one. */
export function CommunityGrid({ communities, events }: { communities: Community[]; events: UpcomingEvent[] }) {
  return (
    <ul className="grid gap-4 @lg:grid-cols-2">
      {communities.map((community) => {
        const next = events.find((event) => event.communityId === community.id)
        return (
          <li key={community.id}>
            <Card className="flex h-full flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <h3 className="min-w-0 text-base wrap-anywhere">{community.name}</h3>
                <Badge>{roleNames[community.myRole]}</Badge>
              </div>
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Users aria-hidden="true" className="size-4 shrink-0" />
                {plural(community.memberCount, 'member')}
              </p>
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <CalendarDays aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0 wrap-anywhere">
                  {next ? `Next: ${next.title}, ${formatDate(next.eventDate)}` : 'No upcoming events'}
                </span>
              </p>
              <Button asChild variant="outline" className="mt-auto">
                <Link to={`/communities/${community.id}`} aria-label={`Open community ${community.name}`}>
                  Open community
                </Link>
              </Button>
            </Card>
          </li>
        )
      })}
    </ul>
  )
}
