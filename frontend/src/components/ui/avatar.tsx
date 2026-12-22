import { cn, initials } from '@/lib/utils'

/** A circle with initials. Hidden from screen readers because the name is always written next to it. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-small font-semibold text-accent-foreground',
        className,
      )}
    >
      {initials(name)}
    </span>
  )
}
