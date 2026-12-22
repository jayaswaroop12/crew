import { describe, expect, it } from 'vitest'
import type { SplitType } from '@/lib/crew-api'
import { expenseSchema, leftToSplit, previewShares, toExpenseInput, type ExpenseFields } from '@/lib/expense-form'
import { sumMoney, toHundredths } from '@/lib/money'

const fieldsWith = (amount: string, splitType: SplitType, ...values: (string | null)[]): ExpenseFields => ({
  title: 'Dinner',
  amount,
  paidById: '1',
  date: '2026-12-20',
  splitType,
  // null: this person does not share the expense
  people: values.map((value, index) => ({
    userId: index + 1,
    name: `P${index + 1}`,
    included: value !== null,
    value: value ?? '99',
  })),
})
const shares = (fields: ExpenseFields) => [...previewShares(fields).values()]
const peopleError = (fields: ExpenseFields) =>
  expenseSchema.safeParse(fields).error?.issues.find((issue) => issue.path[0] === 'people')?.message

describe('money', () => {
  it('counts in whole paise', () => {
    expect(toHundredths('33.5')).toBe(3350)
    expect(toHundredths(' 1.15 ')).toBe(115) // 1.15 * 100 is 114.99999999999999
    expect(toHundredths('9999999999.99')).toBe(999_999_999_999)
    for (const text of ['', '-5', '1.234', '1e3', '1,500', 'abc', '12345678901']) expect(toHundredths(text)).toBeNull()
    expect(sumMoney([0.1, 0.2])).toBe(0.3)
  })
})

// The same examples as in the backend's SplitCalculatorTest, so that the preview never differs from the real shares
describe('previewShares', () => {
  it('splits like the backend', () => {
    expect(shares(fieldsWith('100', 'EQUAL', '', '', ''))).toEqual([3334, 3333, 3333])
    expect(shares(fieldsWith('0.02', 'EQUAL', '', '', ''))).toEqual([1, 1, 0])
    expect(shares(fieldsWith('100', 'EQUAL', '', null, ''))).toEqual([5000, 5000])
    expect(shares(fieldsWith('200', 'PERCENT', '50', '30', '20'))).toEqual([10000, 6000, 4000])
    expect(shares(fieldsWith('0.99', 'PERCENT', '33.33', '33.33', '33.34'))).toEqual([33, 33, 33])
    expect(shares(fieldsWith('9999999999.99', 'PERCENT', '99.99', '0.01'))).toEqual([999_899_999_999, 100_000_000])
  })

  it('shows nothing while the form is not complete', () => {
    expect(shares(fieldsWith('', 'EQUAL', ''))).toEqual([])
    expect(shares(fieldsWith('100', 'EQUAL', null))).toEqual([])
    expect(shares(fieldsWith('100', 'PERCENT', '50', '49'))).toEqual([])
  })
})

describe('expenseSchema', () => {
  it('checks that everything is split', () => {
    expect(leftToSplit(fieldsWith('500', 'EXACT', '380', null))).toBe(12000)
    expect(leftToSplit(fieldsWith('500', 'PERCENT', '60', '50'))).toBe(-1000)
    expect(peopleError(fieldsWith('500', 'EXACT', '380', '119.99'))).toBe('The shares must add up to ₹500')
    expect(peopleError(fieldsWith('500', 'PERCENT', '60', '50'))).toBe('The percentages must add up to 100')
    expect(peopleError(fieldsWith('500', 'EXACT', '500', ''))).toMatch(/Enter an amount/)
    expect(peopleError(fieldsWith('500', 'PERCENT', '100', '0'))).toMatch(/Enter a percentage/)
    expect(peopleError(fieldsWith('500', 'EQUAL', null))).toBe('Choose at least one person')
    expect(peopleError(fieldsWith('500', 'EXACT', '380.10', '119.90'))).toBeUndefined()
  })

  it('sends only the people who share it', () => {
    expect(toExpenseInput(fieldsWith('500', 'EQUAL', '', null)).shares).toEqual([{ userId: 1 }])
    expect(toExpenseInput(fieldsWith('500', 'EXACT', '499.50', null, '0.50')).shares).toEqual([
      { userId: 1, value: 499.5 },
      { userId: 3, value: 0.5 },
    ])
  })
})
