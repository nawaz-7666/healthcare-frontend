import { Loader2 } from 'lucide-react'
import { createBrowserRouter } from 'react-router'
import { AppLayout } from '@/components/layout/app-layout'
import { RequireAuth } from '@/components/require-auth'
import { RouteError } from '@/components/route-error'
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
    // Friendly page (and an error report) instead of a blank screen when something crashes.
    errorElement: <RouteError />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/book', lazy: async () => ({ Component: (await import('@/pages/book-appointment')).BookAppointmentPage }) },
      {
        element: <RequireAuth />,
        children: [
          // Printable pages: no app chrome.
          { path: 'print/bill/:id', lazy: async () => ({ Component: (await import('@/pages/print/print-pages')).PrintBillPage }) },
          { path: 'print/prescription/:id', lazy: async () => ({ Component: (await import('@/pages/print/print-pages')).PrintPrescriptionPage }) },
          { path: 'print/lab/:id', lazy: async () => ({ Component: (await import('@/pages/print/print-pages')).PrintLabReportPage }) },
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
              { path: 'admissions', lazy: async () => ({ Component: (await import('@/pages/admissions/admissions-page')).AdmissionsPage }) },
              { path: 'admissions/:id', lazy: async () => ({ Component: (await import('@/pages/admissions/admission-detail')).AdmissionDetailPage }) },
              { path: 'lab', lazy: async () => ({ Component: (await import('@/pages/lab/lab-page')).LabPage }) },
              { path: 'billing', lazy: async () => ({ Component: (await import('@/pages/billing/billing-page')).BillingPage }) },
              { path: 'billing/:id', lazy: async () => ({ Component: (await import('@/pages/billing/bill-detail')).BillDetailPage }) },
              { path: 'pharmacy', lazy: async () => ({ Component: (await import('@/pages/pharmacy/pharmacy-page')).PharmacyPage }) },
              { path: 'settings', lazy: async () => ({ Component: (await import('@/pages/settings/settings-page')).SettingsPage }) },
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
