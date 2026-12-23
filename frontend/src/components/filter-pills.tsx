import { Pill } from '@/components/ui/pill'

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
        <Pill key={value} selected={selected === value} onClick={() => onSelect(value)}>
          {value}
          {count !== undefined && ` ${count}`}
        </Pill>
      ))}
    </div>
  )
}
