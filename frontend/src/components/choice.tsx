import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** A radio button or checkbox with its text in one large box that is easy to click. */
export function Choice({ label, hint, className, ...props }: ComponentProps<'input'> & { label: string; hint?: string }) {
  return (
    <label
      className={cn(
        'flex min-h-11 cursor-pointer items-start gap-3 rounded-control border border-input bg-card px-3 py-2.5 text-body has-checked:border-primary has-checked:bg-accent has-disabled:cursor-not-allowed has-disabled:opacity-60 not-has-disabled:hover:bg-accent',
        className,
      )}
    >
      <input className="mt-1 size-4 shrink-0 cursor-[inherit] accent-primary" {...props} />
      <span className="grid min-w-0 wrap-anywhere">
        <span className="font-medium">{label}</span>
        {hint && <span className="text-small text-muted-foreground">{hint}</span>}
      </span>
    </label>
  )
}
