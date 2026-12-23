import { act, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { SpinScene } from '@/components/spin-scene'
import { mountSpin } from '@/lib/crew-spin'
import { Slide } from '@/lib/slide'

vi.mock('@/lib/crew-spin', () => ({ mountSpin: vi.fn() }))

const spin = { wake: vi.fn(), destroy: vi.fn() }
const slides = [new Slide()]
let appear: () => void

/** The test browser has no 3D. This pretends that it has. */
function pretend3D() {
  vi.stubGlobal('WebGL2RenderingContext', class {})
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('ResizeObserver', class {})
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        appear = () => callback([{ isIntersecting: true }])
      }
      observe() {}
      disconnect() {}
    },
  )
}

const friends = (at: number) => (
  <SpinScene kind="friends" slides={slides} look={() => ({ at, x: 0.5, y: 0.5, size: 1 })} label="3D friend" />
)

beforeEach(() => {
  vi.mocked(mountSpin).mockReset().mockReturnValue(spin)
  spin.wake.mockReset()
  spin.destroy.mockReset()
})

it('shows nothing and does not crash in a browser without 3D', () => {
  render(friends(1))
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
  expect(mountSpin).not.toHaveBeenCalled()
})

it('starts when it comes on the screen, moves with its slides and stops when the page closes', async () => {
  pretend3D()
  const page = render(friends(1))
  expect(mountSpin).not.toHaveBeenCalled()

  act(() => appear())
  expect(await screen.findByRole('img', { name: '3D friend' })).toBeInTheDocument()
  const { look } = vi.mocked(mountSpin).mock.calls[0][1]
  expect(look().at).toBe(1)

  page.rerender(friends(2))
  expect(look().at).toBe(2) // always the newest answer, without starting again
  expect(mountSpin).toHaveBeenCalledOnce()

  slides[0].jump(3)
  expect(spin.wake).toHaveBeenCalledOnce()

  page.unmount()
  expect(spin.destroy).toHaveBeenCalledOnce()
  slides[0].jump(4)
  expect(spin.wake).toHaveBeenCalledOnce()
})

it('stays empty when the graphics card cannot draw it', async () => {
  pretend3D()
  vi.mocked(mountSpin).mockReturnValue(null)
  render(friends(1))
  act(() => appear())
  await vi.waitFor(() => expect(mountSpin).toHaveBeenCalled())
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
})
