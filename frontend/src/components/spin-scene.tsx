import { useEffect, useRef, useState } from 'react'
import type { Look, Spin } from '@/lib/crew-spin'
import type { Slide } from '@/lib/slide'
import { cn } from '@/lib/utils'

type Props = {
  kind: 'phones' | 'friends'
  /** Says what stands where at this moment. The scene calls it before it draws a picture. */
  look: () => Look
  /** When one of these moves, the scene moves too. Always give the same array. */
  slides: Slide[]
  /** Describes the picture for people who cannot see it. */
  label: string
  className?: string
}

/** The 3D friends or phones. An old browser without 3D shows nothing here, and the page still works. */
export function SpinScene({ kind, look, slides, label, className }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const latestLook = useRef(look)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    latestLook.current = look
  }, [look])

  useEffect(() => {
    const place = host.current
    const possible = ['WebGL2RenderingContext', 'IntersectionObserver', 'ResizeObserver', 'matchMedia'].every((name) => name in window)
    if (!place || !possible) return
    let spin: Spin | null = null
    let gone = false
    // Lazy loading: the 3D code is downloaded when this place appears on the screen for the first time
    const seen = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      seen.disconnect()
      import('@/lib/crew-spin')
        .then(({ mountSpin }) => {
          if (gone) return
          spin = mountSpin(place, { kind, look: () => latestLook.current() })
          setReady(spin !== null)
        })
        .catch(() => {}) // no 3D is not a problem: it is only decoration
    })
    seen.observe(place)
    const stopWatching = slides.map((slide) => slide.watch(() => spin?.wake()))
    // Cleanup: React runs this when the page closes. Without it the 3D would go on working unseen.
    return () => {
      gone = true
      seen.disconnect()
      for (const stop of stopWatching) stop()
      spin?.destroy()
    }
  }, [kind, slides])

  return (
    <div
      ref={host}
      role={ready ? 'img' : undefined}
      aria-label={ready ? label : undefined}
      className={cn('pointer-events-none transition-opacity duration-500', !ready && 'opacity-0', className)}
    />
  )
}
