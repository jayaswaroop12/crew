import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Receipt } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { useAuth } from '@/auth/auth-context'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { DateBadge } from '@/components/date-badge'
import { FormField } from '@/components/form-field'
import { FormMessage } from '@/components/form-message'
import { Money } from '@/components/money'
import { MyBalance } from '@/components/my-balance'
import { EmptyState, ErrorCard, LoadingCards } from '@/components/page-states'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { crewApi, keys, type Balances, type Expense, type Settlement, type SuggestedPayment } from '@/lib/crew-api'
import { toDateAndTime } from '@/lib/date-time'
import { showApiError } from '@/lib/form-errors'
import { formatMoney } from '@/lib/format'
import { toHundredths } from '@/lib/money'
import { useCommunity } from '@/lib/use-community'
import { cn } from '@/lib/utils'

export function CommunityExpensesPage() {
  const { id, name } = useCommunity()
  const { user } = useAuth()
  const expenses = useQuery({ queryKey: keys.expenses(id), queryFn: () => crewApi.expenses(id) })
  const settlements = useQuery({ queryKey: keys.settlements(id), queryFn: () => crewApi.settlements(id) })
  const balances = useQuery({ queryKey: keys.balances(id), queryFn: () => crewApi.balances(id) })
  const error = expenses.error ?? settlements.error ?? balances.error
  const mine = balances.data?.people.find((person) => person.userId === user?.id)

  return (
    <div className="grid gap-6">
      <title>{`Expenses of ${name} | Crew`}</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-title">Expenses</h1>
          <p className="wrap-anywhere text-muted-foreground">{name}</p>
          {mine && <MyBalance balance={mine.balance} className="mt-1" />}
        </div>
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to={`/communities/${id}/expenses/new`}>
              <Plus aria-hidden="true" />
              Add expense
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to={`/communities/${id}`}>Back to community</Link>
          </Button>
        </div>
      </div>
      {expenses.data && settlements.data && balances.data ? (
        <div className="grid items-start gap-6 lg:grid-cols-3">
          <div className="min-w-0 lg:col-span-2">
            <History expenses={expenses.data} settlements={settlements.data} />
          </div>
          <div className="grid min-w-0 gap-6">
            <BalancesCard balances={balances.data} />
            <SettleUpCard balances={balances.data} />
          </div>
        </div>
      ) : error ? (
        <ErrorCard
          message={error.message}
          onRetry={() => {
            void expenses.refetch()
            void settlements.refetch()
            void balances.refetch()
          }}
        />
      ) : (
        <LoadingCards />
      )}
    </div>
  )
}

/** Expenses and payments in one list, the newest day first. */
function History({ expenses, settlements }: { expenses: Expense[]; settlements: Settlement[] }) {
  if (expenses.length === 0 && settlements.length === 0) {
    return (
      <EmptyState icon={Receipt} title="No expenses yet">
        Add the first one when somebody pays for the group.
      </EmptyState>
    )
  }
  const rows = [
    ...expenses.map((expense) => ({
      day: expense.expenseDate,
      createdAt: expense.createdAt,
      item: <ExpenseItem key={`expense-${expense.id}`} expense={expense} />,
    })),
    ...settlements.map((settlement) => ({
      day: toDateAndTime(settlement.createdAt).date,
      createdAt: settlement.createdAt,
      item: <SettlementItem key={`payment-${settlement.id}`} settlement={settlement} />,
    })),
  ].sort((a, b) => b.day.localeCompare(a.day) || b.createdAt.localeCompare(a.createdAt))
  return (
    <Card aria-labelledby="history" className="grid gap-4">
      <h2 id="history" className="text-section">
        Expenses and payments
      </h2>
      <ul className="grid gap-4">{rows.map((row) => row.item)}</ul>
    </Card>
  )
}

function ExpenseItem({ expense }: { expense: Expense }) {
  const { id } = useCommunity()
  const { user } = useAuth()
  const myShare = expense.shares.find((share) => share.userId === user?.id)
  return (
    <li className="flex items-start gap-4 border-b pb-4 last:border-0 last:pb-0">
      <DateBadge date={expense.expenseDate} />
      <div className="min-w-0 flex-1">
        <Link
          to={`/communities/${id}/expenses/${expense.id}`}
          className="font-semibold wrap-anywhere text-accent-foreground underline underline-offset-4 hover:no-underline"
        >
          {expense.title}
        </Link>
        <p className="text-sm wrap-anywhere text-muted-foreground">
          {expense.paidById === user?.id ? 'You' : expense.paidBy} paid
        </p>
        <p className="text-small text-muted-foreground">
          {myShare ? (
            <>
              Your share <Money amount={myShare.amount} />
            </>
          ) : (
            'Not shared by you'
          )}
        </p>
      </div>
      <Money amount={expense.amount} className="shrink-0" />
    </li>
  )
}

