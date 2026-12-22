import { Hammer } from 'lucide-react'
import { EmptyState } from '@/components/page-states'

/** Stands in for menu pages that are not built yet. */
export function ComingSoonPage({ title }: { title: string }) {
  return (
    <div className="grid gap-6">
      <title>{`${title} | Crew`}</title>
      <h1 className="text-title">{title}</h1>
      <EmptyState icon={Hammer} title="Coming soon">
        This page is not ready yet.
      </EmptyState>
    </div>
  )
}
