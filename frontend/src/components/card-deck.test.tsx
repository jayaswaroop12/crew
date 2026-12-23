import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { CardDeck } from '@/components/card-deck'

const cards = ['People', 'Events', 'Polls'].map((name) => ({ key: name, name, content: <button>Open {name}</button> }))
const place = (name: string) => screen.getByText(`Open ${name}`).parentElement

test('only the card in front can be used, and the arrows bring the others', async () => {
  const user = userEvent.setup()
  render(<CardDeck label="Parts" cards={cards} start={1} cardWidth="w-10" />)
  expect(place('Events')).not.toHaveAttribute('inert')
  expect(place('People')).toHaveAttribute('inert')
  expect(screen.getByText('Events, card 2 of 3')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Show Polls' }))
  expect(place('Polls')).not.toHaveAttribute('inert')
  expect(place('Events')).toHaveAttribute('inert')
  expect(screen.getByRole('button', { name: 'No card after this one' })).toHaveAttribute('aria-disabled', 'true')
})

test('the arrow keys slide too, and stop at both ends', async () => {
  const user = userEvent.setup()
  render(<CardDeck label="Parts" cards={cards} cardWidth="w-10" />)
  await user.tab() // the first arrow
  await user.keyboard('{ArrowLeft}')
  expect(screen.getByText('People, card 1 of 3')).toBeInTheDocument()
  await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}')
  expect(screen.getByText('Polls, card 3 of 3')).toBeInTheDocument()
})

test('one card alone needs no arrows', () => {
  render(<CardDeck label="Parts" cards={cards.slice(0, 1)} cardWidth="w-10" />)
  expect(screen.queryByRole('button', { name: /show|no card/i })).not.toBeInTheDocument()
})
