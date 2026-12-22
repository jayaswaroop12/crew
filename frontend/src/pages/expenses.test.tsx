import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { today } from '@/lib/date-time'
import { backendAs, balances, dinner, openApp as open, payback, people } from '@/test/crew-backend'

const LIST = '/communities/7/expenses'
const API = '/api/communities/7/expenses'
const SETTLE = '/api/communities/7/settlements'

beforeEach(() => vi.resetModules())

const region = async (name: string) => within(await screen.findByRole('region', { name }))
// Asha is not in the shared test members, so add her
const withAsha = { 'GET /api/communities/7/members': () => ({ body: [{ ...people[2], userId: 1, name: 'Asha Rao' }, ...people] }) }

describe('Expenses of all communities', () => {
  it('shows my balance in each community', async () => {
    backendAs('MEMBER', {
      'GET /api/me/balances': () => ({
        body: [
          { communityId: 8, communityName: 'Books', balance: -200.5 },
          { communityId: 9, communityName: 'Chess', balance: 0 },
          { communityId: 7, communityName: 'Trekkers', balance: 500 },
        ],
      }),
    })
    const user = await open('/expenses')
    expect(await screen.findByText('You owe ₹200.50')).toHaveClass('text-destructive')
    expect(screen.getByText('Settled up')).toBeVisible()
    expect(screen.getByText('You are owed ₹500')).toHaveClass('text-success')
    await user.click(screen.getByRole('link', { name: 'Open expenses of Trekkers' }))
    expect(await screen.findByRole('link', { name: 'Dinner' })).toBeVisible()
  })

  it('has empty and error states', async () => {
    let broken = true
    backendAs('MEMBER', {
      'GET /api/me/balances': () => (broken ? { status: 403, body: { message: 'Not today' } } : { body: [] }),
    })
    const user = await open('/expenses')
    expect(await screen.findByText('Not today')).toBeVisible()
    broken = false
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('No shared expenses yet')).toBeVisible()
  })

  it('adds up what I am owed on the dashboard, without what I owe elsewhere', async () => {
    backendAs('MEMBER', {
      'GET /api/me/balances': () => ({
        body: [
          { communityId: 7, communityName: 'Trekkers', balance: 0.1 },
          { communityId: 8, communityName: 'Books', balance: 0.2 },
          { communityId: 9, communityName: 'Chess', balance: -50 },
        ],
      }),
    })
    await open('/dashboard')
    expect((await screen.findByText('You are owed')).nextSibling).toHaveTextContent('₹0.30')
  })

  it('shows only my own debts on the community page', async () => {
    backendAs('MEMBER', {
      'GET /api/communities/7/balances': () => ({
        body: {
          ...balances,
          payments: [
            balances.payments[0],
            { ...balances.payments[1], from: 'Asha Rao', fromUserId: 1, to: 'Adam Admin', toUserId: 3 },
            { ...balances.payments[1], to: 'Zoe Other', toUserId: 5 },
          ],
        },
      }),
    })
    await open('/communities/7')
    const card = await region('Balances')
    expect(await card.findByText('Mina Member owes you')).toBeVisible()
    expect(card.getByText('₹100')).toHaveClass('text-success')
    expect(card.getByText('You owe Adam Admin')).toBeVisible()
    expect(card.getByText('₹60')).toHaveClass('text-destructive')
    expect(card.queryByText(/Zoe/)).not.toBeInTheDocument()
    expect(card.getByRole('link', { name: 'Open expenses' })).toHaveAttribute('href', LIST)
  })
})

