import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { api } from '@/lib/api'
import type { PatientSummary } from '@/lib/types'
import { emptyPatient, PatientForm } from './patient-form'

/**
 * Register a new patient. When opened from an online booking (?appointmentId=&name=&phone=),
 * the form is prefilled and the booking is linked to the new patient.
 */
export function PatientNewPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [params] = useSearchParams()
  const appointmentId = params.get('appointmentId') ?? undefined
  const [firstName = '', ...rest] = (params.get('name') ?? '').trim().split(/\s+/)

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Register patient"
        description={appointmentId ? 'Completing registration for an online booking. The booking will be linked to this patient.' : 'A UHID is created automatically.'}
      />
      <Card>
        <CardContent>
          <PatientForm
            defaultValues={{ ...emptyPatient, firstName, lastName: rest.join(' '), phone: params.get('phone') ?? '' }}
            requireConsent
            submitLabel="Register patient"
            onCancel={() => navigate(-1)}
            onSubmit={async (payload) => {
              const patient = await api<PatientSummary>('/patients', {
                method: 'POST',
                body: JSON.stringify({ ...payload, consent: true, ...(appointmentId && { appointmentId }) }),
              })
              await queryClient.invalidateQueries({ queryKey: ['patients'] })
              await queryClient.invalidateQueries({ queryKey: ['appointments'] })
              toast.success(`Registered ${patient.firstName} — UHID ${patient.uhid}`)
              navigate(appointmentId ? '/appointments' : `/patients/${patient.id}`, { replace: true })
            }}
          />
        </CardContent>
      </Card>
    </div>
  )
}
