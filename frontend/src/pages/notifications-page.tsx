import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { FilterPills } from '@/components/filter-pills'
import { EmptyState, ErrorCard, LoadingCards } from '@/components/page-states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { crewApi, keys, type CrewNotification } from '@/lib/crew-api'
import { formatDateTime } from '@/lib/format'
import { pageOf, REFRESH } from '@/lib/notifications'
import { cn } from '@/lib/utils'

/** Opened by the bell: what happened in my communities, newest first. */
export function NotificationsPage() {
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState<'All' | 'Unread'>('All')
  const unreadCount = useQuery({ queryKey: keys.unreadCount, queryFn: crewApi.unreadCount }).data?.count ?? 0
  const list = useInfiniteQuery({
    queryKey: keys.notificationList(filter),
    queryFn: ({ pageParam }) => crewApi.notifications(filter === 'Unread', pageParam),
    initialPageParam: undefined as number | undefined,
    // The next page starts after the last id, so nothing is skipped when messages are read meanwhile.
    getNextPageParam: (page) => (page.hasMore ? page.items.at(-1)?.id : undefined),
    refetchInterval: REFRESH,
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: keys.notifications })

  const markRead = useMutation({ mutationFn: crewApi.markRead, onSettled: refresh })
  const markAllRead = useMutation({
    mutationFn: crewApi.markAllRead,
    onSuccess: async () => {
      await refresh()
      document.getElementById('content')?.focus() // the button is off now and cannot keep the focus
    },
    onError: (error) => toast.error(error.message),
  })

  const items = list.data?.pages.flatMap((page) => page.items)
  return (
    <div className="grid gap-6">
      <title>Notifications | Crew</title>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-title">Notifications</h1>
          <p className="text-muted-foreground">What happened in your communities</p>
        </div>
        <Button
          variant="outline"
          onClick={() => markAllRead.mutate()}
          disabled={unreadCount === 0 || markAllRead.isPending}
        >
          Mark all as read
        </Button>
      </div>
      <FilterPills
        label="Filter notifications"
        options={[{ value: 'All' }, { value: 'Unread', count: unreadCount }]}
        selected={filter}
        onSelect={setFilter}
      />
      {items && items.length > 0 ? (
        <ul className="grid gap-3">
          {items.map((item) => (
            <li key={item.id}>
              <NotificationItem item={item} onOpen={() => !item.read && markRead.mutate(item.id)} />
            </li>
          ))}
        </ul>
      ) : items ? (
        <EmptyState icon={Bell} title={filter === 'All' ? 'No notifications yet' : 'Nothing new'}>
          {filter === 'All'
            ? 'New events, polls, expenses and payments of your communities will appear here.'
            : 'You have read everything.'}
        </EmptyState>
      ) : list.error ? (
        <ErrorCard message={list.error.message} onRetry={() => void list.refetch()} />
      ) : (
        <LoadingCards />
      )}
      {list.hasNextPage && (
        <Button
          variant="outline"
          className="justify-self-center"
          onClick={() => void list.fetchNextPage()}
          disabled={list.isFetchingNextPage}
        >
          {list.isFetchingNextPage ? 'Loading...' : 'Show more'}
        </Button>
      )}
      {list.isFetchNextPageError && (
        <p role="alert" className="text-center text-sm text-destructive">
          Could not load more. Please try again.
        </p>
      )}
    </div>
  )
}

function NotificationItem({ item, onOpen }: { item: CrewNotification; onOpen: () => void }) {
  return (
    <Link
      to={pageOf(item)}
      onClick={onOpen}
      className={cn(
        'flex items-start justify-between gap-4 rounded-card border p-4 shadow-card transition-colors hover:border-input',
        item.read ? 'bg-card' : 'bg-accent',
      )}
    >
      <span className="min-w-0 wrap-anywhere">
        <span className={cn('block', !item.read && 'font-semibold')}>{item.message}</span>
        <span className="text-small text-muted-foreground">
          {item.communityName}, <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
        </span>
      </span>
      {!item.read && <Badge className="bg-card">New</Badge>}
    </Link>
  )
}