describe('Expenses of one community', () => {
  it('lists expenses, payments and balances', async () => {
    backendAs('MEMBER')
    await open(LIST)
    const history = await region('Expenses and payments')
    const rows = history.getAllByRole('listitem')
    expect(rows[0]).toHaveTextContent(/Olga Owner paid you.*₹40/) // the payment is one day newer
    expect(rows[1]).toHaveTextContent(/Dinner.*You paid.*Your share ₹100.*₹300/)
    const card = await region('Balances')
    expect(card.getByText('gets back ₹160')).toHaveClass('text-success')
    expect(card.getByText('owes ₹60')).toHaveClass('text-destructive')
    expect(card.getByText('settled up')).toBeVisible()
    expect(card.getByText('left').closest('li')).toHaveTextContent('Mina Member')
    expect(screen.getByRole('link', { name: 'Add expense' })).toHaveAttribute('href', `${LIST}/new`)
  })

  it('lets the receiver mark a part of a payment as received', async () => {
    const backend = backendAs('MEMBER', { [`POST ${SETTLE}`]: () => ({ status: 201, body: payback }) })
    const user = await open(LIST)
    await user.click(await screen.findByRole('button', { name: 'Mark the payment from Olga Owner as received' }))
    const amount = screen.getByRole('textbox', { name: 'Amount in rupees' })
    expect(amount).toHaveValue('60')
    await user.clear(amount)
    await user.type(amount, '60.01')
    await user.click(screen.getByRole('button', { name: 'Save payment' }))
    expect(await screen.findByText('The payment can be at most ₹60')).toBeVisible()
    await user.clear(amount)
    await user.click(screen.getByRole('button', { name: 'Save payment' }))
    expect(await screen.findByText(/Enter an amount such as/)).toBeVisible()
    expect(backend.count(`POST ${SETTLE}`)).toBe(0)

    await user.type(amount, '20.50')
    await user.click(screen.getByRole('button', { name: 'Save payment' }))
    expect(await screen.findByText('Payment saved')).toBeVisible()
    expect(backend.calls.find((call) => call.key === `POST ${SETTLE}`)?.body).toEqual({
      fromUserId: 2,
      toUserId: 1,
      amount: 20.5,
    })
    await waitFor(() => expect(backend.count('GET /api/communities/7/balances')).toBe(2)) // refreshed
  })

  it('undoes a payment after asking', async () => {
    let gone = false
    backendAs('MEMBER', {
      [`GET ${SETTLE}`]: () => ({ body: gone ? [] : [payback] }),
      [`DELETE ${SETTLE}/3`]: () => {
        gone = true
        return { status: 204 }
      },
    })
    const user = await open(LIST)
    await user.click(await screen.findByRole('button', { name: 'Undo the payment of ₹40 from Olga Owner' }))
    expect(gone).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Undo payment' }))
    expect(await screen.findByText('Payment undone')).toBeVisible()
    expect(screen.queryByText(/Olga Owner paid you/)).not.toBeInTheDocument()
    await waitFor(() => expect(document.getElementById('content')).toHaveFocus()) // the button is gone
  })

  it('hides both buttons from everyone else, and has an empty state', async () => {
    backendAs('OWNER', {
      'GET /api/communities/7/balances': () => ({
        body: { ...balances, payments: balances.payments.map((payment) => ({ ...payment, mayConfirm: false })) },
      }),
      [`GET ${SETTLE}`]: () => ({ body: [] }),
      [`GET ${API}`]: () => ({ body: [] }),
    })
    await open(LIST)
    expect(await screen.findByText('No expenses yet')).toBeVisible()
    expect((await region('Settle up')).getAllByRole('listitem')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: /received|Undo/ })).not.toBeInTheDocument()
  })
})

