import { useId, type ComponentProps, type ReactNode } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

type FieldText = { label: string; error?: string; hint?: string }
type ControlProps = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }

/** A label, a control and its message, connected so that screen readers read them together. */
function Field({ label, error, hint, children }: FieldText & { children: (props: ControlProps) => ReactNode }) {
  const id = useId()
  const message = error ?? hint
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': message ? `${id}-message` : undefined,
      })}
      {message && (
        <p id={`${id}-message`} className={error ? 'text-small text-destructive' : 'text-small text-muted-foreground'}>
          {message}
        </p>
      )}
    </div>
  )
}

export function FormField({ label, error, hint, ...props }: FieldText & ComponentProps<'input'>) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(control) => <Input {...control} {...props} />}
    </Field>
  )
}

export function TextareaField({ label, error, hint, ...props }: FieldText & ComponentProps<'textarea'>) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(control) => <Textarea {...control} {...props} />}
    </Field>
  )
}
