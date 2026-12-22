import { formatDateTime, formatDay, formatMonth } from '@/lib/format'

export function DateBadge({ date }: { date: string }) {
  return (
    <time
      dateTime={date}
      title={formatDateTime(date)}
      className="flex size-14 shrink-0 flex-col items-center justify-center rounded-control bg-accent text-accent-foreground"
    >
      <span className="text-xs font-semibold uppercase">{formatMonth(date)}</span>
      <span className="font-heading text-xl leading-tight font-bold">{formatDay(date)}</span>
    </time>
  )
}
