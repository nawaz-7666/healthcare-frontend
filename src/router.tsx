import { createBrowserRouter } from 'react-router'
import { AppLayout } from '@/components/layout/app-layout'
import { RequireAuth } from '@/components/require-auth'
import { navItems } from '@/lib/navigation'
import { BookAppointmentPage } from '@/pages/book-appointment'
import { ComingSoonPage } from '@/pages/coming-soon'
import { DashboardPage } from '@/pages/dashboard'
import { LoginPage } from '@/pages/login'
import { NotFoundPage } from '@/pages/not-found'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/book', element: <BookAppointmentPage /> },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <DashboardPage /> },
          // Modules not built yet show a placeholder page.
          ...navItems
            .filter((item) => item.phase)
            .map((item) => ({ path: item.to, element: <ComingSoonPage title={item.label} phase={item.phase} /> })),
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
])
