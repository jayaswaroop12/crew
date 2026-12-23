import { expect, it, vi } from 'vitest'
import { wrap } from '@/lib/motion'
import { Slide } from '@/lib/slide'

/** The test browser asks for no movement at all. This allows it, and gives out the pictures one by one. */
function allowMotion() {
  let next: FrameRequestCallback | null = null
  let time = 1000
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('cancelAnimationFrame', () => (next = null))
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    next = callback
    return 1
  })
  return (pictures: number) => {
    for (let i = 0; i < pictures && next; i++) {
      const draw: FrameRequestCallback = next
      next = null
      draw((time += 16))
    }
    return next !== null // still moving?
  }
}

it('slides softly to its goal, tells its watchers, and then stops', () => {
  const play = allowMotion()
  const slide = new Slide()
  const seen: number[] = []
  slide.watch(() => seen.push(slide.now))
  slide.to(2)
  expect(play(10)).toBe(true)
  expect(slide.now).toBeGreaterThan(0)
  expect(slide.now).toBeLessThan(2)
  expect(play(200)).toBe(false)
  expect(slide.now).toBe(2)
  expect(seen[0]).toBe(0)
  expect(seen.at(-1)).toBe(2)
  expect(Math.max(...seen)).toBeLessThan(2.05) // it does not swing far over its goal
})

it('jumps for people who asked for less movement', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const slide = new Slide()
  slide.to(3)
  expect(slide.now).toBe(3)
})

it('stops telling someone who no longer watches', () => {
  const slide = new Slide()
  const watcher = vi.fn()
  const stop = slide.watch(watcher)
  stop()
  slide.jump(1)
  expect(watcher).toHaveBeenCalledOnce()
})

it('knows the shortest way in a circle', () => {
  expect(wrap(4, 5)).toBe(-1) // from Home back to Friends
  expect(wrap(-4, 5)).toBe(1) // from Friends on to Home
  expect(wrap(2, 5)).toBe(2)
})
