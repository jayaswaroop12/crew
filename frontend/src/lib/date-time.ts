// Date and time fields of forms. The browser gives 2027-01-10 and 09:00, without a time zone.
export type DateAndTime = { date: string; time: string }

const twoDigits = (value: number) => String(value).padStart(2, '0')

/** Splits a moment in world time (UTC) into the user's local date and time. */
export function toDateAndTime(iso: string): DateAndTime {
  const moment = new Date(iso)
  return {
    date: `${moment.getFullYear()}-${twoDigits(moment.getMonth() + 1)}-${twoDigits(moment.getDate())}`,
    time: `${twoDigits(moment.getHours())}:${twoDigits(moment.getMinutes())}`,
  }
}

/** Today in the user's time zone, for example 2027-01-10. */
export const today = () => toDateAndTime(new Date().toISOString()).date

/** The browser reads a date and time without a zone in the user's own time zone. */
const toMoment = (fields: DateAndTime) => new Date(`${fields.date}T${fields.time}`)

const isUnchanged = (fields: DateAndTime, before?: string) => {
  if (!before) return false
  const old = toDateAndTime(before)
  return fields.date === old.date && fields.time === old.time
}

/** Back to world time. An unchanged moment keeps its exact seconds. */
export const toIso = (fields: DateAndTime, before?: string) =>
  before && isUnchanged(fields, before) ? before : toMoment(fields).toISOString()

type FutureRule = { path: string[]; message: string; when: (payload: { value: unknown }) => boolean }

/** A Zod rule: the moment must be in the future, unless it is the one that was saved before. */
export const chooseFuture = (before?: string): [(fields: DateAndTime) => boolean, FutureRule] => [
  (fields) => isUnchanged(fields, before) || toMoment(fields) > new Date(),
  {
    path: ['date'],
    message: 'Choose a date and time in the future',
    // Show this together with the other messages, not only after they are fixed.
    when: ({ value }) => {
      const fields = value as Partial<DateAndTime>
      return Boolean(fields.date && fields.time)
    },
  },
]
