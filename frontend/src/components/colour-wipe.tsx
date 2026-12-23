import { useLayoutEffect, useRef } from 'react'
import { reducedMotion } from '@/lib/motion'
import type { Theme } from '@/lib/themes'

const GROW = { duration: 1050, easing: 'cubic-bezier(.6,.02,.3,1)', fill: 'both' } as const

/**
 * The circle that spreads over the page when its theme changes: first a darker ring, then the new colour.
 * It lies behind the page. Between two pages with the same colour nothing happens.
 */
export function ColourWipe({ theme }: { theme: Theme }) {
  const box = useRef<HTMLDivElement>(null)
  const shown = useRef(theme)

  useLayoutEffect(() => {
    const before = shown.current
    shown.current = theme
    const layers = box.current
    if (!layers || before === theme || reducedMotion() || typeof layers.animate !== 'function') return

    // The page already has the new colour. The old one covers it until the circle is complete.
    const [old, ring, fresh] = Array.from(layers.children) as HTMLElement[]
    old.dataset.theme = before
    ring.dataset.theme = fresh.dataset.theme = theme
    layers.hidden = false
    const middle = window.innerWidth >= 1024 ? '30% 55%' : '50% 25%' // where the 3D friend stands
    // clip-path cuts a shape out of an element: here a circle that grows from nothing to more than the page
    const circle = [{ clipPath: `circle(0% at ${middle})` }, { clipPath: `circle(125% at ${middle})` }]
    const moves = [ring.animate(circle, { ...GROW, delay: 120 }), fresh.animate(circle, { ...GROW, delay: 310 })]
    moves[1].onfinish = finish

    function finish() {
      if (layers) layers.hidden = true
      for (const move of moves) move.cancel()
    }
    return finish
  }, [theme])

  return (
    <div ref={box} hidden aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
      <div className="absolute inset-0 bg-background" />
      <div className="absolute inset-0 bg-shade" />
      <div className="absolute inset-0 bg-background" />
    </div>
  )
}
