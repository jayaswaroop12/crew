import { act, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { SpinScene } from '@/components/spin-scene'
import { mountSpin } from '@/lib/crew-spin'

vi.mock('@/lib/crew-spin', () => ({ mountSpin: vi.fn() }))

const spin = { turnTo: vi.fn(), destroy: vi.fn() }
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

const friend = (theme: 'sage' | 'blue', step: number) => <SpinScene kind="friend" theme={theme} step={step} label="3D friend" />

beforeEach(() => {
  vi.mocked(mountSpin).mockReset().mockReturnValue(spin)
  spin.turnTo.mockReset()
  spin.destroy.mockReset()
})

it('shows nothing and does not crash in a browser without 3D', () => {
  render(friend('sage', 1))
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
  expect(mountSpin).not.toHaveBeenCalled()
})

it('starts when it comes on the screen, turns both ways and stops when the page closes', async () => {
  pretend3D()
  const page = render(friend('sage', 1))
  expect(mountSpin).not.toHaveBeenCalled()

  act(() => appear())
  expect(await screen.findByRole('img', { name: '3D friend' })).toBeInTheDocument()

  page.rerender(friend('blue', 2))
  expect(spin.turnTo).toHaveBeenLastCalledWith('blue', 1)
  page.rerender(friend('sage', 1))
  expect(spin.turnTo).toHaveBeenLastCalledWith('sage', -1)
  expect(spin.turnTo).toHaveBeenCalledTimes(2)

  page.unmount()
  expect(spin.destroy).toHaveBeenCalledOnce()
})

it('stays empty when the graphics card cannot draw it', async () => {
  pretend3D()
  vi.mocked(mountSpin).mockReturnValue(null)
  render(friend('sage', 1))
  act(() => appear())
  await vi.waitFor(() => expect(mountSpin).toHaveBeenCalled())
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
})
