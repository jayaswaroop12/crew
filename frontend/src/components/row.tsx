import type { ComponentProps, ReactNode } from 'react'
import { formatDateTime, formatDay, formatMonth } from '@/lib/format'
import { cn } from '@/lib/utils'

/** A cream row of a list. When the page slides, every row comes a little later than the one above it (see index.css). */
export function Row({ index = 0, className, style, ...props }: { index?: number } & ComponentProps<'li'>) {
  return (
    <li
      className={cn('on-cream slides-later flex flex-wrap items-center gap-x-4 gap-y-3 rounded-card bg-card px-4 py-3.5', className)}
      style={{ '--turn': Math.min(index, 6) + 1, ...style }}
      {...props}
    />
  )
}

/** A big number or date at the start of a row, with a small word under it. */
export function BigNumber({ children, unit, className }: { children: ReactNode; unit: string; className?: string }) {
  return (
    <span className={cn('grid min-w-14 shrink-0 justify-items-start font-heading text-[2.4rem] leading-[0.9] font-black', className)}>
      {children}
      <span className="font-sans text-small leading-tight font-semibold">{unit}</span>
    </span>
  )
}

export function BigDate({ date, className }: { date: string; className?: string }) {
  return (
    <time dateTime={date} title={formatDateTime(date)}>
      <BigNumber unit={formatMonth(date)} className={className}>
        {formatDay(date)}
      </BigNumber>
    </time>
  )
}
