import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, useState } from 'react'
import type { ReactNode } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router'
import { AuthProvider } from '@/auth/auth-provider'
import { GuestOnly, RequireAuth } from '@/auth/route-guards'
import { AuthStage } from '@/components/auth-stage'
import { Cube } from '@/components/cube'
import { OverviewLayout } from '@/components/overview-layout'
import { PageBoundary } from '@/components/page-boundary'
import { PageLoading } from '@/components/page-states'
import { PageTheme } from '@/components/page-theme'
import { ScrollToTop } from '@/components/scroll-to-top'
import { Toaster } from '@/components/ui/toaster'
import { ApiError } from '@/lib/api'

// lazy: the browser downloads a page only when someone opens it, so the first page appears sooner.
const AuthPage = lazy(() => import('@/pages/auth-page').then((file) => ({ default: file.AuthPage })))
const CommunitiesPage = lazy(() => import('@/pages/communities-page').then((file) => ({ default: file.CommunitiesPage })))
const CommunityExpensesPage = lazy(() => import('@/pages/community-expenses-page').then((file) => ({ default: file.CommunityExpensesPage })))
const CommunityLayout = lazy(() => import('@/pages/community-layout').then((file) => ({ default: file.CommunityLayout })))
const CommunityPage = lazy(() => import('@/pages/community-page').then((file) => ({ default: file.CommunityPage })))
const DashboardPage = lazy(() => import('@/pages/dashboard-page').then((file) => ({ default: file.DashboardPage })))
const EventDetailsPage = lazy(() => import('@/pages/event-details-page').then((file) => ({ default: file.EventDetailsPage })))
const EventFormPage = lazy(() => import('@/pages/event-form-page').then((file) => ({ default: file.EventFormPage })))
const ExpenseFormPage = lazy(() => import('@/pages/expense-form-page').then((file) => ({ default: file.ExpenseFormPage })))
const ExpensePage = lazy(() => import('@/pages/expense-page').then((file) => ({ default: file.ExpensePage })))
const ExpensesPage = lazy(() => import('@/pages/expenses-page').then((file) => ({ default: file.ExpensesPage })))
const EventsPage = lazy(() => import('@/pages/events-page').then((file) => ({ default: file.EventsPage })))
const ForgotPasswordPage = lazy(() => import('@/pages/forgot-password-page').then((file) => ({ default: file.ForgotPasswordPage })))
const HomePage = lazy(() => import('@/pages/home-page').then((file) => ({ default: file.HomePage })))
const JoinPage = lazy(() => import('@/pages/join-page').then((file) => ({ default: file.JoinPage })))
const MembersPage = lazy(() => import('@/pages/members-page').then((file) => ({ default: file.MembersPage })))
const NotificationsPage = lazy(() => import('@/pages/notifications-page').then((file) => ({ default: file.NotificationsPage })))
const PollFormPage = lazy(() => import('@/pages/poll-form-page').then((file) => ({ default: file.PollFormPage })))
const PollPage = lazy(() => import('@/pages/poll-page').then((file) => ({ default: file.PollPage })))
const PollsPage = lazy(() => import('@/pages/polls-page').then((file) => ({ default: file.PollsPage })))
const VerifyEmailPage = lazy(() => import('@/pages/verify-email-page').then((file) => ({ default: file.VerifyEmailPage })))
const NotFoundPage = lazy(() => import('@/pages/not-found-page').then((file) => ({ default: file.NotFoundPage })))

/** Tries once more after a connection or server problem. Asking again does not help with a 403 or 404. */
const retry = (failures: number, error: Error) =>
  failures < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500)

/** For pages without the top bar. AppShell has its own boundary, so that the top bar stays visible. */
function Pages({ children }: { children: ReactNode }) {
  return (
    <PageBoundary resetKey={useLocation().pathname} fallback={<PageLoading />}>
      {children}
    </PageBoundary>
  )
}

function App() {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry } } }))
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <PageTheme />
          <ScrollToTop />
          <Cube>
            <Pages>
              <Routes>
                <Route element={<GuestOnly />}>
                  <Route path="/" element={<HomePage />} />
                  <Route element={<AuthStage />}>
                    <Route path="/auth" element={<AuthPage />} />
                    <Route path="/verify-email" element={<VerifyEmailPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  </Route>
                </Route>
                <Route element={<RequireAuth />}>
                  <Route element={<OverviewLayout />}>
                    <Route path="/dashboard" element={<DashboardPage />} />
                    <Route path="/events" element={<EventsPage />} />
                    <Route path="/polls" element={<PollsPage />} />
                    <Route path="/expenses" element={<ExpensesPage />} />
                    <Route path="/community" element={<CommunitiesPage />} />
                    <Route path="/communities/:id" element={<CommunityLayout />}>
                      <Route index element={<CommunityPage />} />
                    </Route>
                  </Route>
                  <Route path="/communities/:id" element={<CommunityLayout />}>
                    <Route path="members" element={<MembersPage />} />
                    <Route path="events/new" element={<EventFormPage mode="create" />} />
                    <Route path="events/:eventId" element={<EventDetailsPage />} />
                    <Route path="events/:eventId/edit" element={<EventFormPage mode="edit" />} />
                    <Route path="polls/new" element={<PollFormPage mode="create" />} />
                    <Route path="polls/:pollId" element={<PollPage />} />
                    <Route path="polls/:pollId/edit" element={<PollFormPage mode="edit" />} />
                    <Route path="expenses" element={<CommunityExpensesPage />} />
                    <Route path="expenses/new" element={<ExpenseFormPage mode="create" />} />
                    <Route path="expenses/:expenseId" element={<ExpensePage />} />
                    <Route path="expenses/:expenseId/edit" element={<ExpenseFormPage mode="edit" />} />
                  </Route>
                  <Route path="/join/:code" element={<JoinPage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                </Route>
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Pages>
          </Cube>
        </BrowserRouter>
      </AuthProvider>
      <Toaster />
    </QueryClientProvider>
  )
}

export default App
