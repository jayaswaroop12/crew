import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from '@/auth/auth-provider'
import { GuestOnly, RequireAuth } from '@/auth/route-guards'
import { Toaster } from '@/components/ui/toaster'
import { AuthPage } from '@/pages/auth-page'
import { ComingSoonPage } from '@/pages/coming-soon-page'
import { DashboardPage } from '@/pages/dashboard-page'
import { NotFoundPage } from '@/pages/not-found-page'

function App() {
  const [queryClient] = useState(() => new QueryClient())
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
              <Route path="/community" element={<ComingSoonPage title="Community" />} />
              <Route path="/events" element={<ComingSoonPage title="Events" />} />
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
