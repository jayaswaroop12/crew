import { useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '@/auth/auth-context'
import { AuthLayout } from '@/components/auth-layout'
import { FormMessage } from '@/components/form-message'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuthFlow } from '@/lib/auth-flow'
import { LoginForm } from '@/pages/login-form'
import { RegisterForm } from '@/pages/register-form'

/** /auth shows Register first; /auth?tab=login shows Login. */
export function AuthPage() {
  const { endReason } = useAuth()
  const [searchParams] = useSearchParams()
  const flow = useAuthFlow()
  const navigate = useNavigate()
  const tab = searchParams.get('tab') === 'login' ? 'login' : 'register'

  const loginNotice = flow.notice ? (
    <FormMessage kind="success">{flow.notice}</FormMessage>
  ) : endReason === 'expired' ? (
    <FormMessage kind="info">Your session has ended. Please log in again.</FormMessage>
  ) : null

  function showTab(next: string) {
    void navigate(next === 'login' ? '/auth?tab=login' : '/auth', { replace: true, state: flow })
  }

  return (
    <AuthLayout title={tab === 'login' ? 'Log in' : 'Register'}>
      <Tabs value={tab} onValueChange={showTab}>
        <TabsList aria-label="Register or log in">
          <TabsTrigger value="register">Register</TabsTrigger>
          <TabsTrigger value="login">Log in</TabsTrigger>
        </TabsList>
        <TabsContent value="register" tabIndex={-1} className="mt-6 grid gap-4 outline-none">
          <RegisterForm />
        </TabsContent>
        <TabsContent value="login" tabIndex={-1} className="mt-6 grid gap-4 outline-none">
          <LoginForm defaultEmail={flow.email ?? ''} notice={loginNotice} />
        </TabsContent>
      </Tabs>
    </AuthLayout>
  )
}
