import { Toaster as Sonner } from 'sonner'

/** Shows short messages in the corner. Call toast('...') from "sonner" to add one. */
export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      toastOptions={{
        style: {
          background: 'var(--color-card)',
          color: 'var(--color-foreground)',
          borderColor: 'var(--color-border)',
          borderRadius: 'var(--radius-card)',
          fontFamily: 'var(--font-sans)',
        },
      }}
    />
  )
}
