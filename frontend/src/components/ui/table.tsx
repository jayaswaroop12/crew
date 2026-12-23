import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** On a phone the table scrolls sideways inside its card. The label tells screen readers what scrolls. */
export function Table({ label, ...props }: ComponentProps<'table'> & { label: string }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="on-cream overflow-x-auto rounded-card bg-card"
    >
      <table className="w-full min-w-[640px] text-left text-sm" {...props} />
    </div>
  )
}

export function TableHead({ className, ...props }: ComponentProps<'th'>) {
  return <th scope="col" className={cn('px-5 pt-4 pb-3 font-bold', className)} {...props} />
}

export function TableCell({ className, ...props }: ComponentProps<'td'>) {
  return <td className={cn('border-t px-5 py-3', className)} {...props} />
}
