import { useEffect, useState } from 'react'
import { FormMessage } from '@/components/form-message'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/lib/api'

const PAUSE_SECONDS = 60 // the backend sends at most one code per minute

/** "Send a new code" with a countdown. justSent: a code was sent a moment ago, so start with the countdown. */
export function ResendCode({ send, justSent }: { send: () => Promise<void>; justSent: boolean }) {
  const [secondsLeft, setSecondsLeft] = useState(justSent ? PAUSE_SECONDS : 0)
  const [sending, setSending] = useState(false)
  const [result, setResult] = useState<{ kind: 'info' | 'error'; text: string } | null>(null)
  const waiting = secondsLeft > 0

  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => setSecondsLeft((seconds) => seconds - 1), 1000)
    return () => clearInterval(timer)
  }, [waiting])

  async function sendAgain() {
    setSending(true)
    try {
      await send()
      // The backend never says whether an account exists, so this text does not either.
      setResult({ kind: 'info', text: 'If your account needs a code, a new one is on its way. Only the newest code works.' })
      setSecondsLeft(PAUSE_SECONDS)
    } catch (error) {
      setResult({ kind: 'error', text: error instanceof ApiError ? error.message : 'Something went wrong. Please try again.' })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="grid gap-3">
      {result && <FormMessage kind={result.kind}>{result.text}</FormMessage>}
      <Button variant="outline" onClick={sendAgain} disabled={waiting || sending}>
        {waiting ? `Send a new code (${secondsLeft} s)` : 'Send a new code'}
      </Button>
    </div>
  )
}
