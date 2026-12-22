import { beforeEach, describe, expect, it, vi } from 'vitest'
import { asha, fakeBackend } from '@/test/fake-backend'

// A fresh copy for each test, because the token is kept in the module.
let api: typeof import('./api')
beforeEach(async () => {
  vi.resetModules()
  api = await import('./api')
})

const unauthorized = { status: 401, body: { message: 'Log in first' } }

describe('API client', () => {
  it('restores a login from the cookie and sends the token in the header only', async () => {
    const { calls } = fakeBackend({
      'POST /api/auth/refresh': () => ({ body: { accessToken: 'fresh' } }),
      'GET /api/me': ({ token }) => (token === 'fresh' ? { body: asha } : unauthorized),
    })
    expect(await api.authApi.currentUser()).toEqual(asha)
    expect(calls.map((call) => call.key)).toEqual(['POST /api/auth/refresh', 'GET /api/me'])
    expect(localStorage.length + sessionStorage.length).toBe(0)
  })

  it('says nobody is logged in when there is no valid cookie', async () => {
    fakeBackend({ 'POST /api/auth/refresh': () => unauthorized })
    expect(await api.authApi.currentUser()).toBeNull()
  })

  it('renews an expired token once, even when several calls fail together', async () => {
    const backend = fakeBackend({
      'POST /api/auth/login': () => ({ body: { accessToken: 'old' } }),
      'POST /api/auth/refresh': () => ({ body: { accessToken: 'new' } }),
      'GET /api/a': ({ token }) => (token === 'new' ? { body: 'A' } : unauthorized),
      'GET /api/b': ({ token }) => (token === 'new' ? { body: 'B' } : unauthorized),
    })
    await api.authApi.login({ email: 'a@b.co', password: 'x' })
    expect(await Promise.all([api.request('/api/a'), api.request('/api/b')])).toEqual(['A', 'B'])
    expect(backend.count('POST /api/auth/refresh')).toBe(1)
  })

  it('ends the session when the token cannot be renewed', async () => {
    fakeBackend({ 'POST /api/auth/refresh': () => unauthorized, 'GET /api/a': () => unauthorized })
    const ended = vi.fn()
    api.setSessionEndedHandler(ended)
    await expect(api.request('/api/a')).rejects.toMatchObject({ status: 401 })
    expect(ended).toHaveBeenCalledOnce()
  })

  it('does not end the session when the server is only unreachable', async () => {
    fakeBackend({ 'POST /api/auth/refresh': () => 'offline', 'GET /api/a': () => unauthorized })
    const ended = vi.fn()
    api.setSessionEndedHandler(ended)
    await expect(api.request('/api/a')).rejects.toMatchObject({ status: 0 })
    expect(ended).not.toHaveBeenCalled()
  })

  it('does not renew or end the session on 403', async () => {
    const backend = fakeBackend({ 'GET /api/a': () => ({ status: 403, body: { message: 'Not allowed' } }) })
    await expect(api.request('/api/a')).rejects.toMatchObject({ status: 403, message: 'Not allowed' })
    expect(backend.count('POST /api/auth/refresh')).toBe(0)
  })
})
