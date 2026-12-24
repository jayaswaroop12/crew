import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { asha, fakeBackend } from '@/test/fake-backend'

const guest = { status: 401, body: { message: 'Log in first' } }
const loggedIn = {
  'POST /api/auth/refresh': () => ({ body: { accessToken: 't' } }),
  'GET /api/me': () => ({ body: asha }),
}

// Fresh modules for each test, so one test's login never leaks into the next.
beforeEach(() => vi.resetModules())

async function open(path: string) {
  window.history.replaceState(null, '', path)
  const { default: App } = await import('./App')
  render(<App />)
  return userEvent.setup()
}

async function fillRegister(user: ReturnType<typeof userEvent.setup>, confirm = 'practice-pass') {
  await user.type(await screen.findByLabelText('Full name'), 'Asha Rao')
  await user.type(screen.getByLabelText('Email'), 'asha@example.com')
  await user.type(screen.getByLabelText('Password'), 'practice-pass')
  await user.type(screen.getByLabelText('Confirm password'), confirm)
  await user.click(screen.getByRole('button', { name: 'Create account' }))
}

describe('Register', () => {
  it('is shown first to a visitor, who cannot open the dashboard', async () => {
    fakeBackend({ 'POST /api/auth/refresh': () => guest })
    await open('/dashboard')
    expect(await screen.findByRole('button', { name: 'Create account' })).toBeVisible()
    expect(window.location.pathname).toBe('/auth')
  })

  it('checks the form before calling the backend', async () => {
    const backend = fakeBackend({ 'POST /api/auth/refresh': () => guest })
    const user = await open('/auth')
    await user.click(await screen.findByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('Name is required')).toBeVisible()
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Email is required')
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Password must have at least 8 characters')
    expect(backend.count('POST /api/auth/register')).toBe(0)
  })

  it('refuses two different passwords', async () => {
    fakeBackend({ 'POST /api/auth/refresh': () => guest })
    const user = await open('/auth')
    await fillRegister(user, 'something-else')
    expect(await screen.findByText('Passwords do not match')).toBeVisible()
  })

  it('goes on to Login with a green message', async () => {
    fakeBackend({
      'POST /api/auth/refresh': () => guest,
      'POST /api/auth/register': () => ({ status: 201, body: asha }),
    })
    const user = await open('/auth')
    await fillRegister(user)
    expect(await screen.findByText('Registration successful. Please log in to continue.')).toBeVisible()
    expect(screen.getByLabelText('Email')).toHaveValue('asha@example.com')
    expect(screen.getByLabelText('Password')).toHaveValue('')
    expect(window.location.pathname + window.location.search).toBe('/auth?tab=login') // no email in the URL
  })

  it('shows a backend error next to its field', async () => {
    const message = 'This email is already registered'
    fakeBackend({
      'POST /api/auth/refresh': () => guest,
      'POST /api/auth/register': () => ({ status: 409, body: { message, fieldErrors: { email: message } } }),
    })
    const user = await open('/auth')
    await fillRegister(user)
    await waitFor(() => expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(message))
  })
})

describe('Login and logout', () => {
  it('returns to the page the visitor wanted', async () => {
    fakeBackend({
      'POST /api/auth/refresh': () => guest,
      'POST /api/auth/login': () => ({ body: { accessToken: 't' } }),
      'GET /api/me': () => ({ body: asha }),
    })
    const user = await open('/events')
    await user.click(await screen.findByRole('link', { name: 'Log in' }))
    await user.type(screen.getByLabelText('Email'), 'asha@example.com')
    await user.type(screen.getByLabelText('Password'), 'practice-pass{Enter}')
    expect(await screen.findByRole('heading', { name: 'Events' })).toBeVisible()
  })

  it('shows the safe error from the backend', async () => {
    fakeBackend({
      'POST /api/auth/refresh': () => guest,
      'POST /api/auth/login': () => ({ status: 401, body: { message: 'Invalid email or password' } }),
    })
    const user = await open('/auth?tab=login')
    await user.type(await screen.findByLabelText('Email'), 'asha@example.com')
    await user.type(screen.getByLabelText('Password'), 'wrong{Enter}')
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
  })

  it('sends a logged-in user from /auth to the dashboard', async () => {
    fakeBackend(loggedIn)
    await open('/auth')
    expect(await screen.findByRole('heading', { name: 'Welcome back, Asha Rao' })).toBeVisible()
    expect(window.location.pathname).toBe('/dashboard')
  })

  it('logs out and shows Login', async () => {
    fakeBackend({ ...loggedIn, 'POST /api/auth/logout': () => ({ status: 204 }) })
    const user = await open('/events')
    await user.click((await screen.findAllByRole('button', { name: 'Log out' }))[0])
    expect(await screen.findByRole('button', { name: 'Log in' })).toBeVisible()
    expect(screen.queryByText('Asha Rao')).not.toBeInTheDocument()
    expect(window.history.state?.usr?.from).toBeUndefined()
  })

  it('stays logged in and says so when logout fails', async () => {
    fakeBackend({ ...loggedIn, 'POST /api/auth/logout': () => 'offline' })
    const user = await open('/dashboard')
    await user.click((await screen.findAllByRole('button', { name: 'Log out' }))[0])
    expect(await screen.findByText('Could not log out. Please try again.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Welcome back/ })).toBeVisible()
  })
})

it('offers "Try again" when the server is down, and recovers', async () => {
  let online = false
  fakeBackend({ ...loggedIn, 'POST /api/auth/refresh': () => (online ? { body: { accessToken: 't' } } : 'offline') })
  const user = await open('/dashboard')
  expect(await screen.findByText(/Cannot reach the server/)).toBeVisible()
  online = true
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('heading', { name: /Welcome back/ })).toBeVisible()
})
