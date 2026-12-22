import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function Badge({ className, ...props }: ComponentProps<'span'>) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-pill bg-accent px-2.5 py-0.5 text-small font-semibold text-accent-foreground [&_svg]:size-3.5',
        className,
      )}
      {...props}
    />
  )
}
