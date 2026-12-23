import { LockKeyhole, ShieldCheck, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo } from '@/components/logo'
import { Button } from '@/components/ui/button'

const benefits = [
  { icon: LockKeyhole, text: 'Secure JWT sign-in' },
  { icon: Users, text: 'Owner, Admin and Member roles' },
  { icon: ShieldCheck, text: 'Only your crew sees your plans' },
]

/** The split layout of all pages for visitors: the dark panel and a cream card. */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <title>{`${title} | Crew`}</title>
      <header className="bg-shade px-5 py-8 sm:px-10 lg:flex lg:flex-col lg:justify-center lg:px-16">
        <div className="mx-auto w-full max-w-lg">
          <Logo />
          <h1 className="mt-6 text-title lg:mt-12">
            Plan, split and decide with your crew.
          </h1>
          <p className="mt-4">One place for your group's events, polls and shared costs.</p>
          <ul className="mt-8 hidden gap-4 sm:grid">
            {benefits.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 font-medium">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </header>
      <main className="flex items-start justify-center px-5 py-8 lg:items-center">
        <div className="w-full max-w-md on-cream rounded-card bg-card p-5 sm:p-8">{children}</div>
      </main>
    </div>
  )
}

export function BackToLogin({ from }: { from?: string }) {
  return (
    <p className="text-center text-sm">
      <Button asChild variant="link" size="inline">
        <Link to="/auth?tab=login" state={{ from }}>
          Back to login
        </Link>
      </Button>
    </p>
  )
}
