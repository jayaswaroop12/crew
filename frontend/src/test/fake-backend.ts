import { vi } from 'vitest'

type Reply = { status?: number; body?: unknown } | 'offline'
type Handler = (request: { body: unknown; token: string | null; search: URLSearchParams }) => Reply | Promise<Reply>

/** Replaces the network. Keys look like "POST /api/auth/login"; unknown calls answer 404. */
export function fakeBackend(handlers: Record<string, Handler>) {
  const calls: { key: string; token: string | null; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const { pathname, searchParams } = new URL(url)
      const key = `${init.method ?? 'GET'} ${pathname}`
      const token = (init.headers as Record<string, string>)?.Authorization?.replace('Bearer ', '') ?? null
      const body = init.body ? JSON.parse(init.body as string) : undefined
      calls.push({ key, token, body })
      const reply = await (handlers[key]?.({ body, token, search: searchParams }) ?? { status: 404, body: { message: `No fake for ${key}` } })
      if (reply === 'offline') throw new TypeError('Failed to fetch')
      const status = reply.status ?? 200
      return new Response(status === 204 ? null : JSON.stringify(reply.body ?? {}), { status })
    }),
  )
  return { calls, count: (key: string) => calls.filter((call) => call.key === key).length }
}

export const asha = { id: 1, name: 'Asha Rao', email: 'asha@example.com', emailVerified: false, createdAt: '2026-12-22T00:00:00Z' }
