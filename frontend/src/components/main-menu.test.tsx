import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, it } from 'vitest'
import { MainMenu } from '@/components/main-menu'

function open(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <MainMenu />
    </MemoryRouter>,
  )
}

it('leads to the five main pages', () => {
  open('/dashboard')
  const links = screen.getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')])
  expect(links).toEqual([
    ['Home', '/dashboard'],
    ['Events', '/events'],
    ['Polls', '/polls'],
    ['Bills', '/expenses'],
    ['Friends', '/community'],
  ])
  expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Home')
})

it('marks the area of a page inside a community', () => {
  open('/communities/7/polls/1')
  expect(screen.getByRole('link', { current: true })).toHaveTextContent('Polls')
})

it('marks nothing on the notifications page', () => {
  open('/notifications')
  expect(screen.getAllByRole('link', { current: false })).toHaveLength(5)
})