describe('Expense page', () => {
  it('shows every share, without buttons for people who may not change it', async () => {
    backendAs('MEMBER')
    await open(`${LIST}/6`)
    expect(await screen.findByRole('heading', { name: 'Dinner' })).toBeVisible()
    expect(screen.getByText('Paid by Asha Rao (you)')).toBeVisible()
    expect(screen.getByText('20 Dec 2026')).toBeVisible()
    expect(screen.getByText('Added by Mina Member')).toBeVisible()
    const shares = await region('Shares')
    expect(shares.getByText('Split equally')).toBeVisible()
    expect(shares.getAllByText('₹100')).toHaveLength(3)
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })

  it('deletes after asking', async () => {
    let gone = false
    backendAs('ADMIN', {
      [`GET ${API}/6`]: () => ({ body: { ...dinner, mayEdit: true } }),
      [`GET ${API}`]: () => ({ body: gone ? [] : [dinner] }),
      [`GET ${SETTLE}`]: () => ({ body: [] }),
      [`DELETE ${API}/6`]: () => {
        gone = true
        return { status: 204 }
      },
    })
    const user = await open(`${LIST}/6`)
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(gone).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Delete expense' }))
    expect(await screen.findByText('No expenses yet')).toBeVisible()
  })

  it('says so when the expense does not exist', async () => {
    backendAs('MEMBER')
    await open(`${LIST}/999`)
    expect(await screen.findByRole('heading', { name: 'This expense does not exist' })).toBeVisible()
  })
})

