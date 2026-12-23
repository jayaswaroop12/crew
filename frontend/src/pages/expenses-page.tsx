import { useQuery } from '@tanstack/react-query'
import { Wallet } from 'lucide-react'
import { Link } from 'react-router'
import { MyBalance } from '@/components/my-balance'
import { OverviewTitle } from '@/components/overview-layout'
import { EmptyState, ErrorCard, LoadingCards } from '@/components/page-states'
import { Row } from '@/components/row'
import { Button } from '@/components/ui/button'
import { crewApi, keys } from '@/lib/crew-api'

/** The "Expenses" menu link: my balance in each of my communities. */
export function ExpensesPage() {
  const balances = useQuery({ queryKey: keys.myBalances, queryFn: crewApi.myBalances })
  return (
    <div className="grid gap-6">
      <title>Bills | Crew</title>
      <OverviewTitle title="Bills">Your balance in each community</OverviewTitle>
      {balances.data ? (
        balances.data.length > 0 ? (
          <ul className="grid gap-3.5">
            {balances.data.map(({ communityId, communityName, balance }, i) => (
              <Row key={communityId} index={i} className="py-5">
                <div className="min-w-0 flex-1 basis-52">
                  <h2 className="font-sans text-base font-bold wrap-anywhere">{communityName}</h2>
                  <MyBalance balance={balance} className="text-[1.4rem] leading-tight font-bold" />
                </div>
                <Button asChild variant="outline">
                  <Link to={`/communities/${communityId}/expenses`} aria-label={`Open expenses of ${communityName}`}>
                    Open expenses
                  </Link>
                </Button>
              </Row>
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
