import { X } from 'lucide-react'
import { Dialog as DialogPrimitive } from 'radix-ui'
import { useRef } from 'react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

type DialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  children: ReactNode
}

/**
 * A window above the page. Radix keeps the keyboard focus inside it, and Escape closes it.
 * After closing, the focus returns to the button that opened it, or to the page if that button is gone.
 */
export function Dialog({ open, onOpenChange, title, description, children }: DialogProps) {
  const opener = useRef<Element | null>(null)
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-ink/60" />
        <DialogPrimitive.Content
          onOpenAutoFocus={() => {
            opener.current = document.activeElement
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            const target = opener.current?.isConnected ? opener.current : document.getElementById('content')
            // Without scrolling, because a new page must open at its top
            if (target instanceof HTMLElement) target.focus({ preventScroll: true })
          }}
          className="fixed top-1/2 left-1/2 z-50 max-h-[90dvh] w-[calc(100%-32px)] max-w-md -translate-1/2 overflow-y-auto on-cream rounded-card bg-card p-5 outline-none sm:p-6"
        >
          <DialogPrimitive.Title className="pr-10 text-section">{title}</DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-1 text-sm wrap-anywhere text-muted-foreground">
            {description}
          </DialogPrimitive.Description>
          <div className="mt-5">{children}</div>
          <DialogPrimitive.Close asChild>
            <Button variant="ghost" size="icon" aria-label="Close" className="absolute top-3 right-3">
              <X />
            </Button>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
