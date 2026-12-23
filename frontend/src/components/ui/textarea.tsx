import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(
        'min-h-24 w-full rounded-control border-2 border-input bg-card px-3 py-2.5 text-body text-foreground aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  )
}
