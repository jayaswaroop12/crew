import type { FieldValues, Path, UseFormReturn } from 'react-hook-form'
import { ApiError } from '@/lib/api'

/**
 * Puts backend errors next to the right fields, or at the top of the form if they belong to no field.
 * Use names when a field has another name in the form, for example { eventDate: 'date' }.
 */
export function showApiError<T extends FieldValues>(
  error: unknown,
  form: UseFormReturn<T>,
  names: Record<string, Path<T>> = {},
) {
  const fieldErrors = error instanceof ApiError ? Object.entries(error.fieldErrors) : []
  const known = fieldErrors
    .map(([field, message]) => [names[field] ?? field, message])
    .filter(([field]) => field in form.getValues())
  known.forEach(([field, message], index) => {
    form.setError(field as Path<T>, { type: 'server', message }, { shouldFocus: index === 0 })
  })
  if (known.length === 0) {
    const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
    form.setError('root', { type: 'server', message })
  }
}
