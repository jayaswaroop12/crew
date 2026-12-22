/**
 * The only file that talks to the backend.
 *
 * The access token lives in this variable and nowhere else: not in localStorage and not in the URL.
 * The refresh token is in an HttpOnly cookie, which the browser sends by itself and JavaScript cannot read.
 */
const API_URL: string = import.meta.env.VITE_API_URL ?? 'http://localhost:8081'

let accessToken: string | null = null
let refreshing: Promise<boolean> | null = null
let onSessionEnded: () => void = () => {}

export type User = { id: number; name: string; email: string; emailVerified: boolean; createdAt: string }
export type RegisterInput = { name: string; email: string; password: string; confirmPassword: string }
export type LoginInput = { email: string; password: string }
export type ResetPasswordInput = { email: string; code: string; password: string; confirmPassword: string }

/** An error with a message that is safe to show. Status 0 means the server did not answer. */
export class ApiError extends Error {
  readonly status: number
  readonly fieldErrors: Record<string, string>

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

type RequestOptions = { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown; keepalive?: boolean }

async function send(path: string, { method = 'GET', body, keepalive }: RequestOptions, token?: string | null) {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  try {
    return await fetch(API_URL + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'include', // send and accept the refresh cookie
      keepalive,
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.')
  }
}

async function read<T>(response: Response): Promise<T> {
  if (response.ok) {
    return (response.status === 204 ? undefined : await response.json()) as T
  }
  const error = await response.json().catch(() => null)
  throw new ApiError(
    response.status,
    error?.message ?? 'Something went wrong. Please try again.',
    error?.fieldErrors ?? {},
  )
}

/** Lets only one tab at a time change the refresh cookie, because each refresh token works once. */
function withSessionLock<T>(work: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request('crew-session', work) : work()
}

/** Swaps the cookie for a new access token. False means "not logged in". Parallel callers share one request. */
function refreshSession(): Promise<boolean> {
  refreshing ??= withSessionLock(async () => {
    // keepalive lets the request finish if the page is reloaded, so the new cookie is not lost.
    const response = await send('/api/auth/refresh', { method: 'POST', keepalive: true })
    if (response.status === 401) {
      accessToken = null
      return false
    }
    accessToken = (await read<{ accessToken: string }>(response)).accessToken
    return true
  }).finally(() => {
    refreshing = null
  })
  return refreshing
}

/** Calls an endpoint that needs a login. If the access token has expired, renews it and tries once more. */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const usedToken = accessToken
  let response = await send(path, options, usedToken)
  if (response.status === 401) {
    // Another call may have renewed the token while this one was waiting.
    const renewed = (accessToken !== null && accessToken !== usedToken) || (await refreshSession())
    if (renewed) response = await send(path, options, accessToken)
    if (response.status === 401) {
      accessToken = null
      onSessionEnded()
    }
  }
  return read<T>(response)
}

export const authApi = {
  register: async (input: RegisterInput) =>
    read<User>(await send('/api/auth/register', { method: 'POST', body: input })),

  verifyEmail: async (body: { email: string; code: string }) =>
    read<void>(await send('/api/auth/verify-email', { method: 'POST', body })),

  resendCode: async (email: string) =>
    read<void>(await send('/api/auth/resend-code', { method: 'POST', body: { email } })),

  forgotPassword: async (email: string) =>
    read<void>(await send('/api/auth/forgot-password', { method: 'POST', body: { email } })),

  resetPassword: async (body: ResetPasswordInput) =>
    read<void>(await send('/api/auth/reset-password', { method: 'POST', body })),

  login: (input: LoginInput) =>
    withSessionLock(async () => {
      const response = await send('/api/auth/login', { method: 'POST', body: input })
      accessToken = (await read<{ accessToken: string }>(response)).accessToken
    }),

  logout: () =>
    withSessionLock(async () => {
      await read<void>(await send('/api/auth/logout', { method: 'POST' }))
      accessToken = null
    }),

  /** Who is logged in? Null means nobody. Also restores the login after a page refresh. */
  currentUser: async (): Promise<User | null> => {
    if (accessToken === null && !(await refreshSession())) return null
    return request<User>('/api/me')
  },
}

/** Forgets the access token, for example when another tab logged out. */
export function forgetAccessToken() {
  accessToken = null
}

/** Sets what happens when the login can no longer be renewed. */
export function setSessionEndedHandler(handler: () => void) {
  onSessionEnded = handler
}
