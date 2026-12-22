import { z } from 'zod'

// The same limits as the backend. These give fast feedback; the backend still checks everything.
const email = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .max(254, 'Email can have at most 254 characters')
  .pipe(z.email('Enter a valid email address'))

// People often paste "123 456", so spaces are fine.
const code = z
  .string()
  .transform((text) => text.replace(/\s/g, ''))
  .pipe(z.string().regex(/^[0-9]{6}$/, 'Enter the 6 digits of the code'))

const newPassword = {
  password: z
    .string()
    .min(8, 'Password must have at least 8 characters')
    .max(72, 'Password can have at most 72 characters'),
  confirmPassword: z.string().min(1, 'Confirm your password'),
}

type Passwords = { password?: string; confirmPassword?: string }
const samePasswords = (data: Passwords) => data.password === data.confirmPassword
const mismatch = {
  path: ['confirmPassword'],
  message: 'Passwords do not match',
  // Show this together with the other messages, not only after they are fixed.
  when: ({ value }: { value: unknown }) => {
    const data = value as Passwords
    return Boolean(data.password && data.confirmPassword)
  },
}

export const registerSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(100, 'Name can have at most 100 characters'),
    email,
    ...newPassword,
  })
  .refine(samePasswords, mismatch)

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required'),
  password: z.string().min(1, 'Password is required'),
})

export const emailSchema = z.object({ email })
export const codeSchema = z.object({ code })
export const resetPasswordSchema = z.object({ code, ...newPassword }).refine(samePasswords, mismatch)
