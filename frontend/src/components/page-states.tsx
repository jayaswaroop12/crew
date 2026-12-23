import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

/** Shown for a moment while we check whether the visitor is logged in. */
export function PageLoading() {
  return (
    <div role="status" className="mx-auto grid max-w-[1288px] gap-6 px-page py-8">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-40 rounded-card" />
    </div>
  )
}

/** Placeholders inside a page, while its data is loading. */
export function LoadingCards() {
  return (
    <div role="status" className="grid gap-4">
      <span className="sr-only">Loading</span>
      <Skeleton className="h-28 rounded-card" />
      <Skeleton className="h-48 rounded-card" />
    </div>
  )
}

type ErrorProps = { message: string; onRetry: () => void }

/** An error inside a page or card. */
export function ErrorCard({ message, onRetry }: ErrorProps) {
  return (
    <div role="alert" className="on-cream grid justify-items-center gap-3 rounded-card bg-card p-8 text-center">
      <p className="font-heading text-section">Something went wrong</p>
      <p className="text-muted-foreground">{message}</p>
      <Button onClick={onRetry}>Try again</Button>
    </div>
  )
}

/** An error that fills the whole screen, outside the page layout. */
export function ErrorState(props: ErrorProps) {
  return (
    <main className="mx-auto max-w-lg px-5 py-16">
      <title>Something went wrong | Crew</title>
      <h1 className="sr-only">Crew</h1>
      <ErrorCard {...props} />
    </main>
  )
}

/** A friendly card for a page or list that has nothing to show. */
export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <Card className="grid justify-items-center gap-2 py-12 text-center">
      <span className="mb-2 inline-flex size-14 items-center justify-center rounded-full bg-accent text-accent-foreground">
        <Icon aria-hidden="true" className="size-6" />
      </span>
      <h2 className="text-section">{title}</h2>
      <p className="max-w-md text-muted-foreground">{children}</p>
    </Card>
  )
}
