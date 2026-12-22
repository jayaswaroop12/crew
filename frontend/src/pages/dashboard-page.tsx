import { Users } from 'lucide-react'
import { useAuth } from '@/auth/auth-context'
import { EmptyState } from '@/components/page-states'

/** A simple welcome for now. The full dashboard is built on Days 17-18. */
export function DashboardPage() {
  const { user } = useAuth()
  return (
    <div className="grid gap-6">
      <title>Dashboard | Crew</title>
      <h1 className="text-title wrap-anywhere">Welcome back, {user?.name}</h1>
      <EmptyState icon={Users} title="Communities are coming soon">
        You are logged in. Your communities and upcoming events will appear here.
      </EmptyState>
    </div>
  )
}
