import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { FormField } from '@/components/form-field'
import { FormMessage } from '@/components/form-message'
import { Button } from '@/components/ui/button'
import { authApi, type RegisterInput } from '@/lib/api'
import { useAuthFlow } from '@/lib/auth-flow'
import { registerSchema } from '@/lib/auth-schemas'
import { showApiError } from '@/lib/form-errors'

/** After registering, the Login tab opens with a green message. */
export function RegisterForm() {
  const { from } = useAuthFlow()
  const navigate = useNavigate()
  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  })
  const { errors, isSubmitting } = form.formState

  const submit = form.handleSubmit(async (input) => {
    try {
      await authApi.register(input)
      // replace: "Back" should not return to a form that was already sent
      const state = { from, email: input.email, notice: 'Registration successful. Please log in to continue.' }
      void navigate('/auth?tab=login', { replace: true, state })
    } catch (error) {
      showApiError(error, form)
    }
  })

  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      {errors.root && <FormMessage kind="error">{errors.root.message}</FormMessage>}
      <FormField label="Full name" autoComplete="name" error={errors.name?.message} {...form.register('name')} />
      <FormField
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...form.register('email')}
      />
      <FormField
        label="Password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters"
        error={errors.password?.message}
        {...form.register('password')}
      />
      <FormField
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        error={errors.confirmPassword?.message}
        {...form.register('confirmPassword')}
      />
      <Button type="submit" size="lg" disabled={isSubmitting}>
        {isSubmitting ? 'Creating account...' : 'Create account'}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Already registered?{' '}
        <Button asChild variant="link" size="inline">
          <Link to="/auth?tab=login" replace state={{ from }}>
            Log in
          </Link>
        </Button>
      </p>
    </form>
  )
}
