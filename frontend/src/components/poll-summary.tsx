import { Check, Clock } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import type { Poll } from '@/lib/crew-api'
import { formatDateTime, plural } from '@/lib/format'
import { isOpen, peopleVoted, percentOf, useNow } from '@/lib/polls'

/** A short view of a poll, for lists and the community page. */
export function PollSummary({ poll, showCommunity }: { poll: Poll; showCommunity?: boolean }) {
  return (
    <div className="grid gap-3">
      <div className="grid justify-items-start gap-2">
        <h3 className="text-base wrap-anywhere">
          <Link to={`/communities/${poll.communityId}/polls/${poll.id}`} className="hover:underline">
            {poll.question}
          </Link>
        </h3>
        {showCommunity && (
          <Link
            to={`/communities/${poll.communityId}`}
            className="text-small wrap-anywhere text-accent-foreground underline"
          >
            {poll.communityName}
          </Link>
        )}
        <PollDeadline poll={poll} />
        <PollTags poll={poll} />
      </div>
      <PollResults poll={poll} />
    </div>
  )
}

export function PollDeadline({ poll }: { poll: Poll }) {
  return (
    <p className="flex items-start gap-1.5 text-small text-muted-foreground">
      <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span>
        {isOpen(poll, useNow()) ? 'Closes' : 'Closed'}{' '}
        <time dateTime={poll.deadline}>{formatDateTime(poll.deadline)}</time>
      </span>
    </p>
  )
}

export function PollTags({ poll }: { poll: Poll }) {
  if (!poll.anonymous && !poll.multipleChoice) return null
  return (
    <div className="flex flex-wrap gap-2">
      {poll.anonymous && <Badge>Anonymous</Badge>}
      {poll.multipleChoice && <Badge>Multiple choice</Badge>}
    </div>
  )
}

/** One bar for each option. Named polls also show the voters, when the backend sends them. */
export function PollResults({ poll }: { poll: Poll }) {
  return (
    <div className="grid gap-3">
      <ul className="grid gap-3">
        {poll.options.map((option) => {
          const percent = percentOf(option.votes, poll.voterCount)
          return (
            <li key={option.id} className="grid gap-1.5 text-sm">
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0 font-medium wrap-anywhere">
                  {option.label}
                  {poll.myOptionIds.includes(option.id) && (
                    <span className="ml-2 inline-flex items-center gap-1 text-small font-semibold text-accent-foreground">
                      <Check aria-hidden="true" className="size-3.5" />
                      Your vote
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-muted-foreground">
                  {plural(option.votes, 'vote')}, {percent}%
                </span>
              </div>
              <div aria-hidden="true" className="h-2 overflow-hidden rounded-pill bg-track">
                <div
                  className="h-full rounded-pill bg-primary transition-[width] duration-500"
                  style={{ width: `${percent}%` }}
                />
              </div>
              {option.voters && option.voters.length > 0 && (
                <p className="text-small wrap-anywhere text-muted-foreground">
                  {option.voters.map((voter) => voter.name).join(', ')}
                </p>
              )}
            </li>
          )
        })}
      </ul>
      <p className="text-small text-muted-foreground">{peopleVoted(poll.voterCount)}</p>
    </div>
  )
}
