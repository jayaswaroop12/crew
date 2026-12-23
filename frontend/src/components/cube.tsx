import { useEffect, useRef, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useAuth } from '@/auth/auth-context'
import { PhotoBefore } from '@/components/photo-before'
import { mix, smooth } from '@/lib/motion'
import type { Photo } from '@/lib/photo'

const sides = ['home', 'login', 'inside']
const TIME = 1050 // milliseconds
const PICTURES = 30

/** The movement of one side of the cube, from one angle to another. */
function turning(from: number, to: number) {
  const half = window.innerWidth / 2
  return Array.from({ length: PICTURES + 1 }, (_, i) => {
    const part = i / PICTURES
    const angle = mix(from, to, smooth(part))
    const back = half + Math.sin(Math.PI * part) * 260 // in the middle of the turn the cube is a little further away
    return {
      transform: `perspective(1700px) translateZ(${-back}px) rotateY(${angle}deg) translateZ(${half}px)`,
      filter: `brightness(${1 - (Math.abs(angle) / 90) * 0.45})`,
    }
  })
}

/**
 * The home page, the login pages and the inside of Crew are three sides of a cube. Going from one to another turns it:
 * a photo of the old side turns away while the real new page turns in.
 */
export function Cube({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const side = user ? 'inside' : pathname === '/' ? 'home' : 'login'
  const cube = useRef<HTMLDivElement>(null)
  const finish = useRef<() => void>(null)

  useEffect(() => () => finish.current?.(), [])

  function turn(photo: Photo, before: string) {
    const box = cube.current
    const page = box?.firstElementChild
    if (!box || !page || typeof page.animate !== 'function') return
    finish.current?.()

    const old = document.createElement('div')
    old.className = 'fixed inset-0 z-50 overflow-hidden bg-background text-foreground backface-hidden'
    old.dataset.theme = photo.theme
    old.append(photo.copy)
    document.body.append(old)
    old.scrollTop = photo.scroll
    box.dataset.turning = '' // see index.css

    const way = sides.indexOf(side) > sides.indexOf(before) ? 1 : -1
    const moves = [page.animate(turning(way * 90, 0), TIME), old.animate(turning(0, way * -90), TIME)]
    finish.current = () => {
      finish.current = null
      for (const move of moves) move.cancel()
      old.remove()
      delete box.dataset.turning
    }
    moves[0].onfinish = finish.current
  }

  return (
    <div ref={cube} data-cube>
      <PhotoBefore data-side id={side} onLeave={turn}>
        {children}
      </PhotoBefore>
    </div>
  )
}
