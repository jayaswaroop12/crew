import { z } from 'zod'
import type { Expense, ExpenseInput, Member, SplitType } from '@/lib/crew-api'
import { today } from '@/lib/date-time'
import { formatMoney } from '@/lib/format'
import { toHundredths } from '@/lib/money'

/** Someone who can share the expense. The value is the typed rupees or percentage. */
export type Person = { userId: number; name: string; included: boolean; value: string }
export type ExpenseFields = {
  title: string
  amount: string
  paidById: string
  date: string
  splitType: SplitType
  people: Person[]
}

/** The members, and also people who left but are still part of this old expense. */
export function peopleOf(members: Member[], expense?: Expense) {
  const people = new Map(members.map(({ userId, name }) => [userId, name]))
  const old = expense ? [{ userId: expense.paidById, name: expense.paidBy }, ...expense.shares] : []
  for (const { userId, name } of old) {
    if (!people.has(userId)) people.set(userId, `${name} (left)`)
  }
  return [...people].map(([userId, name]) => ({ userId, name }))
}

export function toExpenseFields(members: Member[], myId: number, expense?: Expense): ExpenseFields {
  const splitType = expense?.splitType ?? 'EQUAL'
  return {
    title: expense?.title ?? '',
    amount: expense ? String(expense.amount) : '',
    paidById: String(expense?.paidById ?? myId),
    date: expense?.expenseDate ?? today(),
    splitType,
    people: peopleOf(members, expense).map((person) => {
      const share = expense?.shares.find((one) => one.userId === person.userId)
      const value = splitType === 'EXACT' ? share?.amount : splitType === 'PERCENT' ? share?.percentage : undefined
      return { ...person, included: !expense || share !== undefined, value: value == null ? '' : String(value) }
    }),
  }
}

/** How many paise, or hundredths of a percent, are not split yet. Below zero is too much. Null if unknown. */
export function leftToSplit({ amount, splitType, people }: ExpenseFields): number | null {
  const total = splitType === 'PERCENT' ? 100_00 : toHundredths(amount)
  if (total === null || splitType === 'EQUAL') return null
  return people
    .filter((person) => person.included)
    .reduce((left, person) => left - (toHundredths(person.value) ?? 0), total)
}

/**
 * Everyone's share in paise, only as a preview: the backend calculates the real shares in the same way.
 * It rounds down, and gives the paise that are left over to the people who lost the most by rounding.
 */
export function previewShares(fields: ExpenseFields): Map<number, number> {
  const amount = toHundredths(fields.amount)
  const included = fields.people.filter((person) => person.included)
  if (amount === null || fields.splitType === 'EXACT' || (fields.splitType === 'PERCENT' && leftToSplit(fields) !== 0)) {
    return new Map()
  }
  const equal = fields.splitType === 'EQUAL'
  const totalWeight = BigInt(equal ? included.length : 100_00) // BigInt: this can be too large for a normal number
  const shares = included.map((person) => {
    const product = BigInt(amount) * BigInt(equal ? 1 : (toHundredths(person.value) ?? 0))
    return { userId: person.userId, paise: Number(product / totalWeight), lost: Number(product % totalWeight) }
  })
  const left = amount - shares.reduce((sum, share) => sum + share.paise, 0)
  shares
    .toSorted((a, b) => b.lost - a.lost || a.userId - b.userId)
    .slice(0, left)
    .forEach((share) => share.paise++)
  return new Map(shares.map((share) => [share.userId, share.paise]))
}

/** What is wrong with the shares, or null. */
function splitProblem(fields: ExpenseFields): string | null {
  const included = fields.people.filter((person) => person.included)
  if (included.length === 0) return 'Choose at least one person'
  if (fields.splitType === 'EQUAL') return null
  const percent = fields.splitType === 'PERCENT'
  if (included.some((person) => !toHundredths(person.value))) {
    return percent
      ? 'Enter a percentage such as 25 or 33.33 for every chosen person'
      : 'Enter an amount such as 150 or 150.50 for every chosen person'
  }
  const left = leftToSplit(fields)
  if (left === null || left === 0) return null // null: the amount itself is wrong and has its own message
  return percent
    ? 'The percentages must add up to 100'
    : `The shares must add up to ${formatMoney((toHundredths(fields.amount) ?? 0) / 100)}`
}

/** The same limits as the backend. */
export const expenseSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(150, 'Title can have at most 150 characters'),
    amount: z
      .string()
      .trim()
      .min(1, 'Amount is required')
      .refine((text) => toHundredths(text), 'Enter an amount such as 1500 or 1500.50'),
    paidById: z.string().min(1, 'Choose who paid'),
    date: z
      .string()
      .min(1, 'Date is required')
      .refine((day) => day <= today(), 'Choose today or an earlier day'),
    splitType: z.enum(['EQUAL', 'EXACT', 'PERCENT']),
    people: z.array(z.object({ userId: z.number(), name: z.string(), included: z.boolean(), value: z.string() })),
  })
  .refine((fields) => splitProblem(fields) === null, {
    path: ['people'],
    error: (issue) => splitProblem(issue.input as ExpenseFields) ?? undefined,
    when: () => true, // show this together with the other messages, not only after they are fixed
  })

export function toExpenseInput(fields: ExpenseFields): ExpenseInput {
  return {
    title: fields.title,
    amount: Number(fields.amount),
    paidById: Number(fields.paidById),
    expenseDate: fields.date,
    splitType: fields.splitType,
    shares: fields.people
      .filter((person) => person.included)
      .map(({ userId, value }) => (fields.splitType === 'EQUAL' ? { userId } : { userId, value: Number(value) })),
  }
}
