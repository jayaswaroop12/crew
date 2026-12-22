import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { ErrorCard, LoadingCards } from '@/components/page-states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ApiError } from '@/lib/api'
import { crewApi, keys, type Expense } from '@/lib/crew-api'
import { useCommunity } from '@/lib/use-community'

/** Loads the expense from the address, and handles loading, errors and a deleted expense. */
export function ExpenseLoader({ children }: { children: (expense: Expense) => ReactNode }) {
  const community = useCommunity()
  const { expenseId = '' } = useParams()
  const expense = useQuery({
    queryKey: keys.expense(community.id, expenseId),
    queryFn: () => crewApi.expense(community.id, expenseId),
  })
  if (expense.error instanceof ApiError && [400, 404].includes(expense.error.status)) {
    return (
      <Card className="mx-auto grid max-w-lg justify-items-center gap-3 py-10 text-center">
        <title>Expense not found | Crew</title>
        <h1 className="text-section">This expense does not exist</h1>
        <p className="text-muted-foreground">It may have been deleted.</p>
        <Button asChild>
          <Link to={`/communities/${community.id}/expenses`}>Back to expenses</Link>
        </Button>
      </Card>
    )
  }
  if (expense.error) return <ErrorCard message={expense.error.message} onRetry={() => void expense.refetch()} />
  return expense.data ? children(expense.data) : <LoadingCards />
}
