import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { AuthLayout, BackToLogin } from '@/components/auth-layout'
import { CodeField } from '@/components/code-field'
import { FormField } from '@/components/form-field'
import { FormMessage } from '@/components/form-message'
import { ResendCode } from '@/components/resend-code'
import { Button } from '@/components/ui/button'
import { authApi } from '@/lib/api'
import { useAuthFlow } from '@/lib/auth-flow'
import { emailSchema, resetPasswordSchema } from '@/lib/auth-schemas'
import { showApiError } from '@/lib/form-errors'

/** Step 1 asks for the email, step 2 for the code and the new password. */
export function ForgotPasswordPage() {
  const { from } = useAuthFlow()
  const [email, setEmail] = useState<string | null>(null)
  return (
    <AuthLayout title="Forgot password">
      <div className="grid gap-4">
        <h2 className="text-section">{email ? 'Choose a new password' : 'Forgot your password?'}</h2>
        {email ? <NewPasswordStep email={email} from={from} /> : <EmailStep onSent={setEmail} />}
        <BackToLogin from={from} />
      </div>
    </AuthLayout>
  )
}

function EmailStep({ onSent }: { onSent: (email: string) => void }) {
  const form = useForm({ resolver: zodResolver(emailSchema), defaultValues: { email: '' } })
  const { errors, isSubmitting } = form.formState
  const submit = form.handleSubmit(async ({ email }) => {
    try {
      await authApi.forgotPassword(email)
      onSent(email)
    } catch (error) {
      showApiError(error, form)
    }
  })
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <p className="text-muted-foreground">Enter your email and we will send you a 6-digit code.</p>
      {errors.root && <FormMessage kind="error">{errors.root.message}</FormMessage>}
      <FormField
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...form.register('email')}
      />
      <Button type="submit" size="lg" disabled={isSubmitting}>
        {isSubmitting ? 'Sending...' : 'Send code'}
      </Button>
    </form>
  )
}

function NewPasswordStep({ email, from }: { email: string; from?: string }) {
  const navigate = useNavigate()
  const form = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { code: '', password: '', confirmPassword: '' },
  })
  const { errors, isSubmitting } = form.formState
  const submit = form.handleSubmit(async (input) => {
    try {
      await authApi.resetPassword({ email, ...input })
      const state = { from, email, notice: 'Password changed. Please log in.' }
      void navigate('/auth?tab=login', { replace: true, state })
    } catch (error) {
      showApiError(error, form)
    }
  })
  return (
    <>
      <FormMessage kind="info">If {email} has an account, we sent a 6-digit code to it.</FormMessage>
      <form noValidate onSubmit={submit} className="grid gap-4">
        {errors.root && <FormMessage kind="error">{errors.root.message}</FormMessage>}
        <CodeField hint="It works for 15 minutes." error={errors.code?.message} {...form.register('code')} />
        <FormField
          label="New password"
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
          {isSubmitting ? 'Saving...' : 'Change password'}
        </Button>
      </form>
      <ResendCode send={() => authApi.forgotPassword(email)} justSent />
    </>
  )
}
