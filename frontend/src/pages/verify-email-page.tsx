import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Navigate, useNavigate } from 'react-router'
import { AuthLayout, BackToLogin } from '@/components/auth-layout'
import { CodeField } from '@/components/code-field'
import { FormMessage } from '@/components/form-message'
import { ResendCode } from '@/components/resend-code'
import { Button } from '@/components/ui/button'
import { authApi } from '@/lib/api'
import { useAuthFlow } from '@/lib/auth-flow'
import { codeSchema } from '@/lib/auth-schemas'
import { showApiError } from '@/lib/form-errors'

/** Opens after registering, and after a login with an email that is not verified yet. */
export function VerifyEmailPage() {
  const { from, email, registered } = useAuthFlow()
  const navigate = useNavigate()
  const form = useForm({ resolver: zodResolver(codeSchema), defaultValues: { code: '' } })
  const { errors, isSubmitting } = form.formState

  // Opened directly: logging in brings the visitor back here with the right email.
  if (!email) return <Navigate to="/auth?tab=login" replace />

  const submit = form.handleSubmit(async ({ code }) => {
    try {
      await authApi.verifyEmail({ email, code })
      const state = { from, email, notice: 'Email verified. Please log in to continue.' }
      void navigate('/auth?tab=login', { replace: true, state })
    } catch (error) {
      showApiError(error, form)
    }
  })

  return (
    <AuthLayout title="Verify your email">
      <div className="grid gap-4">
        <h2 className="text-section">Verify your email</h2>
        {registered ? (
          <FormMessage kind="success">Registration successful. We sent a 6-digit code to your email.</FormMessage>
        ) : (
          <FormMessage kind="info">
            Please verify your email first. Enter the code we sent you, or ask for a new one.
          </FormMessage>
        )}
        <form noValidate onSubmit={submit} className="grid gap-4">
          {errors.root && <FormMessage kind="error">{errors.root.message}</FormMessage>}
          <CodeField
            hint={`Sent to ${email}. It works for 15 minutes.`}
            error={errors.code?.message}
            {...form.register('code')}
          />
          <Button type="submit" size="lg" disabled={isSubmitting}>
            {isSubmitting ? 'Checking...' : 'Verify email'}
          </Button>
        </form>
        <ResendCode send={() => authApi.resendCode(email)} justSent={registered ?? false} />
        <BackToLogin from={from} />
      </div>
    </AuthLayout>
  )
}
