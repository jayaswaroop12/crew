import { useQuery } from '@tanstack/react-query'
import { ChartColumn } from 'lucide-react'
import { useState } from 'react'
import { FilterPills } from '@/components/filter-pills'
import { EmptyState, ErrorCard, LoadingCards } from '@/components/page-states'
import { PollSummary } from '@/components/poll-summary'
import { Card } from '@/components/ui/card'
import { crewApi, keys, type Poll } from '@/lib/crew-api'
import { isOpen, LIVE, useNow } from '@/lib/polls'

/** The "Polls" menu link: polls of all my communities, with live results. */
export function PollsPage() {
  const polls = useQuery({ queryKey: keys.myPolls, queryFn: crewApi.myPolls, refetchInterval: LIVE })
  return (
    <div className="grid gap-6">
      <title>Polls | Crew</title>
      <div>
        <h1 className="text-title">Polls</h1>
        <p className="text-muted-foreground">Polls from all your communities</p>
      </div>
      {polls.data ? (
        <PollList polls={polls.data} />
      ) : polls.error ? (
        <ErrorCard message={polls.error.message} onRetry={() => void polls.refetch()} />
      ) : (
        <LoadingCards />
      )}
    </div>
  )
}

function PollList({ polls }: { polls: Poll[] }) {
  const now = useNow()
  const [filter, setFilter] = useState<'Open' | 'Closed'>('Open')
  const groups = {
    Open: polls.filter((poll) => isOpen(poll, now)),
    Closed: polls.filter((poll) => !isOpen(poll, now)),
  }
  const shown = groups[filter]
  return (
    <>
      <FilterPills
        label="Filter polls"
        options={[
          { value: 'Open', count: groups.Open.length },
          { value: 'Closed', count: groups.Closed.length },
        ]}
        selected={filter}
        onSelect={setFilter}
      />
      {shown.length > 0 ? (
        <>
          <h2 className="sr-only">{filter} polls</h2>
          <ul className="grid items-start gap-4 md:grid-cols-2">
            {shown.map((poll) => (
              <li key={poll.id}>
                <Card>
                  <PollSummary poll={poll} showCommunity />
                </Card>
              </li>
            ))}
          </ul>
        </>
      ) : filter === 'Open' ? (
        <EmptyState icon={ChartColumn} title="No open polls">
          When the owner or an admin of a community asks something, it will appear here.
        </EmptyState>
      ) : (
        <EmptyState icon={ChartColumn} title="No closed polls">
          Polls move here when their deadline has passed.
        </EmptyState>
      )}
    </>
  )
}
