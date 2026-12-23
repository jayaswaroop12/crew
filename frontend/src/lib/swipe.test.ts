import { fireEvent } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Slide } from '@/lib/slide'
import { swipe } from '@/lib/swipe'

function setUp(options: { range?: () => [number, number]; accepts?: () => boolean } = {}) {
  const element = document.createElement('div')
  element.setPointerCapture = () => {}
  const slide = new Slide(1)
  const onEnd = vi.fn()
  const stop = swipe(element, { slide, step: () => 100, onEnd, ...options })
  /** Moves a finger from 200 to `x`. A slow finger needs a second for it. */
  function drag(x: number, slow = true) {
    const send = (type: string, clientX: number, time: number) => {
      const event = new MouseEvent(type, { clientX, button: 0, bubbles: true })
      Object.defineProperties(event, { pointerId: { value: 7 }, timeStamp: { value: time } })
      fireEvent(element, event)
    }
    send('pointerdown', 200, 0)
    send('pointermove', x, slow ? 1000 : 20)
    send('pointerup', x, slow ? 1000 : 20)
  }
  return { element, slide, onEnd, stop, drag }
}

it('follows the finger and ends at the nearest place', () => {
  const { slide, onEnd, drag } = setUp()
  drag(130)
  expect(slide.now).toBeCloseTo(1.7)
  expect(onEnd).toHaveBeenLastCalledWith(2)
  slide.jump(1)
  drag(170)
  expect(onEnd).toHaveBeenLastCalledWith(1)
})

it('goes one step after a short, quick swipe', () => {
  const { onEnd, drag } = setUp()
  drag(170, false)
  expect(onEnd).toHaveBeenLastCalledWith(2)
})

it('stays inside its range', () => {
  const { slide, onEnd, drag } = setUp({ range: () => [0, 1] })
  drag(-300)
  expect(slide.now).toBeCloseTo(1.35)
  expect(onEnd).toHaveBeenLastCalledWith(1)
})

it('leaves a tap alone, but not the click after sliding', () => {
  const { element, onEnd, drag } = setUp()
  const click = vi.fn()
  element.addEventListener('click', click)
  drag(203)
  fireEvent.click(element)
  expect(onEnd).not.toHaveBeenCalled()
  expect(click).toHaveBeenCalledOnce()
  drag(100)
  fireEvent.click(element)
  expect(click).toHaveBeenCalledOnce()
})

it('can refuse a touch, and ends completely', () => {
  const refused = setUp({ accepts: () => false })
  refused.drag(100)
  expect(refused.onEnd).not.toHaveBeenCalled()
  const ended = setUp()
  ended.stop()
  ended.drag(100)
  expect(ended.onEnd).not.toHaveBeenCalled()
})
