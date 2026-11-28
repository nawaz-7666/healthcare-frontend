import { Loader2 } from 'lucide-react'
import { createBrowserRouter } from 'react-router'
import { AppLayout } from '@/components/layout/app-layout'
import { RequireAuth } from '@/components/require-auth'
import { navItems } from '@/lib/navigation'
import { ComingSoonPage } from '@/pages/coming-soon'
import { DashboardPage } from '@/pages/dashboard'
import { LoginPage } from '@/pages/login'
import { NotFoundPage } from '@/pages/not-found'

function PageLoading() {
  return (
    <div className="flex min-h-svh items-center justify-center text-sm text-muted-foreground">
      <Loader2 className="mr-2 size-4 animate-spin" aria-hidden /> Loading…
    </div>
  )
}

// Pages are loaded on demand so the first screen downloads less.
export const router = createBrowserRouter([
  {
    // Shown while the first page's code downloads.
    HydrateFallback: PageLoading,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/book', lazy: async () => ({ Component: (await import('@/pages/book-appointment')).BookAppointmentPage }) },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { index: true, element: <DashboardPage /> },
              { path: 'change-password', lazy: async () => ({ Component: (await import('@/pages/change-password')).ChangePasswordPage }) },
              { path: 'patients', lazy: async () => ({ Component: (await import('@/pages/patients/patients-list')).PatientsListPage }) },
              { path: 'patients/new', lazy: async () => ({ Component: (await import('@/pages/patients/patient-new')).PatientNewPage }) },
              { path: 'patients/:id', lazy: async () => ({ Component: (await import('@/pages/patients/patient-detail')).PatientDetailPage }) },
              { path: 'appointments', lazy: async () => ({ Component: (await import('@/pages/appointments/appointments-page')).AppointmentsPage }) },
              { path: 'doctors', lazy: async () => ({ Component: (await import('@/pages/doctors/doctors-page')).DoctorsPage }) },
              { path: 'staff', lazy: async () => ({ Component: (await import('@/pages/staff/staff-page')).StaffPage }) },
              // Modules not built yet show a placeholder page.
              ...navItems
                .filter((item) => item.phase)
                .map((item) => ({ path: item.to, element: <ComingSoonPage title={item.label} phase={item.phase} /> })),
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
])
