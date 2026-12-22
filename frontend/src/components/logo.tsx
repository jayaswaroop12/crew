import { cn } from '@/lib/utils'

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5 font-heading text-xl font-bold', className)}>
      <span
        aria-hidden="true"
        className="inline-flex size-9 items-center justify-center rounded-[10px] bg-primary text-lg text-primary-foreground"
      >
        C
      </span>
      Crew
    </span>
  )
}
