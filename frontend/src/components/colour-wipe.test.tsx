import { act, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ColourWipe } from '@/components/colour-wipe'

type Move = { onfinish?: () => void; cancel: () => void }
const moves: Move[] = []

function pretendMotion(reduced: boolean) {
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
  const animate = vi.fn(() => {
    const move: Move = { cancel: vi.fn() }
    moves.push(move)
    return move
  })
  Object.assign(HTMLElement.prototype, { animate })
  return animate
}

afterEach(() => {
  moves.length = 0
  Reflect.deleteProperty(HTMLElement.prototype, 'animate')
})

it('covers the page with the old colour, grows a ring and the new colour, and then disappears', () => {
  const animate = pretendMotion(false)
  const { container, rerender } = render(<ColourWipe theme="sage" />)
  const box = container.firstElementChild as HTMLElement
  expect(animate).not.toHaveBeenCalled()

  rerender(<ColourWipe theme="rose" />)
  expect(animate).toHaveBeenCalledTimes(2)
  expect(box).not.toHaveAttribute('hidden')
  expect(Array.from(box.children, (layer) => (layer as HTMLElement).dataset.theme)).toEqual(['sage', 'rose', 'rose'])

  act(() => moves[1].onfinish?.())
  expect(box).toHaveAttribute('hidden')
})

it('does nothing between two pages with the same colour', () => {
  const animate = pretendMotion(false)
  const { rerender } = render(<ColourWipe theme="sage" />)
  rerender(<ColourWipe theme="sage" />)
  expect(animate).not.toHaveBeenCalled()
})

it('does not move for people who asked for less movement', () => {
  const animate = pretendMotion(true)
  const { container, rerender } = render(<ColourWipe theme="sage" />)
  rerender(<ColourWipe theme="blue" />)
  expect(animate).not.toHaveBeenCalled()
  expect(container.firstElementChild).toHaveAttribute('hidden')
})

it('works in a browser that cannot animate', () => {
  const { container, rerender } = render(<ColourWipe theme="sage" />)
  rerender(<ColourWipe theme="blue" />)
  expect(container.firstElementChild).toHaveAttribute('hidden')
})