function SettlementItem({ settlement }: { settlement: Settlement }) {
  const { id } = useCommunity()
  const { user } = useAuth()
  const refresh = useRefreshMoney()
  const [asking, setAsking] = useState(false)
  const undo = useMutation({
    mutationFn: () => crewApi.undoSettlement(id, settlement.id),
    // Refresh before closing the window. Then the keyboard focus does not go back to a button that disappears.
    onSuccess: async () => {
      await refresh()
      setAsking(false)
      toast.success('Payment undone')
    },
    onError: (error) => {
      toast.error(error.message)
      void refresh()
    },
  })
  const from = settlement.fromUserId === user?.id ? 'You' : settlement.from
  const to = settlement.toUserId === user?.id ? 'you' : settlement.to
  return (
    <li className="flex items-start gap-4 border-b pb-4 last:border-0 last:pb-0">
      <DateBadge date={settlement.createdAt} />
      <div className="grid min-w-0 flex-1 justify-items-start gap-1">
        <p className="wrap-anywhere">
          {from} paid {to}
        </p>
        <Badge>Payment</Badge>
      </div>
      <div className="grid shrink-0 justify-items-end gap-1">
        <Money amount={settlement.amount} />
        {settlement.mayUndo && (
          <Button
            variant="link"
            size="inline"
            aria-label={`Undo the payment of ${formatMoney(settlement.amount)} from ${settlement.from}`}
            onClick={() => setAsking(true)}
          >
            Undo
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title="Undo this payment?"
        description={`Use this if it was marked by mistake. Then ${settlement.from} still has to pay ${formatMoney(settlement.amount)}.`}
        confirmLabel="Undo payment"
        onConfirm={() => undo.mutate()}
        pending={undo.isPending}
        danger
      />
    </li>
  )
}

function BalancesCard({ balances }: { balances: Balances }) {
  const { user } = useAuth()
  return (
    <Card aria-labelledby="balances" className="grid gap-4">
      <h2 id="balances" className="text-section">
        Balances
      </h2>
      <ul className="grid gap-3 text-sm">
        {balances.people.map(({ userId, name, balance, left }) => (
          <li key={userId} className="flex items-start justify-between gap-3">
            <span className="min-w-0 wrap-anywhere">
              {name}
              {userId === user?.id && ' (you)'} {left && <Badge>left</Badge>}
            </span>
            {/* Words as well as colours, for people who cannot see the difference */}
            <span
              className={cn(
                'shrink-0 font-bold',
                balance > 0 ? 'text-success' : balance < 0 ? 'text-destructive' : 'font-normal text-muted-foreground',
              )}
            >
              {balance > 0 && `gets back ${formatMoney(balance)}`}
              {balance < 0 && `owes ${formatMoney(-balance)}`}
              {balance === 0 && 'settled up'}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function SettleUpCard({ balances }: { balances: Balances }) {
  const { user } = useAuth()
  const [receiving, setReceiving] = useState<SuggestedPayment | null>(null)
  return (
    <Card aria-labelledby="settle-up" className="grid gap-4">
      <div>
        <h2 id="settle-up" className="text-section">
          Settle up
        </h2>
        <p className="text-small text-muted-foreground">
          Crew only keeps the record. Pay each other in cash or with your own app.
        </p>
      </div>
      {balances.payments.length === 0 && <p className="text-sm text-muted-foreground">Everyone is settled up.</p>}
      <ul className="grid gap-4">
        {balances.payments.map((payment) => (
          <li key={`${payment.fromUserId}-${payment.toUserId}`} className="grid gap-2 text-sm">
            <div className="flex items-start justify-between gap-3">
              <span className="min-w-0 wrap-anywhere">
                {payment.fromUserId === user?.id ? 'You pay' : `${payment.from} pays`}{' '}
                {payment.toUserId === user?.id ? 'you' : payment.to}
              </span>
              <Money amount={payment.amount} className="shrink-0" />
            </div>
            {payment.mayConfirm && (
              <Button
                variant="outline"
                aria-label={`Mark as received from ${payment.from}`}
                className="justify-self-start"
                onClick={() => setReceiving(payment)}
              >
                Mark as received
              </Button>
            )}
          </li>
        ))}
      </ul>
      <Dialog
        open={receiving !== null}
        onOpenChange={() => setReceiving(null)}
        title="Mark as received"
        description={
          receiving
            ? `Did ${receiving.toUserId === user?.id ? 'you' : receiving.to} get the money from ${receiving.from}? Enter less if it was only a part.`
            : ''
        }
      >
        {receiving && <ReceivedForm payment={receiving} onDone={() => setReceiving(null)} />}
      </Dialog>
    </Card>
  )
}

function ReceivedForm({ payment, onDone }: { payment: SuggestedPayment; onDone: () => void }) {
  const { id } = useCommunity()
  const refresh = useRefreshMoney()
  const schema = z.object({
    amount: z
      .string()
      .refine((text) => toHundredths(text), { error: 'Enter an amount such as 150 or 150.50', abort: true })
      .refine((text) => Number(text) <= payment.amount, `The payment can be at most ${formatMoney(payment.amount)}`),
  })
  const form = useForm<{ amount: string }>({
    resolver: zodResolver(schema),
    defaultValues: { amount: String(payment.amount) },
  })
  const { errors, isSubmitting } = form.formState
  const submit = form.handleSubmit(async ({ amount }) => {
    const { fromUserId, toUserId } = payment
    try {
      await crewApi.settle(id, { fromUserId, toUserId, amount: Number(amount) })
      await refresh()
      toast.success('Payment saved')
      onDone()
    } catch (error) {
      showApiError(error, form)
      void refresh() // someone else may have changed the balances
    }
  })
  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      {errors.root && <FormMessage kind="error">{errors.root.message}</FormMessage>}
      <FormField
        label="Amount in rupees"
        inputMode="decimal"
        autoComplete="off"
        error={errors.amount?.message}
        {...form.register('amount')}
      />
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Saving...' : 'Save payment'}
      </Button>
    </form>
  )
}

/** Every change of money changes the lists, the balances, the activity and the dashboard. */
function useRefreshMoney() {
  const { id } = useCommunity()
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.community(id) }),
      queryClient.invalidateQueries({ queryKey: keys.myBalances }),
    ])
}
