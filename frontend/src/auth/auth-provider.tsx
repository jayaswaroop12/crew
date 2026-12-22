import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { AuthContext, type EndReason } from '@/auth/auth-context'
import { ErrorState, PageLoading } from '@/components/page-states'
import { authApi, forgetAccessToken, setSessionEndedHandler, type LoginInput } from '@/lib/api'

const ME = ['me']

/** Finds out who is logged in and shares it with the whole app. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [endReason, setEndReason] = useState<EndReason>(null)
  const channel = useRef<BroadcastChannel | null>(null)
  const me = useQuery({ queryKey: ME, queryFn: authApi.currentUser, staleTime: Infinity, retry: false })

  /** Removes everything the last user loaded, so the next user can never see it. */
  const forgetUserData = useCallback(() => {
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== ME[0] })
  }, [queryClient])

  const endSession = useCallback(
    (reason: EndReason) => {
      setEndReason(reason)
      forgetAccessToken()
      queryClient.setQueryData(ME, null)
      forgetUserData()
    },
    [queryClient, forgetUserData],
  )

  useEffect(() => setSessionEndedHandler(() => endSession('expired')), [endSession])

  // Keep other open tabs in step: they share the same cookie, so they must show the same user.
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return
    const tabs = new BroadcastChannel('crew-session')
    tabs.onmessage = (event: MessageEvent<'login' | 'logout'>) => {
      if (event.data === 'logout') {
        endSession('logged-out')
      } else {
        forgetAccessToken()
        forgetUserData()
        void queryClient.resetQueries({ queryKey: ME })
      }
    }
    channel.current = tabs
    return () => tabs.close()
  }, [queryClient, endSession, forgetUserData])

  async function login(input: LoginInput) {
    await authApi.login(input)
    forgetUserData()
    await queryClient.fetchQuery({ queryKey: ME, queryFn: authApi.currentUser, staleTime: 0 })
    setEndReason(null)
    channel.current?.postMessage('login')
  }

  async function logout() {
    await authApi.logout()
    endSession('logged-out')
    channel.current?.postMessage('logout')
  }

  if (me.isPending || (me.isError && me.isFetching)) return <PageLoading />
  if (me.isError) return <ErrorState message={me.error.message} onRetry={() => void me.refetch()} />

  return <AuthContext value={{ user: me.data, endReason, login, logout }}>{children}</AuthContext>
}
