import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { backendAs, openApp as open, trek } from '@/test/crew-backend'

beforeEach(() => vi.resetModules())

const past = { ...trek, eventDate: '2020-01-01T03:30:45Z' }

describe('Event details', () => {
  it('shows the event and its attendees, without admin buttons for a member', async () => {
    backendAs('MEMBER')
    await open('/communities/7/events/9')
    expect(await screen.findByRole('heading', { name: 'Sunrise trek' })).toBeVisible()
    expect(screen.getByText('Bring water')).toBeVisible()
    expect(screen.getByText('Olga Owner')).toBeVisible()
    expect(await screen.findByText('Going (1)')).toBeVisible()
    expect(within(screen.getByRole('region', { name: 'Attendees' })).getByText('Adam Admin')).toBeVisible()
    expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })

  it('refreshes the attendees after an RSVP', async () => {
    const backend = backendAs('MEMBER', {
      'PUT /api/communities/7/events/9/rsvp': () => ({ body: { ...trek, myRsvp: 'MAYBE' } }),
    })
    const user = await open('/communities/7/events/9')
    await screen.findByText('Going (1)')
    await user.click(screen.getByRole('button', { name: 'Maybe 0' }))
    await waitFor(() => expect(backend.count('GET /api/communities/7/events/9/rsvps')).toBe(2))
  })

  it('closes the answers once the event has started', async () => {
    backendAs('OWNER', { 'GET /api/communities/7/events/9': () => ({ body: past }) })
    await open('/communities/7/events/9')
    expect(await screen.findByText(/answers are closed/)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Going 1' })).toBeDisabled()
  })

  it('lets an admin delete the event after confirming', async () => {
    const backend = backendAs('ADMIN', { 'DELETE /api/communities/7/events/9': () => ({ status: 204 }) })
    const user = await open('/communities/7/events/9')
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(backend.count('DELETE /api/communities/7/events/9')).toBe(0)
    await user.click(await screen.findByRole('button', { name: 'Delete event' }))
    expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeVisible()
    expect(backend.count('DELETE /api/communities/7/events/9')).toBe(1)
  })

  it('explains that an event does not exist', async () => {
    backendAs('MEMBER', { 'GET /api/communities/7/events/5': () => ({ status: 404, body: { message: 'No' } }) })
    await open('/communities/7/events/5')
    expect(await screen.findByText('This event does not exist')).toBeVisible()
  })
})

describe('Event form', () => {
  const saveButton = () => screen.getByRole('button', { name: /Create event|Save changes/ })

  it('sends a member back to the community', async () => {
    backendAs('MEMBER')
    await open('/communities/7/events/new')
    expect(await screen.findByText('You are the member')).toBeVisible()
    expect(window.location.pathname).toBe('/communities/7')
  })

  it('checks the fields first', async () => {
    const backend = backendAs('OWNER')
    const user = await open('/communities/7/events/new')
    await user.type(await screen.findByLabelText('Date'), '2020-01-01')
    await user.type(screen.getByLabelText('Time'), '09:00')
    await user.type(screen.getByLabelText('Budget in ₹ (optional)'), '-5')
    await user.click(saveButton())
    expect(await screen.findByText('Title is required')).toBeVisible()
    expect(screen.getByText('Venue is required')).toBeVisible()
    expect(screen.getByText('Choose a date and time in the future')).toBeVisible()
    expect(screen.getByText('Enter an amount such as 1500 or 1500.50')).toBeVisible()
    expect(backend.count('POST /api/communities/7/events')).toBe(0)
  })

  it('sends the local time as world time and opens the new event', async () => {
    const backend = backendAs('ADMIN', {
      'POST /api/communities/7/events': () => ({ status: 201, body: trek }),
    })
    const user = await open('/communities/7/events/new')
    await user.type(await screen.findByLabelText('Title'), 'Sunrise trek')
    await user.type(screen.getByLabelText('Venue'), 'Hill')
    await user.type(screen.getByLabelText('Date'), '2099-01-10')
    await user.type(screen.getByLabelText('Time'), '09:00')
    await user.click(saveButton())
    expect(await screen.findByRole('heading', { name: 'Sunrise trek' })).toBeVisible()
    expect(backend.calls.find((call) => call.key === 'POST /api/communities/7/events')?.body).toEqual({
      title: 'Sunrise trek',
      description: '',
      venue: 'Hill',
      eventDate: new Date(2099, 0, 10, 9, 0).toISOString(),
      budget: null,
    })
  })

  it('fixes the text of a past event without changing its exact date', async () => {
    const backend = backendAs('OWNER', {
      'GET /api/communities/7/events/9': () => ({ body: past }),
      'PUT /api/communities/7/events/9': () => ({ body: { ...past, title: 'Fixed' } }),
    })
    const user = await open('/communities/7/events/9/edit')
    const title = await screen.findByLabelText('Title')
    expect(title).toHaveValue('Sunrise trek')
    await user.clear(title)
    await user.type(title, 'Fixed')
    await user.click(saveButton())
    await waitFor(() =>
      expect(backend.calls.find((call) => call.key.startsWith('PUT'))?.body).toMatchObject({
        title: 'Fixed',
        eventDate: past.eventDate,
        budget: 1500,
      }),
    )
  })

  it('shows a date error from the backend next to the date', async () => {
    const message = 'Choose a date and time in the future'
    backendAs('OWNER', {
      'PUT /api/communities/7/events/9': () => ({
        status: 400,
        body: { message: 'Please check your input', fieldErrors: { eventDate: message } },
      }),
    })
    const user = await open('/communities/7/events/9/edit')
    await screen.findByLabelText('Date')
    await user.click(saveButton())
    await waitFor(() => expect(screen.getByLabelText('Date')).toHaveAccessibleDescription(message))
  })
})

it('lists the upcoming events of all communities', async () => {
  backendAs('MEMBER')
  await open('/events')
  expect(await screen.findByRole('link', { name: 'Sunrise trek' })).toHaveAttribute('href', '/communities/7/events/9')
  expect(screen.getByRole('link', { name: 'Trekkers' })).toBeVisible()
  expect(screen.getByText('Maybe')).toBeVisible()
})
