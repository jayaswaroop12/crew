import { formatDate, formatDateTime, formatDay, formatMonth } from '@/lib/format'

/** The date is a moment, or only a day such as 2027-01-10. */
export function DateBadge({ date: given }: { date: string }) {
  const dayOnly = !given.includes('T')
  // Without a time, the browser would read the day in world time, which can be another day here.
  const date = dayOnly ? `${given}T00:00` : given
  return (
    <time
      dateTime={given}
      title={dayOnly ? formatDate(date) : formatDateTime(date)}
      className="flex size-14 shrink-0 flex-col items-center justify-center rounded-control bg-accent text-accent-foreground"
    >
      <span className="text-small leading-tight font-semibold">{formatMonth(date)}</span>
      <span className="font-heading text-2xl leading-none font-black">{formatDay(date)}</span>
    </time>
  )
}
