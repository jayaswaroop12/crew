import { LockKeyhole, ShieldCheck, Users } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '@/auth/auth-context'
import { FormMessage } from '@/components/form-message'
import { Logo } from '@/components/logo'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { LoginForm } from '@/pages/login-form'
import { RegisterForm } from '@/pages/register-form'

const benefits = [
  { icon: LockKeyhole, text: 'Secure JWT sign-in' },
  { icon: Users, text: 'Owner, Admin and Member roles' },
  { icon: ShieldCheck, text: 'Only your crew sees your plans' },
]

/** /auth shows Register first; /auth?tab=login shows Login. */
export function AuthPage() {
  const { endReason } = useAuth()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null)
  const tab = searchParams.get('tab') === 'login' ? 'login' : 'register'

  const loginNotice = registeredEmail ? (
    <FormMessage kind="success">Registration successful. Please log in to continue.</FormMessage>
  ) : endReason === 'expired' ? (
    <FormMessage kind="info">Your session has ended. Please log in again.</FormMessage>
  ) : null

  function showTab(next: string) {
    void navigate(next === 'login' ? '/auth?tab=login' : '/auth', { replace: true, state: location.state })
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <title>{tab === 'login' ? 'Log in | Crew' : 'Register | Crew'}</title>
      <div className="bg-hero px-5 py-8 text-white sm:px-10 lg:flex lg:flex-col lg:justify-center lg:px-16">
        <div className="mx-auto w-full max-w-lg">
          <Logo />
          <h1 className="mt-6 text-2xl leading-tight sm:text-title lg:mt-12 lg:text-[40px]">
            Plan, split and decide with your crew.
          </h1>
          <p className="mt-3 text-hero-muted">One place for your group's events, polls and shared costs.</p>
          <ul className="mt-8 hidden gap-4 sm:grid">
            {benefits.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 font-medium">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-control bg-white/15">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <main className="flex items-start justify-center px-5 py-8 lg:items-center">
        <div className="w-full max-w-md rounded-card border bg-card p-5 shadow-card sm:p-8">
          <Tabs value={tab} onValueChange={showTab}>
            <TabsList aria-label="Register or log in">
              <TabsTrigger value="register">Register</TabsTrigger>
              <TabsTrigger value="login">Log in</TabsTrigger>
            </TabsList>
            <TabsContent value="register" tabIndex={-1} className="mt-6 grid gap-4 outline-none">
              <RegisterForm
                onRegistered={(email) => {
                  setRegisteredEmail(email)
                  showTab('login')
                }}
              />
            </TabsContent>
            <TabsContent value="login" tabIndex={-1} className="mt-6 grid gap-4 outline-none">
              <LoginForm defaultEmail={registeredEmail ?? ''} notice={loginNotice} />
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  )
}
