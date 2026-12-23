import { Check, Clock } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import type { Poll } from '@/lib/crew-api'
import { formatDateTime, plural } from '@/lib/format'
import { isOpen, peopleVoted, percentOf, useNow } from '@/lib/polls'
import { cn } from '@/lib/utils'

/** A short view of a poll. With `onPage` it lies directly on the theme colour and also names its community. */
export function PollSummary({ poll, onPage = false }: { poll: Poll; onPage?: boolean }) {
  return (
    <div className="grid gap-3">
      <div className="grid justify-items-start gap-2">
        <h3 className={cn('wrap-anywhere', onPage ? 'font-heading text-section font-normal' : 'text-base')}>
          <Link to={`/communities/${poll.communityId}/polls/${poll.id}`} className="hover:underline">
            {poll.question}
          </Link>
        </h3>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {onPage && (
            <Link to={`/communities/${poll.communityId}`} className="text-small wrap-anywhere underline">
              {poll.communityName}
            </Link>
          )}
          <PollDeadline poll={poll} />
          <PollTags poll={poll} />
        </div>
      </div>
      <PollResults poll={poll} onPage={onPage} />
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

/** One row for each option: the accent colour fills it from the left. Named polls also show the voters. */
export function PollResults({ poll, onPage = false }: { poll: Poll; onPage?: boolean }) {
  return (
    <div className="grid gap-2.5">
      <ul className="grid gap-2.5">
        {poll.options.map((option, i) => {
          const percent = percentOf(option.votes, poll.voterCount)
          return (
            <li key={option.id} className={cn('text-sm', onPage && 'slides-later')} style={{ '--turn': i + 1 }}>
              <div
                className={cn(
                  'on-cream relative isolate flex min-h-12 flex-wrap items-center justify-between gap-x-3 overflow-hidden px-4 py-2',
                  onPage ? 'min-h-14 rounded-card bg-card' : 'rounded-control bg-[#e3ddcd]',
                )}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-0 -z-10 origin-left bg-primary transition-transform duration-500"
                  style={{ transform: `scaleX(${percent / 100})` }}
                />
                <span className="min-w-0 text-body font-bold wrap-anywhere">
                  {option.label}
                  {poll.myOptionIds.includes(option.id) && (
                    <span className="ml-2 inline-flex items-center gap-1 text-small font-semibold">
                      <Check aria-hidden="true" className="size-3.5" />
                      Your vote
                    </span>
                  )}
                </span>
                <span className="shrink-0 font-semibold">
                  {plural(option.votes, 'vote')}, {percent}%
                </span>
              </div>
              {option.voters && option.voters.length > 0 && (
                <p className="mt-1 text-small wrap-anywhere text-muted-foreground">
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
