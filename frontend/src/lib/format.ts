import type { Role, RsvpStatus } from '@/lib/crew-api'

// Dates arrive in world time (UTC). The browser shows them in the user's own time zone.
const month = new Intl.DateTimeFormat('en-IN', { month: 'short' })
const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric' })
const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' })
const dateTime = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})
// ₹500 without paise, but ₹33.50 and not ₹33.5
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', trailingZeroDisplay: 'stripIfInteger' })

export const formatMonth = (iso: string) => month.format(new Date(iso))
export const formatDay = (iso: string) => day.format(new Date(iso))
export const formatDate = (iso: string) => date.format(new Date(iso))
export const formatTime = (iso: string) => time.format(new Date(iso))
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso))
export const formatMoney = (amount: number) => rupees.format(amount)

/** An event that has started can no longer be answered. */
export const hasStarted = (iso: string) => new Date(iso) <= new Date()

/** plural(1, 'member') is "1 member"; plural(3, 'member') is "3 members". */
export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

export const roleNames: Record<Role, string> = { OWNER: 'Owner', ADMIN: 'Admin', MEMBER: 'Member' }
export const rsvpNames: Record<RsvpStatus, string> = { GOING: 'Going', MAYBE: 'Maybe', NOT_GOING: "Can't go" }
