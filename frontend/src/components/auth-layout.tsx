import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

/** The cream card of a page where people log in. Everything around it is in auth-stage.tsx. */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="on-cream w-full max-w-md rounded-card bg-card p-5 sm:p-7">
      <title>{`${title} | Crew`}</title>
      {children}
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
