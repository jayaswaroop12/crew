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
    'POST /api/auth/register': () => ({ status: 201, body: asha }),
    'POST /api/auth/login': () => ({ status: 403, body: { message: 'Please verify your email first' } }),
    'POST /api/auth/verify-email': done,
    'POST /api/auth/resend-code': done,
    'POST /api/auth/forgot-password': done,
    'POST /api/auth/reset-password': done,
    'GET /api/me': () => ({ body: asha }),
    ...extra,
  })
}

async function register(user: User) {
  await user.type(await screen.findByLabelText('Full name'), 'Asha Rao')
  await user.type(screen.getByLabelText('Email'), 'asha@example.com')
  await user.type(screen.getByLabelText('Password'), 'practice-pass')
  await user.type(screen.getByLabelText('Confirm password'), 'practice-pass{Enter}')
  await screen.findByRole('heading', { name: 'Verify your email' })
}

async function login(user: User) {
  await user.type(await screen.findByLabelText('Email'), 'asha@example.com')
  await user.type(screen.getByLabelText('Password'), 'practice-pass{Enter}')
}

const bodyOf = (calls: { key: string; body: unknown }[], key: string) => calls.find((call) => call.key === key)?.body

beforeEach(() => vi.resetModules())
afterEach(() => vi.useRealTimers())

describe('Verify email', () => {
  it('checks the code and then opens Login with a green message', async () => {
    const { calls } = backend()
    const user = await open('/auth')
    await register(user)
    expect(screen.getByLabelText('Code')).toHaveFocus()
    expect(screen.getByLabelText('Code')).toHaveAccessibleDescription(/Sent to asha@example.com/)

    await user.type(screen.getByLabelText('Code'), '123 456{Enter}')
    expect(await screen.findByText('Email verified. Please log in to continue.')).toBeVisible()
    expect(screen.getByLabelText('Email')).toHaveValue('asha@example.com')
    expect(screen.getByLabelText('Password')).toHaveValue('')
    expect(bodyOf(calls, 'POST /api/auth/verify-email')).toEqual({ email: 'asha@example.com', code: '123456' })
  })

  it('shows a wrong code next to the field, and refuses bad input without asking the backend', async () => {
    const { count } = backend({ 'POST /api/auth/verify-email': wrongCode })
    const user = await open('/auth')
    await register(user)
    await user.type(screen.getByLabelText('Code'), '12{Enter}')
    expect(await screen.findByText('Enter the 6 digits of the code')).toBeVisible()
    expect(count('POST /api/auth/verify-email')).toBe(0)
    await user.type(screen.getByLabelText('Code'), '3456{Enter}')
    await waitFor(() => expect(screen.getByLabelText('Code')).toHaveAccessibleDescription(WRONG))
  })

  it('sends a new code only after a minute', async () => {
    const { calls } = backend()
    const user = await open('/auth')
    await register(user)
    expect(screen.getByRole('button', { name: /^Send a new code \(\d+ s\)$/ })).toBeDisabled()

    // Coming from Login there is no countdown, because the last code may be old.
    await user.click(screen.getByRole('link', { name: 'Back to login' }))
    await login(user)
    expect(await screen.findByText(/Please verify your email first/)).toBeVisible()
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await user.click(screen.getByRole('button', { name: 'Send a new code' }))
    expect(await screen.findByText(/Only the newest code works/)).toBeVisible()
    expect(bodyOf(calls, 'POST /api/auth/resend-code')).toEqual({ email: 'asha@example.com' })
    expect(screen.getByRole('button', { name: /^Send a new code \(\d+ s\)$/ })).toBeDisabled()
    await act(() => vi.advanceTimersByTimeAsync(61_000))
    expect(screen.getByRole('button', { name: 'Send a new code' })).toBeEnabled()
  })

  it('says why a new code was refused', async () => {
    const message = 'Too many attempts. Please try again later.'
    backend({ 'POST /api/auth/resend-code': () => ({ status: 429, body: { message } }) })
    const user = await open('/auth?tab=login')
    await login(user)
    await user.click(await screen.findByRole('button', { name: 'Send a new code' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('button', { name: 'Send a new code' })).toBeEnabled()
  })

  it('goes to Login when opened without an email', async () => {
    backend()
    await open('/verify-email')
    expect(await screen.findByRole('button', { name: 'Log in' })).toBeVisible()
  })

  it('still opens the page the visitor wanted at the very start', async () => {
    let verified = false
    backend({
      'POST /api/auth/verify-email': () => {
        verified = true
        return { status: 204 }
      },
      'POST /api/auth/login': () => (verified ? { body: { accessToken: 't' } } : { status: 403, body: {} }),
      'GET /api/me/events': () => ({ body: [] }),
    })
    const user = await open('/events')
    await user.click(await screen.findByRole('link', { name: 'Log in' }))
    await login(user)
    await user.type(await screen.findByLabelText('Code'), '123456{Enter}')
    await screen.findByText('Email verified. Please log in to continue.')
    await user.type(screen.getByLabelText('Password'), 'practice-pass{Enter}')
    expect(await screen.findByRole('heading', { name: 'Events' })).toBeVisible()
  })
})

describe('Forgot password', () => {
  async function openStep2(user: User) {
    await user.click(await screen.findByRole('link', { name: 'Forgot password?' }))
    await screen.findByRole('heading', { name: 'Forgot your password?' }) // Login has an Email field too
    await user.type(screen.getByLabelText('Email'), 'asha@example.com{Enter}')
    await screen.findByRole('heading', { name: 'Choose a new password' })
  }

  it('changes the password in two steps', async () => {
    const { calls } = backend()
    const user = await open('/auth?tab=login')
    await openStep2(user)
    expect(screen.getByText('If asha@example.com has an account, we sent a 6-digit code to it.')).toBeVisible()
    await user.type(screen.getByLabelText('Code'), '654321')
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
})
