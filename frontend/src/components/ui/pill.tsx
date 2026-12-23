import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** A button that is either on or off, such as a filter or an answer. The active one has the accent colour. */
export function Pill({ selected, className, ...props }: ComponentProps<'button'> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'h-11 cursor-pointer rounded-pill border-2 border-input px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed',
        selected ? 'bg-primary text-primary-foreground' : 'enabled:hover:bg-accent enabled:hover:text-accent-foreground',
        className,
      )}
      {...props}
    />
  )
}
