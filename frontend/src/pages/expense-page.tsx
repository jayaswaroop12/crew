import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, Pencil, Trash2, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useAuth } from '@/auth/auth-context'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Avatar } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { crewApi, keys, type Expense, type SplitType } from '@/lib/crew-api'
import { formatDate, formatMoney } from '@/lib/format'
import { useCommunity } from '@/lib/use-community'
import { ExpenseLoader } from '@/pages/expense-loader'

const splitNames: Record<SplitType, string> = {
  EQUAL: 'Split equally',
  EXACT: 'Split by exact amounts',
  PERCENT: 'Split by percentages',
}

export function ExpensePage() {
  return (
    <ExpenseLoader>
      {(expense) => (
        <div className="grid items-start gap-6 lg:grid-cols-5">
          <ExpenseInfo expense={expense} />
          <Shares expense={expense} />
        </div>
      )}
    </ExpenseLoader>
  )
}

function ExpenseInfo({ expense }: { expense: Expense }) {
  const { id, name } = useCommunity()
  const { user } = useAuth()
  return (
    <Card className="grid min-w-0 gap-5 lg:col-span-3">
      <title>{`${expense.title} | Crew`}</title>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid min-w-0 justify-items-start gap-2">
          <Link to={`/communities/${id}`} className="max-w-full rounded-pill">
            <Badge className="shrink wrap-anywhere hover:underline">{name}</Badge>
          </Link>
          <h1 className="text-title wrap-anywhere">{expense.title}</h1>
          <p className="font-heading text-2xl font-bold">{formatMoney(expense.amount)}</p>
        </div>
        {expense.mayEdit && <EditButtons expense={expense} />}
      </div>
      <ul className="grid gap-2">
        <li className="flex items-start gap-2">
          <Wallet aria-hidden="true" className="mt-1 size-4 shrink-0 text-accent-foreground" />
          <span className="min-w-0 wrap-anywhere">
            Paid by {expense.paidBy}
            {expense.paidById === user?.id && ' (you)'}
          </span>
        </li>
        <li className="flex items-start gap-2">
          <CalendarDays aria-hidden="true" className="mt-1 size-4 shrink-0 text-accent-foreground" />
          {/* With a time, the browser reads the day in the user's own time zone */}
          {formatDate(`${expense.expenseDate}T00:00`)}
        </li>
      </ul>
      <p className="text-small wrap-anywhere text-muted-foreground">Added by {expense.createdBy}</p>
      <Button asChild variant="outline" className="justify-self-start">
        <Link to={`/communities/${id}/expenses`}>Back to expenses</Link>
      </Button>
    </Card>
  )
}

function Shares({ expense }: { expense: Expense }) {
  const { user } = useAuth()
  return (
    <Card aria-labelledby="shares" className="grid min-w-0 gap-4 lg:col-span-2">
      <div>
        <h2 id="shares" className="text-section">
          Shares
        </h2>
        <p className="text-small text-muted-foreground">{splitNames[expense.splitType]}</p>
      </div>
      <ul className="grid gap-3">
        {expense.shares.map((share) => (
          <li key={share.userId} className="flex items-center gap-3">
            <Avatar name={share.name} />
            <span className="min-w-0 flex-1 wrap-anywhere">
              {share.name}
              {share.userId === user?.id && ' (you)'}
            </span>
            <span className="shrink-0 text-right">
              <span className="font-semibold">{formatMoney(share.amount)}</span>
              {expense.splitType === 'PERCENT' && (
                <span className="block text-small text-muted-foreground">{share.percentage}%</span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function EditButtons({ expense }: { expense: Expense }) {
  const { id } = useCommunity()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [asking, setAsking] = useState(false)
  const remove = useMutation({
    mutationFn: () => crewApi.deleteExpense(id, expense.id),
    onSuccess: () => {
      toast.success('Expense deleted')
      void navigate(`/communities/${id}/expenses`, { replace: true })
      // Forget everything that still contains the expense.
      const old = [keys.expense(id, expense.id), keys.expenses(id), keys.balances(id), keys.activity(id), keys.myBalances]
      for (const queryKey of old) queryClient.removeQueries({ queryKey })
    },
    onError: (error) => toast.error(error.message),
  })
  return (
    <div className="flex gap-3">
      <Button asChild variant="outline">
        <Link to={`/communities/${id}/expenses/${expense.id}/edit`}>
          <Pencil aria-hidden="true" />
          Edit
        </Link>
      </Button>
      <Button variant="outline" className="text-destructive" onClick={() => setAsking(true)}>
        <Trash2 aria-hidden="true" />
        Delete
      </Button>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title="Delete this expense?"
        description={`"${expense.title}" (${formatMoney(expense.amount)}) is deleted for good, and everyone's balance changes.`}
        confirmLabel="Delete expense"
        onConfirm={() => remove.mutate()}
        pending={remove.isPending}
        danger
      />
    </div>
  )
}
