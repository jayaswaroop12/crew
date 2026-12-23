import { Link } from 'react-router'
import { BigNumber, Row } from '@/components/row'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Community, UpcomingEvent } from '@/lib/crew-api'
import { formatDate, plural, roleNames } from '@/lib/format'

/** The events are sorted by date, so the first one of a community is its next one. */
export function CommunityRows({ communities, events }: { communities: Community[]; events: UpcomingEvent[] }) {
  return (
    <ul className="grid gap-3.5">
      {communities.map((community, i) => {
        const next = events.find((event) => event.communityId === community.id)
        return (
          <Row key={community.id} index={i + 1}>
            <span className="sr-only">{plural(community.memberCount, 'member')}</span>
            <span aria-hidden="true">
              <BigNumber unit={community.memberCount === 1 ? 'member' : 'members'}>{community.memberCount}</BigNumber>
            </span>
            <div className="min-w-0 flex-1 basis-28">
              <h3 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-lg leading-snug wrap-anywhere">
                {community.name} <Badge>{roleNames[community.myRole]}</Badge>
              </h3>
              <p className="text-sm wrap-anywhere">
                {next ? `Next: ${next.title}, ${formatDate(next.eventDate)}` : 'No upcoming events'}
              </p>
            </div>
            <Button asChild variant="outline">
              <Link to={`/communities/${community.id}`} aria-label={`Open community ${community.name}`}>
                Open
              </Link>
            </Button>
          </Row>
        )
      })}
    </ul>
  )
}
