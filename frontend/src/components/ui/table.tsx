import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** On a phone the table scrolls sideways inside its card. The label tells screen readers what scrolls. */
export function Table({ label, ...props }: ComponentProps<'table'> & { label: string }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="overflow-x-auto rounded-card border bg-card shadow-card"
    >
      <table className="w-full min-w-[560px] text-left text-sm" {...props} />
    </div>
  )
}

export function TableHead({ className, ...props }: ComponentProps<'th'>) {
  return <th scope="col" className={cn('bg-table-head px-5 py-3 font-semibold text-muted-foreground', className)} {...props} />
}

export function TableCell({ className, ...props }: ComponentProps<'td'>) {
  return <td className={cn('border-t px-5 py-3', className)} {...props} />
}
