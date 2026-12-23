import { act, fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { fakeBackend } from '@/test/fake-backend'
import { openApp } from '@/test/crew-backend'

const SLIDE = 800 // pixels: the test browser has no real sizes

beforeEach(() => {
  vi.resetModules()
  fakeBackend({ 'POST /api/auth/refresh': () => ({ status: 401 }) })
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(SLIDE * 6)
  vi.stubGlobal('scrollTo', ({ top }: ScrollToOptions) => {
    vi.stubGlobal('scrollY', top)
    fireEvent.scroll(window)
  })
  vi.stubGlobal('scrollY', 0)
})

const theme = () => screen.getByRole('main').dataset.theme
const slide = () => window.scrollY / SLIDE

it('leads visitors to Register and Log in', async () => {
  await openApp('/')
  expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Plans, polls, bills, friends. One Crew.')
  expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/auth?tab=login')
  for (const link of screen.getAllByRole('link', { name: 'Join Crew' })) expect(link).toHaveAttribute('href', '/auth')
})

it('slides with the pills and the "next" button, and takes the colour of each slide', async () => {
  const user = await openApp('/')
  const pills = within(await screen.findByRole('group', { name: 'Choose a feature' }))
  expect(theme()).toBe('sage')
  await user.click(pills.getByRole('button', { name: 'Polls' }))
  expect(theme()).toBe('blue')
  expect(pills.getByRole('button', { name: 'Polls' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(screen.getByRole('button', { name: 'Next slide' }))
  expect(theme()).toBe('olive')
  await user.click(screen.getByRole('button', { name: 'Crew, back to the first slide' }))
  expect(slide()).toBe(0)
})

it('slides with the arrow keys, but leaves the "back" shortcut of the browser alone', async () => {
  const user = await openApp('/')
  await screen.findByRole('group', { name: 'Choose a feature' })
  await user.keyboard('{ArrowLeft}')
  expect(slide()).toBe(0) // there is nothing before the first slide
  await user.keyboard('{ArrowRight}{ArrowRight}')
  expect(slide()).toBe(2)
  await user.keyboard('{Alt>}{ArrowLeft}{/Alt}')
  expect(slide()).toBe(2)
})

it('brings the last slide in when the keyboard reaches its button', async () => {
  await openApp('/')
  const last = (await screen.findAllByRole('link', { name: 'Join Crew' }))[1]
  act(() => last.focus())
  expect(slide()).toBe(5)
})
