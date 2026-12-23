import { Toaster as Sonner } from 'sonner'

/** Shows short messages in the corner. Call toast('...') from "sonner" to add one. */
export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      mobileOffset={{ bottom: 96 }} // above the menu
      toastOptions={{
        style: {
          background: 'var(--color-cream)',
          color: 'var(--color-ink)',
          border: '2px solid var(--color-ink)',
          boxShadow: 'none',
          fontSize: 'var(--text-sm)',
          borderRadius: 'var(--radius-card)',
          fontFamily: 'var(--font-sans)',
        },
      }}
    />
  )
}
