import type { ComponentProps } from 'react'
import { FormField } from '@/components/form-field'

/** Phones show the number keys, and some offer the code from the email by themselves. */
export function CodeField(props: Omit<ComponentProps<typeof FormField>, 'label'>) {
  return <FormField label="Code" inputMode="numeric" autoComplete="one-time-code" autoFocus {...props} />
}
