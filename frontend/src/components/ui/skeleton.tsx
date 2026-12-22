import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** A grey shape shown while data is loading. */
export function Skeleton({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('animate-pulse rounded-control bg-track', className)} {...props} />
}
