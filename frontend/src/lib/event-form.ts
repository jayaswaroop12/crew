import { z } from 'zod'
import type { CrewEvent, EventInput } from '@/lib/crew-api'
import { chooseFuture, toDateAndTime, toIso } from '@/lib/date-time'

export type EventFields = {
  title: string
  description: string
  venue: string
  date: string // 2027-01-10, as the browser's date field gives it
  time: string // 09:00
  budget: string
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
    .refine(...chooseFuture(event?.eventDate))

export function toEventInput(fields: EventFields, event?: CrewEvent): EventInput {
  return {
    title: fields.title,
    description: fields.description,
    venue: fields.venue,
    eventDate: toIso(fields, event?.eventDate),
    budget: fields.budget === '' ? null : Number(fields.budget),
  }
}
