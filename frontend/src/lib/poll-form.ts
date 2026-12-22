import { z } from 'zod'
import type { Poll, PollInput } from '@/lib/crew-api'
import { chooseFuture, toDateAndTime, toIso } from '@/lib/date-time'

export const MIN_OPTIONS = 2
export const MAX_OPTIONS = 10

export type PollFields = {
  question: string
  options: { label: string }[]
  choice: 'single' | 'multiple'
  names: 'named' | 'anonymous'
  date: string
  time: string
}

export function toPollFields(poll?: Poll): PollFields {
  if (!poll) {
    return { question: '', options: [{ label: '' }, { label: '' }], choice: 'single', names: 'named', date: '', time: '' }
  }
  return {
    question: poll.question,
    options: poll.options.map(({ label }) => ({ label })),
    choice: poll.multipleChoice ? 'multiple' : 'single',
    names: poll.anonymous ? 'anonymous' : 'named',
    ...toDateAndTime(poll.deadline),
  }
}

const label = z.string().trim().min(1, 'Option is required').max(100, 'Option can have at most 100 characters')

/** The same limits as the backend. */
export const pollSchema = (poll?: Poll) =>
  z
    .object({
      question: z.string().trim().min(1, 'Question is required').max(200, 'Question can have at most 200 characters'),
      options: z
        .array(z.object({ label }))
        .min(MIN_OPTIONS)
        .max(MAX_OPTIONS)
        .superRefine((options, context) => {
          const labels = options.map((option) => option.label.toLowerCase())
          labels.forEach((text, index) => {
            if (text && labels.indexOf(text) < index) {
              context.addIssue({ code: 'custom', path: [index, 'label'], message: 'Each option must be different' })
            }
          })
        }),
      choice: z.enum(['single', 'multiple']),
      names: z.enum(['named', 'anonymous']),
      date: z.string().min(1, 'Date is required'),
      time: z.string().min(1, 'Time is required'),
    })
    .refine(...chooseFuture(poll?.deadline))

/** After the first vote only the deadline may change, so everything else is sent as it was. */
export function toPollInput(fields: PollFields, poll?: Poll): PollInput {
  const deadline = toIso(fields, poll?.deadline)
  if (poll && poll.voterCount > 0) {
    const { question, multipleChoice, anonymous } = poll
    return { question, options: poll.options.map((option) => option.label), multipleChoice, anonymous, deadline }
  }
  return {
    question: fields.question,
    options: fields.options.map((option) => option.label),
    multipleChoice: fields.choice === 'multiple',
    anonymous: fields.names === 'anonymous',
    deadline,
  }
}
