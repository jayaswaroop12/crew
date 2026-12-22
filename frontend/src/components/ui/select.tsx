import { Check, ChevronDown } from 'lucide-react'
import { Select as SelectPrimitive } from 'radix-ui'
import { cn } from '@/lib/utils'

type SelectProps<T extends string> = {
  /** For screen readers. Not needed if a visible <label> belongs to the id. */
  label?: string
  id?: string
  className?: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  disabled?: boolean
}

export function Select<T extends string>({ label, id, className, value, options, onChange, disabled }: SelectProps<T>) {
  return (
    <SelectPrimitive.Root value={value} onValueChange={(next) => onChange(next as T)} disabled={disabled}>
      <SelectPrimitive.Trigger
        id={id}
        aria-label={label}
        className={cn(
          'inline-flex h-10 min-w-28 cursor-pointer items-center justify-between gap-2 rounded-control border border-input bg-card px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-60 [&>span]:truncate',
          className,
        )}
      >
        <SelectPrimitive.Value />
        <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          className="z-50 max-h-(--radix-select-content-available-height) max-w-[calc(100vw-32px)] min-w-(--radix-select-trigger-width) rounded-control border bg-card p-1 shadow-card"
        >
          <SelectPrimitive.Viewport>
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                className="flex min-h-10 cursor-pointer wrap-anywhere items-center justify-between gap-3 rounded-control px-3 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
              >
                <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator>
                  <Check aria-hidden="true" className="size-4" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}
