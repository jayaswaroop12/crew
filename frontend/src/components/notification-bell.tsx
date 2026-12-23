import { useQuery } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { crewApi, keys } from '@/lib/crew-api'
import { REFRESH } from '@/lib/notifications'

/** The bell in the top bar. If the count cannot be loaded, it is simply a link. */
export function NotificationBell() {
  const { data } = useQuery({
    queryKey: keys.unreadCount,
    queryFn: crewApi.unreadCount,
    refetchInterval: REFRESH,
  })
  const count = data?.count ?? 0
  return (
    <Button asChild variant="outline" size="icon" className="relative size-[46px]">
      <Link to="/notifications" aria-label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}>
        <Bell className="size-5!" />
        {count > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-2 -right-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1 text-small leading-none font-bold text-primary-foreground"
          >
            {count > 9 ? '9+' : count}
          </span>
        )}
      </Link>
    </Button>
  )
}
