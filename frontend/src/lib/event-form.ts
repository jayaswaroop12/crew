import { z } from 'zod'
import type { CrewEvent, EventInput } from '@/lib/crew-api'

export type EventFields = {
  title: string
  description: string
  venue: string
  date: string // 2027-01-10, as the browser's date field gives it
  time: string // 09:00
  budget: string
}

/** The browser reads a date and time without a zone in the user's own time zone. */
const toMoment = (fields: { date: string; time: string }) => new Date(`${fields.date}T${fields.time}`)

const twoDigits = (value: number) => String(value).padStart(2, '0')

/** Splits a moment in world time (UTC) into the user's local date and time. */
function toDateAndTime(iso: string) {
  const moment = new Date(iso)
  return {
    date: `${moment.getFullYear()}-${twoDigits(moment.getMonth() + 1)}-${twoDigits(moment.getDate())}`,
    time: `${twoDigits(moment.getHours())}:${twoDigits(moment.getMinutes())}`,
  }
}

export function toFields(event?: CrewEvent): EventFields {
  if (!event) return { title: '', description: '', venue: '', date: '', time: '', budget: '' }
  return {
    title: event.title,
    description: event.description ?? '',
    venue: event.venue,
    ...toDateAndTime(event.eventDate),
    budget: event.budget === null ? '' : String(event.budget),
  }
}

const keepsDate = (fields: { date: string; time: string }, event?: CrewEvent) => {
  if (!event) return false
  const old = toDateAndTime(event.eventDate)
  return fields.date === old.date && fields.time === old.time
}

/** The same limits as the backend. The text of a past event may be fixed if its date stays the same. */
export const eventSchema = (event?: CrewEvent) =>
  z
    .object({
      title: z.string().trim().min(1, 'Title is required').max(150, 'Title can have at most 150 characters'),
      description: z.string().trim().max(2000, 'Description can have at most 2000 characters'),
      venue: z.string().trim().min(1, 'Venue is required').max(200, 'Venue can have at most 200 characters'),
      date: z.string().min(1, 'Date is required'),
      time: z.string().min(1, 'Time is required'),
      budget: z
        .string()
        .trim()
        .regex(/^(\d{1,10}(\.\d{1,2})?)?$/, 'Enter an amount such as 1500 or 1500.50'),
    })
    .refine((fields) => keepsDate(fields, event) || toMoment(fields) > new Date(), {
      path: ['date'],
      message: 'Choose a date and time in the future',
      // Show this together with the other messages, not only after they are fixed.
      when: ({ value }) => {
        const fields = value as Partial<EventFields>
        return Boolean(fields.date && fields.time)
      },
    })

export function toEventInput(fields: EventFields, event?: CrewEvent): EventInput {
  return {
    title: fields.title,
    description: fields.description,
    venue: fields.venue,
    eventDate: event && keepsDate(fields, event) ? event.eventDate : toMoment(fields).toISOString(),
    budget: fields.budget === '' ? null : Number(fields.budget),
  }
}
