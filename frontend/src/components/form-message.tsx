import { CircleAlert, CircleCheck, Info } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

const styles = {
  error: { icon: CircleAlert, className: 'border-destructive text-destructive' },
  success: { icon: CircleCheck, className: 'border-success text-success' },
  info: { icon: Info, className: 'border-input text-foreground' },
}

/** A message about the whole form. Errors are read out at once, the others politely. */
export function FormMessage({ kind, children }: { kind: keyof typeof styles; children: ReactNode }) {
  const { icon: Icon, className } = styles[kind]
  return (
    <p
      role={kind === 'error' ? 'alert' : 'status'}
      className={cn('flex items-start gap-2 rounded-control border-2 bg-card px-3 py-2.5 text-sm font-semibold', className)}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      {children}
    </p>
  )
}
