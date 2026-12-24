import { act, screen, waitFor } from '@testing-library/react'
import type userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openApp as open } from '@/test/crew-backend'
import { asha, fakeBackend } from '@/test/fake-backend'

type User = ReturnType<typeof userEvent.setup>
const WRONG = 'This code is wrong or has expired. Check it or ask for a new one.'
const wrongCode = () => ({ status: 400, body: { message: 'Please check your input', fieldErrors: { code: WRONG } } })
const done = () => ({ status: 204 })

function backend(extra: Parameters<typeof fakeBackend>[0] = {}) {
  return fakeBackend({
    'POST /api/auth/refresh': () => ({ status: 401, body: {} }),
    'POST /api/auth/login': () => ({ body: { accessToken: 't' } }),
    'POST /api/auth/forgot-password': done,
    'POST /api/auth/reset-password': done,
    'GET /api/me': () => ({ body: asha }),
    ...extra,
  })
}

const bodyOf = (calls: { key: string; body: unknown }[], key: string) => calls.find((call) => call.key === key)?.body

beforeEach(() => vi.resetModules())
afterEach(() => vi.useRealTimers())

describe('Forgot password', () => {
  async function openStep2(user: User) {
    await screen.findByRole('heading', { name: 'Forgot your password?' }) // Login has an Email field too
    await user.type(screen.getByLabelText('Email'), 'asha@example.com{Enter}')
    await screen.findByRole('heading', { name: 'Choose a new password' })
  }

  it('changes the password in two steps', async () => {
    const { calls } = backend()
    const user = await open('/auth?tab=login')
    await user.click(await screen.findByRole('link', { name: 'Forgot password?' }))
    await openStep2(user)
    expect(screen.getByText('If asha@example.com has an account, we sent a 6-digit code to it.')).toBeVisible()
    await user.type(screen.getByLabelText('Code'), '654 321') // pasted with a space
    await user.type(screen.getByLabelText('New password'), 'better-pass')
    await user.type(screen.getByLabelText('Confirm password'), 'better-pass{Enter}')

    expect(await screen.findByText('Password changed. Please log in.')).toBeVisible()
    expect(bodyOf(calls, 'POST /api/auth/forgot-password')).toEqual({ email: 'asha@example.com' })
    expect(bodyOf(calls, 'POST /api/auth/reset-password')).toEqual({
      email: 'asha@example.com',
      code: '654321',
      password: 'better-pass',
      confirmPassword: 'better-pass',
    })
  })

  it('shows all mistakes next to their fields', async () => {
    const { count } = backend({ 'POST /api/auth/reset-password': wrongCode })
    const user = await open('/auth?tab=login')
    await user.click(await screen.findByRole('link', { name: 'Forgot password?' }))
    await openStep2(user)
    await user.type(screen.getByLabelText('New password'), 'better-pass')
    await user.type(screen.getByLabelText('Confirm password'), 'other-pass{Enter}')
    expect(await screen.findByText('Enter the 6 digits of the code')).toBeVisible()
    expect(screen.getByLabelText('Confirm password')).toHaveAccessibleDescription('Passwords do not match')
    expect(count('POST /api/auth/reset-password')).toBe(0)

    await user.type(screen.getByLabelText('Code'), '000000')
    await user.clear(screen.getByLabelText('Confirm password'))
    await user.type(screen.getByLabelText('Confirm password'), 'better-pass{Enter}')
    await waitFor(() => expect(screen.getByLabelText('Code')).toHaveAccessibleDescription(WRONG))
  })

  it('sends a new code only after a minute', async () => {
    const { count } = backend()
    const user = await open('/forgot-password')
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await openStep2(user)
    expect(screen.getByRole('button', { name: /^Send a new code \(\d+ s\)$/ })).toBeDisabled()
    await act(() => vi.advanceTimersByTimeAsync(61_000))

    await user.click(screen.getByRole('button', { name: 'Send a new code' }))
    expect(await screen.findByText(/Only the newest code works/)).toBeVisible()
    expect(count('POST /api/auth/forgot-password')).toBe(2)
    expect(screen.getByRole('button', { name: /^Send a new code \(\d+ s\)$/ })).toBeDisabled()
  })

  it('says why a new code was refused', async () => {
    const message = 'Too many attempts. Please try again later.'
    let refuse = false
    backend({ 'POST /api/auth/forgot-password': () => (refuse ? { status: 429, body: { message } } : done()) })
    const user = await open('/forgot-password')
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await openStep2(user)
    await act(() => vi.advanceTimersByTimeAsync(61_000))

    refuse = true
    await user.click(screen.getByRole('button', { name: 'Send a new code' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('button', { name: 'Send a new code' })).toBeEnabled()
  })

  it('still opens the page the visitor wanted at the very start', async () => {
    backend({ 'GET /api/me/events': () => ({ body: [] }) })
    const user = await open('/events')
    await user.click(await screen.findByRole('link', { name: 'Log in' }))
    await user.click(await screen.findByRole('link', { name: 'Forgot password?' }))
    await openStep2(user)
    await user.type(screen.getByLabelText('Code'), '123456')
    await user.type(screen.getByLabelText('New password'), 'better-pass')
    await user.type(screen.getByLabelText('Confirm password'), 'better-pass{Enter}')
    await screen.findByText('Password changed. Please log in.')
    await user.type(screen.getByLabelText('Password'), 'better-pass{Enter}')
    expect(await screen.findByRole('heading', { name: 'Events' })).toBeVisible()
  })
})
