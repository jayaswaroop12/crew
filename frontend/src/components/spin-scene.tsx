import { useEffect, useRef, useState, type RefObject } from 'react'
import type { Spin } from '@/lib/crew-spin'
import type { Theme } from '@/lib/themes'
import { cn } from '@/lib/utils'

type Props = {
  kind: 'phone' | 'friend'
  theme: Theme
  /** A new number means one full turn: forwards when it is higher than before, backwards when it is lower. */
  step?: number
  /** Describes the picture for people who cannot see it. */
  label: string
  /** The object leans towards the pointer inside this element. */
  area?: RefObject<HTMLElement | null>
  className?: string
}

/** The spinning 3D friend or phone. An old browser without 3D shows nothing here, and the page still works. */
export function SpinScene({ kind, theme, step = 0, label, area, className }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const spin = useRef<Spin>(null)
  const current = useRef({ theme, step })
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const place = host.current
    const possible = ['WebGL2RenderingContext', 'IntersectionObserver', 'ResizeObserver', 'matchMedia'].every((name) => name in window)
    if (!place || !possible) return
    let gone = false
    // Lazy loading: the 3D code is downloaded when this place appears on the screen for the first time
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      seen.disconnect()
      import('@/lib/crew-spin')
        .then(({ mountSpin }) => {
          if (gone) return
          spin.current = mountSpin(place, { kind, theme: current.current.theme, area: area?.current })
          setReady(spin.current !== null)
        })
        .catch(() => {}) // no 3D is not a problem: it is only decoration
    })
    seen.observe(place)
    // Cleanup: React runs this when the page closes. Without it the 3D would go on working unseen.
    return () => {
      gone = true
      seen.disconnect()
      spin.current?.destroy()
      spin.current = null
    }
  }, [kind, area])

  useEffect(() => {
    const before = current.current
    current.current = { theme, step }
    if (before.step !== step) spin.current?.turnTo(theme, step > before.step ? 1 : -1)
  }, [theme, step])

  return (
    <div
      ref={host}
      role={ready ? 'img' : undefined}
      aria-label={ready ? label : undefined}
      className={cn('relative transition-opacity duration-500', !ready && 'opacity-0', className)}
    />
  )
}
