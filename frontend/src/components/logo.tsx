import { cn } from '@/lib/utils'

export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-block rounded-md border-3 border-current px-3.5 pt-[5px] pb-[3px] font-heading text-[30px] leading-none font-black uppercase',
        className,
      )}
    >
      Crew
    </span>
  )
}
