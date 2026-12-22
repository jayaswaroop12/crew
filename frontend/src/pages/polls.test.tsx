import { act, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { backendAs, openApp as open, soon, weekend } from '@/test/crew-backend'

const POLL = '/api/communities/7/polls/5'
const PAGE = '/communities/7/polls/5'

beforeEach(() => vi.resetModules())
afterEach(() => vi.useRealTimers())

describe('Poll page', () => {
  it('saves one choice and shows the new result', async () => {
    const backend = backendAs('MEMBER', {
      [`PUT ${POLL}/vote`]: () => ({
        body: {
          ...weekend,
          voterCount: 5,
          myOptionIds: [52],
          options: [weekend.options[0], { ...weekend.options[1], votes: 2, voters: [{ userId: 1, name: 'Asha Rao' }] }],
        },
      }),
    })
    const user = await open(PAGE)
    await user.click(await screen.findByRole('radio', { name: 'Goa' }))
    await user.click(screen.getByRole('radio', { name: 'Ooty' })) // only the last one counts
    expect(screen.getByRole('radio', { name: 'Goa' })).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Vote' }))

    const results = within(screen.getByRole('region', { name: 'Results' }))
    expect(await results.findByText('2 votes, 40%')).toBeVisible()
    expect(results.getByText('5 people voted')).toBeVisible()
    expect(results.getByText('Your vote')).toBeVisible()
    expect(results.getAllByText('Asha Rao')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Change vote' })).toBeDisabled() // nothing changed yet
    expect(backend.calls.find((call) => call.key === `PUT ${POLL}/vote`)?.body).toEqual({ optionIds: [52] })
  })

  it('changes a vote with several choices', async () => {
    const mine = { ...weekend, multipleChoice: true, anonymous: true, myOptionIds: [51] }
    const backend = backendAs('MEMBER', {
      [`GET ${POLL}`]: () => ({ body: mine }),
      [`PUT ${POLL}/vote`]: () => ({ body: { ...mine, myOptionIds: [51, 52] } }),
    })
    const user = await open(PAGE)
    expect(await screen.findByRole('checkbox', { name: 'Goa' })).toBeChecked()
    expect(screen.getByText('Anonymous')).toBeVisible()
    expect(screen.getByText('Multiple choice')).toBeVisible()
    expect(screen.getByText(/Nobody in the community can see who voted/)).toBeVisible()
    await user.click(screen.getByRole('checkbox', { name: 'Ooty' }))
    await user.click(screen.getByRole('button', { name: 'Change vote' }))
    await waitFor(() =>
      expect(backend.calls.find((call) => call.key === `PUT ${POLL}/vote`)?.body).toEqual({ optionIds: [51, 52] }),
    )
  })

  it('asks for a choice, and shows why the backend refused a vote', async () => {
    backendAs('MEMBER', {
      [`PUT ${POLL}/vote`]: () => ({ status: 409, body: { message: 'This poll is closed' } }),
    })
    const user = await open(PAGE)
    await user.click(await screen.findByRole('button', { name: 'Vote' }))
    expect(screen.getByText('Choose an option first')).toBeVisible()
    await user.click(screen.getByRole('radio', { name: 'Goa' }))
    expect(screen.queryByText('Choose an option first')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Vote' }))
    expect(await screen.findByText('This poll is closed')).toBeVisible()
  })

  it('switches voting off after the deadline', async () => {
    backendAs('MEMBER', { [`GET ${POLL}`]: () => ({ body: { ...weekend, deadline: '2020-01-01T00:00:00Z' } }) })
    await open(PAGE)
    expect(await screen.findByText(/This poll is closed/)).toBeVisible()
    expect(screen.getByRole('radio', { name: 'Goa' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Vote' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument() // a member
  })

  it('refreshes the results by itself, keeps my choice, and closes at the deadline', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let votes = 3
    const deadline = new Date(Date.now() + 12_000).toISOString()
    backendAs('MEMBER', {
      [`GET ${POLL}`]: () => ({
        body: { ...weekend, deadline, options: [{ ...weekend.options[0], votes }, weekend.options[1]] },
      }),
    })
    await open(PAGE)
    const goa = await screen.findByRole('radio', { name: 'Goa' })
    act(() => goa.click())
    votes = 9
    await act(() => vi.advanceTimersByTimeAsync(5500))
    expect(await screen.findByText(/^9 votes/)).toBeVisible()
    expect(screen.getByRole('radio', { name: 'Goa' })).toBeChecked()
    await act(() => vi.advanceTimersByTimeAsync(10_000))
    expect(await screen.findByText(/This poll is closed/)).toBeVisible()
  })

  it('lets an admin delete the poll after confirming', async () => {
    const backend = backendAs('ADMIN', { [`DELETE ${POLL}`]: () => ({ status: 204 }) })
    const user = await open(PAGE)
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(backend.count(`DELETE ${POLL}`)).toBe(0)
    await user.click(await screen.findByRole('button', { name: 'Delete poll' }))
    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeVisible()
    expect(backend.count(`DELETE ${POLL}`)).toBe(1)
  })

  it('explains that a poll does not exist', async () => {
    backendAs('MEMBER', { [`GET ${POLL}`]: () => ({ status: 404, body: { message: 'No' } }) })
    await open(PAGE)
    expect(await screen.findByText('This poll does not exist')).toBeVisible()
  })
})

describe('Poll form', () => {
  it('sends a member back to the community', async () => {
    backendAs('MEMBER')
    await open('/communities/7/polls/new')
    expect(await screen.findByText('You are the member')).toBeVisible()
    expect(window.location.pathname).toBe('/communities/7')
  })

  it('checks the fields first', async () => {
    const backend = backendAs('OWNER')
    const user = await open('/communities/7/polls/new')
    await user.type(await screen.findByLabelText('Option 1'), 'Goa')
    await user.type(screen.getByLabelText('Option 2'), ' goa')
    await user.click(screen.getByRole('button', { name: 'Add option' }))
    await user.type(screen.getByLabelText('Closing date'), '2020-01-01')
    await user.type(screen.getByLabelText('Closing time'), '09:00')
    await user.click(screen.getByRole('button', { name: 'Create poll' }))
    expect(await screen.findByText('Question is required')).toBeVisible()
    expect(screen.getByLabelText('Option 3')).toHaveAccessibleDescription('Option is required')
    expect(screen.getByLabelText('Option 2')).toHaveAccessibleDescription('Each option must be different')
    expect(screen.getByText('Choose a date and time in the future')).toBeVisible()
    expect(backend.count('POST /api/communities/7/polls')).toBe(0)
  })

  it('adds and removes options and creates the poll', async () => {
    const backend = backendAs('ADMIN', {
      'POST /api/communities/7/polls': () => ({ status: 201, body: weekend }),
    })
    const user = await open('/communities/7/polls/new')
    await user.type(await screen.findByLabelText('Question'), 'Where to?')
    expect(screen.queryByRole('button', { name: /Remove option/ })).not.toBeInTheDocument() // two are needed
    await user.type(screen.getByLabelText('Option 1'), 'Goa')
    await user.type(screen.getByLabelText('Option 2'), 'Pune')
    await user.click(screen.getByRole('button', { name: 'Add option' }))
    await user.type(screen.getByLabelText('Option 3'), 'Ooty')
    await user.click(screen.getByRole('button', { name: 'Remove option 2' }))
    expect(screen.getByRole('button', { name: 'Add option' })).toHaveFocus()
    await user.click(screen.getByRole('radio', { name: 'One or more' }))
    await user.click(screen.getByRole('radio', { name: /Anonymous/ }))
    await user.type(screen.getByLabelText('Closing date'), '2099-01-10')
    await user.type(screen.getByLabelText('Closing time'), '09:00')
    await user.click(screen.getByRole('button', { name: 'Create poll' }))
    expect(await screen.findByRole('heading', { name: 'Where to?' })).toBeVisible()
    expect(window.location.pathname).toBe(PAGE)
    expect(backend.calls.find((call) => call.key === 'POST /api/communities/7/polls')?.body).toEqual({
      question: 'Where to?',
      options: ['Goa', 'Ooty'],
      multipleChoice: true,
      anonymous: true,
      deadline: new Date(2099, 0, 10, 9, 0).toISOString(),
    })
  })

  it('allows ten options at most', async () => {
    backendAs('OWNER')
    const user = await open('/communities/7/polls/new')
    await screen.findByLabelText('Option 2')
    for (let i = 0; i < 8; i++) await user.click(screen.getByRole('button', { name: 'Add option' }))
    expect(screen.getByLabelText('Option 10')).toBeVisible()
    expect(screen.getByRole('button', { name: '10 options at most' })).toBeDisabled()
  })

  it('changes only the deadline after the first vote', async () => {
    const backend = backendAs('OWNER', { [`PUT ${POLL}`]: () => ({ body: weekend }) })
    const user = await open(`${PAGE}/edit`)
    expect(await screen.findByText(/only the deadline can be changed/)).toBeVisible()
    expect(screen.getByLabelText('Question')).toBeDisabled()
    expect(screen.getByLabelText('Option 1')).toBeDisabled()
    expect(screen.getByRole('radio', { name: /Named/ })).toBeDisabled()
    await user.clear(screen.getByLabelText('Closing date'))
    await user.type(screen.getByLabelText('Closing date'), '2099-02-01')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(backend.count(`PUT ${POLL}`)).toBe(1))
    const time = new Date(soon)
    expect(backend.calls.find((call) => call.key === `PUT ${POLL}`)?.body).toEqual({
      question: 'Where to?',
      options: ['Goa', 'Ooty'],
      multipleChoice: false,
      anonymous: false,
      deadline: new Date(2099, 1, 1, time.getHours(), time.getMinutes()).toISOString(),
    })
  })

  it('edits everything while nobody has voted', async () => {
    const fresh = { ...weekend, voterCount: 0, options: weekend.options.map((option) => ({ ...option, votes: 0 })) }
    const backend = backendAs('OWNER', {
      [`GET ${POLL}`]: () => ({ body: fresh }),
      [`PUT ${POLL}`]: () => ({ body: fresh }),
    })
    const user = await open(`${PAGE}/edit`)
    await user.type(await screen.findByLabelText('Option 2'), ' hills')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() =>
      expect(backend.calls.find((call) => call.key === `PUT ${POLL}`)?.body).toMatchObject({
        options: ['Goa', 'Ooty hills'],
        deadline: soon,
      }),
    )
  })
})

describe('Poll lists', () => {
  it('filters open and closed polls of all communities', async () => {
    backendAs('MEMBER')
    const user = await open('/polls')
    expect(await screen.findByRole('link', { name: 'Where to?' })).toHaveAttribute('href', PAGE)
    expect(screen.getByRole('link', { name: 'Trekkers' })).toBeVisible()
    expect(screen.getByText('3 votes, 75%')).toBeVisible()
    expect(screen.queryByText('Last trip?')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Closed 1' }))
    expect(screen.getByRole('link', { name: 'Last trip?' })).toBeVisible()
    expect(screen.queryByText('Where to?')).not.toBeInTheDocument()
  })

  it('has a friendly message without polls', async () => {
    backendAs('MEMBER', { 'GET /api/me/polls': () => ({ body: [] }) })
    await open('/polls')
    expect(await screen.findByText('No open polls')).toBeVisible()
  })

  it('counts open polls on the dashboard', async () => {
    backendAs('MEMBER')
    await open('/dashboard')
    const card = (await screen.findByText('Open polls')).closest('section')!
    expect(within(card).getByText('1')).toBeVisible()
  })

  it('shows the newest open poll on the community page, and "New poll" only to the owner and admins', async () => {
    backendAs('ADMIN')
    await open('/communities/7')
    const card = within(await screen.findByRole('region', { name: 'Polls' }))
    expect(await card.findByRole('link', { name: 'Where to?' })).toBeVisible()
    expect(card.getByRole('link', { name: 'New poll' })).toHaveAttribute('href', '/communities/7/polls/new')
    expect(screen.getByText(/1 open poll/)).toBeVisible()
  })

  it('hides "New poll" from a member', async () => {
    backendAs('MEMBER', { 'GET /api/communities/7/polls': () => ({ body: [] }) })
    await open('/communities/7')
    expect(await screen.findByText(/The owner or an admin can create one/)).toBeVisible()
    expect(screen.queryByRole('link', { name: 'New poll' })).not.toBeInTheDocument()
  })
})
