import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from '@/auth/auth-provider'
import { GuestOnly, RequireAuth } from '@/auth/route-guards'
import { Toaster } from '@/components/ui/toaster'
import { AuthPage } from '@/pages/auth-page'
import { ApiError } from '@/lib/api'
import { ComingSoonPage } from '@/pages/coming-soon-page'
import { CommunitiesPage } from '@/pages/communities-page'
import { CommunityLayout } from '@/pages/community-layout'
import { CommunityPage } from '@/pages/community-page'
import { DashboardPage } from '@/pages/dashboard-page'
import { EventDetailsPage } from '@/pages/event-details-page'
import { EventFormPage } from '@/pages/event-form-page'
import { EventsPage } from '@/pages/events-page'
import { JoinPage } from '@/pages/join-page'
import { MembersPage } from '@/pages/members-page'
import { NotFoundPage } from '@/pages/not-found-page'

/** Tries once more after a connection or server problem. Asking again does not help with a 403 or 404. */
const retry = (failures: number, error: Error) =>
  failures < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500)

function App() {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry } } }))
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route element={<GuestOnly />}>
              <Route path="/auth" element={<AuthPage />} />
            </Route>
            <Route element={<RequireAuth />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/community" element={<CommunitiesPage />} />
              <Route path="/communities/:id" element={<CommunityLayout />}>
                <Route index element={<CommunityPage />} />
                <Route path="members" element={<MembersPage />} />
                <Route path="events/new" element={<EventFormPage mode="create" />} />
                <Route path="events/:eventId" element={<EventDetailsPage />} />
                <Route path="events/:eventId/edit" element={<EventFormPage mode="edit" />} />
              </Route>
              <Route path="/join/:code" element={<JoinPage />} />
              <Route path="/events" element={<EventsPage />} />
              <Route path="/polls" element={<ComingSoonPage title="Polls" />} />
              <Route path="/expenses" element={<ComingSoonPage title="Expenses" />} />
              <Route path="/notifications" element={<ComingSoonPage title="Notifications" />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
      <Toaster />
    </QueryClientProvider>
  )
}

export default App
