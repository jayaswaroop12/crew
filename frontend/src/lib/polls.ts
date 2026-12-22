import { useEffect, useState } from 'react'
import type { Poll } from '@/lib/crew-api'

/** How often live results are fetched again, in milliseconds. Pages in the background do not ask. */
export const LIVE = 5000

export const isOpen = (poll: Poll, now = new Date()) => new Date(poll.deadline) > now

/** The current time, renewed every few seconds, so that a poll closes on the screen at its deadline. */
export function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), LIVE)
    return () => clearInterval(timer)
  }, [])
  return now
}

/** Percent of the people who voted, so several choices together can be more than 100. */
export const percentOf = (votes: number, voterCount: number) =>
  voterCount === 0 ? 0 : Math.round((votes / voterCount) * 100)

export const peopleVoted = (count: number) => (count === 1 ? '1 person voted' : `${count} people voted`)
