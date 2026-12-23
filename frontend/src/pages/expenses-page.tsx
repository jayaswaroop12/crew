import { useQuery } from '@tanstack/react-query'
import { Wallet } from 'lucide-react'
import { Link } from 'react-router'
import { MyBalance } from '@/components/my-balance'
import { EmptyState, ErrorCard, LoadingCards } from '@/components/page-states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { crewApi, keys } from '@/lib/crew-api'

/** The "Expenses" menu link: my balance in each of my communities. */
export function ExpensesPage() {
  const balances = useQuery({ queryKey: keys.myBalances, queryFn: crewApi.myBalances })
  return (
    <div className="grid gap-6">
      <title>Expenses | Crew</title>
      <div>
        <h1 className="text-title">Expenses</h1>
        <p className="text-muted-foreground">Your balance in each community</p>
      </div>
      {balances.data ? (
        balances.data.length > 0 ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {balances.data.map(({ communityId, communityName, balance }) => (
              <li key={communityId}>
                <Card className="flex h-full flex-col gap-3">
                  <h2 className="text-section wrap-anywhere">{communityName}</h2>
                  <MyBalance balance={balance} />
                  <Button asChild variant="outline" className="mt-auto">
                    <Link to={`/communities/${communityId}/expenses`} aria-label={`Open expenses of ${communityName}`}>
                      Open expenses
                    </Link>
                  </Button>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={Wallet} title="No shared expenses yet">
            Create or join a community first. Then you can split costs with your crew.
          </EmptyState>
        )
      ) : balances.error ? (
        <ErrorCard message={balances.error.message} onRetry={() => void balances.refetch()} />
      ) : (
        <LoadingCards />
      )}
    </div>
  )
}
