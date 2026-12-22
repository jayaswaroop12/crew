import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

/** Shown for a moment while we check whether the visitor is logged in. */
export function PageLoading() {
  return (
    <div role="status" className="mx-auto grid max-w-[1240px] gap-6 px-5 py-8">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-40 rounded-card" />
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-5 py-16">
      <title>Something went wrong | Crew</title>
      <Card role="alert" className="grid justify-items-center gap-3 py-10 text-center">
        <h1 className="text-section">Something went wrong</h1>
        <p className="text-muted-foreground">{message}</p>
        <Button onClick={onRetry}>Try again</Button>
      </Card>
    </main>
  )
}

/** A friendly card for a page or list that has nothing to show. */
export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <Card className="grid justify-items-center gap-2 py-12 text-center">
      <span className="mb-2 inline-flex size-12 items-center justify-center rounded-card bg-accent text-accent-foreground">
        <Icon aria-hidden="true" className="size-6" />
      </span>
      <h2 className="text-section">{title}</h2>
      <p className="max-w-md text-muted-foreground">{children}</p>
    </Card>
  )
}