describe('Expense form', () => {
  it('splits equally between the chosen people, with me as the payer', async () => {
    const backend = backendAs('MEMBER', { ...withAsha, [`POST ${API}`]: () => ({ status: 201, body: dinner }) })
    const user = await open(`${LIST}/new`)
    await user.type(await screen.findByLabelText('Title'), 'Tea')
    await user.type(screen.getByLabelText('Amount in rupees'), '100')
    expect(screen.getAllByText('₹25')).toHaveLength(4)
    await user.click(screen.getByRole('checkbox', { name: /Olga Owner/ }))
    expect(screen.getByRole('checkbox', { name: /Asha Rao \(you\)/ }).closest('label')).toHaveTextContent('₹33.34')
    expect(screen.getAllByText('₹33.33')).toHaveLength(2)
    expect(screen.getByLabelText('Paid by')).toHaveTextContent('Asha Rao (you)')
    await user.click(screen.getByRole('button', { name: 'Add expense' }))
    expect(await screen.findByRole('region', { name: 'Expenses and payments' })).toBeVisible()
    expect(backend.calls.find((call) => call.key === `POST ${API}`)?.body).toEqual({
      title: 'Tea',
      amount: 100,
      paidById: 1,
      expenseDate: today(),
      splitType: 'EQUAL',
      shares: [{ userId: 1 }, { userId: 3 }, { userId: 4 }],
    })
  })

  it('counts what is left for exact amounts and percentages', async () => {
    const backend = backendAs('MEMBER', { ...withAsha, [`POST ${API}`]: () => ({ status: 201, body: dinner }) })
    const user = await open(`${LIST}/new`)
    await user.type(await screen.findByLabelText('Title'), 'Cab')
    await user.type(screen.getByLabelText('Amount in rupees'), '500')
    await user.click(screen.getByRole('checkbox', { name: /Olga Owner/ }))
    await user.click(screen.getByRole('checkbox', { name: /Adam Admin/ }))
    await user.click(screen.getByRole('radio', { name: 'Exact amounts' }))
    expect(screen.queryByLabelText('Amount for Olga Owner')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Amount for Asha Rao'), '380')
    expect(screen.getByText('₹120 left to split')).toBeVisible()
    await user.type(screen.getByLabelText('Amount for Mina Member'), '130')
    expect(screen.getByText('₹10 too much')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Add expense' }))
    expect(await screen.findByText('The shares must add up to ₹500')).toBeVisible()

    await user.click(screen.getByRole('radio', { name: 'Percentages' }))
    await user.clear(screen.getByLabelText('Percentage for Asha Rao'))
    await user.type(screen.getByLabelText('Percentage for Asha Rao'), '70')
    await user.clear(screen.getByLabelText('Percentage for Mina Member'))
    await user.type(screen.getByLabelText('Percentage for Mina Member'), '25')
    expect(screen.getByText('5% left to split')).toBeVisible()
    await user.clear(screen.getByLabelText('Percentage for Mina Member'))
    await user.type(screen.getByLabelText('Percentage for Mina Member'), '30')
    expect(screen.getByText('Everything is split')).toBeVisible()
    expect(screen.getByText('₹350')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Add expense' }))
    await waitFor(() =>
      expect(backend.calls.find((call) => call.key === `POST ${API}`)?.body).toMatchObject({
        splitType: 'PERCENT',
        shares: [
          { userId: 1, value: 70 },
          { userId: 4, value: 30 },
        ],
      }),
    )
  })

  it('shows all messages at once, and messages from the backend', async () => {
    backendAs('MEMBER', {
      ...withAsha,
      [`POST ${API}`]: () => ({
        status: 400,
        body: { message: 'Check', fieldErrors: { shares: 'Choose members of this community', expenseDate: 'Too old' } },
      }),
    })
    const user = await open(`${LIST}/new`)
    for (const box of await screen.findAllByRole('checkbox')) await user.click(box) // nobody
    await user.clear(screen.getByLabelText('Date'))
    await user.click(screen.getByRole('button', { name: 'Add expense' }))
    for (const text of ['Title is required', 'Amount is required', 'Date is required', 'Choose at least one person']) {
      expect(await screen.findByText(text)).toBeVisible()
    }
    await user.type(screen.getByLabelText('Date'), '2099-01-01')
    expect(await screen.findByText('Choose today or an earlier day')).toBeVisible()

    await user.clear(screen.getByLabelText('Date'))
    await user.type(screen.getByLabelText('Date'), '2001-01-01')
    await user.type(screen.getByLabelText('Title'), 'Tea')
    await user.type(screen.getByLabelText('Amount in rupees'), '10')
    await user.click(screen.getByRole('checkbox', { name: /Asha/ }))
    await user.click(screen.getByRole('button', { name: 'Add expense' }))
    expect(await screen.findByText('Choose members of this community')).toBeVisible()
    expect(screen.getByText('Too old')).toBeVisible()
  })

  it('edits an old expense, also with someone who left', async () => {
    let saved = {
      ...dinner,
      mayEdit: true,
      splitType: 'EXACT',
      paidById: 5,
      paidBy: 'Zoe Gone',
      shares: [
        { userId: 1, name: 'Asha Rao', amount: 100.5, percentage: null },
        { userId: 5, name: 'Zoe Gone', amount: 199.5, percentage: null },
      ],
    }
    const backend = backendAs('MEMBER', {
      ...withAsha,
      [`GET ${API}/6`]: () => ({ body: saved }),
      [`PUT ${API}/6`]: () => {
        saved = { ...saved, title: 'Lunch' }
        return { body: saved }
      },
    })
    const user = await open(`${LIST}/6/edit`)
    expect(await screen.findByLabelText('Paid by')).toHaveTextContent('Zoe Gone (left)')
    expect(screen.getByLabelText('Amount for Asha Rao')).toHaveValue('100.5')
    expect(screen.getByRole('checkbox', { name: /Olga/ })).not.toBeChecked()
    await user.clear(screen.getByLabelText('Title'))
    await user.type(screen.getByLabelText('Title'), 'Lunch')
    await user.click(screen.getByLabelText('Paid by'))
    await user.click(await screen.findByRole('option', { name: 'Olga Owner' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByRole('heading', { name: 'Lunch' })).toBeVisible()
    expect(backend.calls.find((call) => call.key === `PUT ${API}/6`)?.body).toEqual({
      title: 'Lunch',
      amount: 300,
      paidById: 2,
      expenseDate: '2026-12-20',
      splitType: 'EXACT',
      shares: [
        { userId: 1, value: 100.5 },
        { userId: 5, value: 199.5 },
      ],
    })
  })

  it('sends people back who may not edit', async () => {
    backendAs('MEMBER', withAsha)
    await open(`${LIST}/6/edit`)
    expect(await screen.findByText('Paid by Asha Rao (you)')).toBeVisible()
    expect(window.location.pathname).toBe(`${LIST}/6`)
  })
})
