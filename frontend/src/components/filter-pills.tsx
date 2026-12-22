import { cn } from '@/lib/utils'

type Props<T extends string> = {
  label: string
  options: { value: T; count?: number }[]
  selected: T
  onSelect: (value: T) => void
}

/** A row of buttons that filter a list. Exactly one is always active. */
export function FilterPills<T extends string>({ label, options, selected, onSelect }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map(({ value, count }) => (
        <button
          key={value}
          type="button"
          aria-pressed={selected === value}
          onClick={() => onSelect(value)}
          className={cn(
            'h-9 cursor-pointer rounded-pill border px-3.5 text-sm font-semibold transition-colors',
            selected === value
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-input bg-card hover:bg-accent',
          )}
        >
          {value}
          {count !== undefined && ` ${count}`}
        </button>
      ))}
    </div>
  )
}
