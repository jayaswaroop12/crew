import { zodResolver } from '@hookform/resolvers/zod'
import type { ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { useAuth } from '@/auth/auth-context'
import { FormField } from '@/components/form-field'
import { FormMessage } from '@/components/form-message'
import { Button } from '@/components/ui/button'
import type { LoginInput } from '@/lib/api'
import { useAuthFlow } from '@/lib/auth-flow'
import { loginSchema } from '@/lib/auth-schemas'
import { showApiError } from '@/lib/form-errors'

/** The notice, such as "Password changed", gives way to an error if the login fails. */
export function LoginForm({ defaultEmail, notice }: { defaultEmail: string; notice: ReactNode }) {
  const { login } = useAuth()
  const { from } = useAuthFlow()
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: defaultEmail, password: '' },
  })
  const { errors, isSubmitting } = form.formState

  // After a successful login the route guard moves the user on to the dashboard.
  const submit = form.handleSubmit(async (input) => {
    try {
      await login(input)
    } catch (error) {
      showApiError(error, form)
    }
  })

  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      {errors.root ? <FormMessage kind="error">{errors.root.message}</FormMessage> : notice}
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
        autoComplete="current-password"
        error={errors.password?.message}
        {...form.register('password')}
      />
      <p className="text-right text-sm">
        <Button asChild variant="link" size="inline">
          <Link to="/forgot-password" state={{ from }}>
            Forgot password?
          </Link>
        </Button>
      </p>
      <Button type="submit" size="lg" disabled={isSubmitting}>
        {isSubmitting ? 'Logging in...' : 'Log in'}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        New user?{' '}
        <Button asChild variant="link" size="inline">
          <Link to="/auth" replace state={{ from }}>
            Register here
          </Link>
        </Button>
      </p>
    </form>
  )
}
