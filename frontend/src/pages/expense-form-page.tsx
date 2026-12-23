import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useAuth } from '@/auth/auth-context'
import { Choice } from '@/components/choice'
import { FormField } from '@/components/form-field'
import { FormMessage } from '@/components/form-message'
import { Money } from '@/components/money'
import { ErrorCard, LoadingCards } from '@/components/page-states'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { crewApi, keys, type Expense, type Member } from '@/lib/crew-api'
import { today } from '@/lib/date-time'
import {
  expenseSchema,
  leftToSplit,
  previewShares,
  toExpenseFields,
  toExpenseInput,
  type ExpenseFields,
} from '@/lib/expense-form'
import { showApiError } from '@/lib/form-errors'
import { formatMoney } from '@/lib/format'
import { useCommunity } from '@/lib/use-community'
import { cn } from '@/lib/utils'
import { ExpenseLoader } from '@/pages/expense-loader'

/** Every member can add an expense. People who may not edit one are sent back; the backend refuses them too. */
export function ExpenseFormPage({ mode }: { mode: 'create' | 'edit' }) {
  const { id } = useCommunity()
  const members = useQuery({ queryKey: keys.members(id), queryFn: () => crewApi.members(id) })
  if (!members.data) {
    if (members.error) return <ErrorCard message={members.error.message} onRetry={() => void members.refetch()} />
    return <LoadingCards />
  }
  const people = members.data
  if (mode === 'create') return <ExpenseForm members={people} />
  return (
    <ExpenseLoader>
      {(expense) =>
        expense.mayEdit ? (
          <ExpenseForm members={people} expense={expense} />
        ) : (
          <Navigate to={`/communities/${id}/expenses/${expense.id}`} replace />
        )
      }
    </ExpenseLoader>
  )
}

function ExpenseForm({ members, expense }: { members: Member[]; expense?: Expense }) {
  const community = useCommunity()
  const { user } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const form = useForm<ExpenseFields>({
    resolver: zodResolver(expenseSchema),
    defaultValues: toExpenseFields(members, user?.id ?? 0, expense),
  })
  const { errors, isSubmitting } = form.formState
  const splitType = useWatch({ control: form.control, name: 'splitType' })
  const people = form.getValues('people') // the names never change while the form is open
  const list = `/communities/${community.id}/expenses`
  const heading = expense ? 'Edit expense' : 'Add expense'
  const splitError = errors.people?.root?.message ?? errors.people?.message

  const submit = form.handleSubmit(async (fields) => {
    const input = toExpenseInput(fields)
    try {
      const saved = expense
        ? await crewApi.updateExpense(community.id, expense.id, input)
        : await crewApi.createExpense(community.id, input)
      queryClient.setQueryData(keys.expense(community.id, saved.id), saved)
      void queryClient.invalidateQueries({ queryKey: keys.community(community.id) })
      void queryClient.invalidateQueries({ queryKey: keys.myBalances })
      toast.success(expense ? 'Changes saved' : 'Expense added')
      void navigate(expense ? `${list}/${saved.id}` : list, { replace: true })
    } catch (error) {
      showApiError(error, form, { expenseDate: 'date', shares: 'people' })
    }
  })

  return (
    <Card className="mx-auto w-full max-w-xl sm:p-8">
      <title>{`${heading} | Crew`}</title>
      <h1 className="text-title">{heading}</h1>
      <p className="wrap-anywhere text-muted-foreground">{community.name}</p>
      <form noValidate onSubmit={submit} className="mt-6 grid gap-5">
        {errors.root && <FormMessage kind="error">{errors.root.message}</FormMessage>}
        <FormField label="Title" autoComplete="off" error={errors.title?.message} {...form.register('title')} />
        <div className="grid items-start gap-5 sm:grid-cols-2 sm:gap-4">
          <FormField
            label="Amount in rupees"
            inputMode="decimal"
            autoComplete="off"
            error={errors.amount?.message}
            {...form.register('amount')}
          />
          <FormField label="Date" type="date" max={today()} error={errors.date?.message} {...form.register('date')} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="paid-by">Paid by</Label>
          <Controller
            control={form.control}
            name="paidById"
            render={({ field }) => (
              <Select
                id="paid-by"
                className="h-[46px] w-full text-body font-normal"
                value={field.value}
                onChange={field.onChange}
                options={people.map(({ userId, name }) => ({
                  value: String(userId),
                  label: userId === user?.id ? `${name} (you)` : name,
                }))}
              />
            )}
          />
          {errors.paidById && <p className="text-small text-destructive">{errors.paidById.message}</p>}
        </div>
        <fieldset className="grid gap-2 sm:grid-cols-3">
          <legend className="mb-1.5 text-sm font-medium">How is it split?</legend>
          <Choice type="radio" value="EQUAL" label="Equally" {...form.register('splitType')} />
          <Choice type="radio" value="EXACT" label="Exact amounts" {...form.register('splitType')} />
          <Choice type="radio" value="PERCENT" label="Percentages" {...form.register('splitType')} />
        </fieldset>
        <fieldset className="grid gap-2">
          <legend className="mb-1.5 text-sm font-medium">Who shares it?</legend>
          {splitError && <FormMessage kind="error">{splitError}</FormMessage>}
          <SplitRows key={splitType} form={form} />
        </fieldset>
        <div className="mt-2 flex flex-wrap justify-end gap-3">
          <Button asChild variant="outline">
            <Link to={expense ? `${list}/${expense.id}` : list}>Cancel</Link>
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : expense ? 'Save changes' : 'Add expense'}
          </Button>
        </div>
      </form>
    </Card>
  )
}

/** One row per person, with a live preview of the shares. */
function SplitRows({ form }: { form: ReturnType<typeof useForm<ExpenseFields>> }) {
  const { user } = useAuth()
  const fields = useWatch({ control: form.control }) as ExpenseFields
  const shares = previewShares(fields)
  const percent = fields.splitType === 'PERCENT'
  return (
    <>
      {fields.people.map((person, index) => {
        const share = shares.get(person.userId)
        const name = person.userId === user?.id ? `${person.name} (you)` : person.name
        return (
          <div key={person.userId} className="flex items-center gap-3">
            <Choice
              type="checkbox"
              label={name}
              hint={person.included && share !== undefined ? <Money amount={share / 100} /> : undefined}
              className="min-w-0 flex-1"
              {...form.register(`people.${index}.included`)}
            />
            {fields.splitType !== 'EQUAL' && person.included && (
              <div className="flex w-32 shrink-0 items-center gap-2">
                {!percent && <span aria-hidden="true">₹</span>}
                <Input
                  aria-label={`${percent ? 'Percentage' : 'Amount'} for ${person.name}`}
                  inputMode="decimal"
                  autoComplete="off"
                  {...form.register(`people.${index}.value`)}
                />
                {percent && <span aria-hidden="true">%</span>}
              </div>
            )}
          </div>
        )
      })}
      <LeftToSplit fields={fields} />
    </>
  )
}

function LeftToSplit({ fields }: { fields: ExpenseFields }) {
  const left = leftToSplit(fields)
  if (left === null) return null
  const text = fields.splitType === 'PERCENT' ? `${Math.abs(left) / 100}%` : formatMoney(Math.abs(left) / 100)
  return (
    <p
      role="status"
      className={cn('text-sm font-bold', left === 0 ? 'text-success' : left < 0 ? 'text-destructive' : 'text-foreground')}
    >
      {left === 0 ? 'Everything is split' : left > 0 ? `${text} left to split` : `${text} too much`}
    </p>
  )
}
