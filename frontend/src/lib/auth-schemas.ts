import { z } from 'zod'

// The same limits as the backend. These give fast feedback; the backend still checks everything.
export const registerSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(100, 'Name can have at most 100 characters'),
    email: z
      .string()
      .trim()
      .min(1, 'Email is required')
      .max(254, 'Email can have at most 254 characters')
      .pipe(z.email('Enter a valid email address')),
    password: z
      .string()
      .min(8, 'Password must have at least 8 characters')
      .max(72, 'Password can have at most 72 characters'),
    confirmPassword: z.string().min(1, 'Confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
    // Show this together with the other messages, not only after they are fixed.
    when: ({ value }) => {
      const data = value as { password?: string; confirmPassword?: string }
      return Boolean(data.password && data.confirmPassword)
    },
  })

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required'),
  password: z.string().min(1, 'Password is required'),
})
