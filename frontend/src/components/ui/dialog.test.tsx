import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { Dialog } from '@/components/ui/dialog'

/** A page with a window. "Finish" closes it and replaces the page, like creating a community does. */
function Page() {
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)
  return (
    <main id="content" tabIndex={-1}>
      {done ? <h1>New page</h1> : <button onClick={() => setOpen(true)}>Open</button>}
      <Dialog open={open} onOpenChange={setOpen} title="Create" description="Give it a name">
        <button onClick={() => (setDone(true), setOpen(false))}>Finish</button>
      </Dialog>
    </main>
  )
}

test('after closing, the focus goes to the new page without scrolling it', async () => {
  const user = userEvent.setup()
  render(<Page />)
  await user.click(screen.getByRole('button', { name: 'Open' }))
  const focus = vi.spyOn(screen.getByRole('main', { hidden: true }), 'focus')
  await user.click(screen.getByRole('button', { name: 'Finish' }))
  expect(await screen.findByRole('heading', { name: 'New page' })).toBeVisible()
  expect(screen.getByRole('main')).toHaveFocus()
  expect(focus).toHaveBeenCalledWith({ preventScroll: true })
})

test('Escape closes the window and returns the focus to its button', async () => {
  const user = userEvent.setup()
  render(<Page />)
  await user.click(screen.getByRole('button', { name: 'Open' }))
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Open' })).toHaveFocus()
})
