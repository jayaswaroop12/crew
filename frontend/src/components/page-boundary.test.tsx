import { render, screen } from '@testing-library/react'
import { lazy } from 'react'
import { expect, it, vi } from 'vitest'
import { PageBoundary } from '@/components/page-boundary'

it('explains a page that cannot be downloaded, and recovers on the next page', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {}) // React also reports the error there
  const Broken = lazy(() => Promise.reject(new Error('offline')))
  const { rerender } = render(
    <PageBoundary resetKey="/events" fallback="Loading">
      <Broken />
    </PageBoundary>,
  )
  expect(await screen.findByRole('alert')).toHaveTextContent('This page could not be shown')
  expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible()

  rerender(
    <PageBoundary resetKey="/dashboard" fallback="Loading">
      <h1>Dashboard</h1>
    </PageBoundary>,
  )
  expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  expect(screen.queryByRole('alert')).toBeNull()
})
