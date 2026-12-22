import { useId, type ComponentProps } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type FormFieldProps = ComponentProps<'input'> & { label: string; error?: string; hint?: string }

/** A label, an input and its message, connected so that screen readers read them together. */
export function FormField({ label, error, hint, ...inputProps }: FormFieldProps) {
  const id = useId()
  const message = error ?? hint
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? `${id}-message` : undefined}
        {...inputProps}
      />
      {message && (
        <p id={`${id}-message`} className={error ? 'text-small text-destructive' : 'text-small text-muted-foreground'}>
          {message}
        </p>
      )}
    </div>
  )
}
