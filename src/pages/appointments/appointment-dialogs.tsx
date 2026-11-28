import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Field } from '@/components/page-header'
import { PatientPicker } from '@/components/patient-picker'
import { SimpleSelect } from '@/components/simple-select'
import { SlotPicker } from '@/components/slot-picker'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/lib/api'
import { addDays, formatDate, formatTime, fullName, todayIST } from '@/lib/format'
import type { Appointment, PatientDetail, PatientSummary } from '@/lib/types'
import { doctorOptions, useDoctors } from '@/lib/use-doctors'

function useRefreshAppointments() {
  const queryClient = useQueryClient()
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ['appointments'] })
    await queryClient.invalidateQueries({ queryKey: ['slots'] })
    await queryClient.invalidateQueries({ queryKey: ['patient'] })
  }
}

const MOBILE = /^[6-9]\d{9}$/
const cleanMobile = (v: string) => v.replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, '')

// ── Book ──

export function BookAppointmentDialog({
  open,
  onOpenChange,
  initialPatientId,
  initialDate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialPatientId?: string | null
  initialDate?: string
}) {
  const refresh = useRefreshAppointments()
  const { data: doctors } = useDoctors()
  const [mode, setMode] = useState<'registered' | 'new'>('registered')
  const [patient, setPatient] = useState<PatientSummary | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [doctorId, setDoctorId] = useState<string | null>(null)
  const [date, setDate] = useState(initialDate ?? todayIST())
  const [startTime, setStartTime] = useState<string | null>(null)
  const [type, setType] = useState<'NEW' | 'FOLLOW_UP'>('NEW')
  const [source, setSource] = useState<'PHONE' | 'WALK_IN'>('WALK_IN')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  // Prefill the patient when opened from a patient profile.
  useQuery({
    queryKey: ['patient', initialPatientId, 'prefill'],
    queryFn: async () => {
      const p = await api<PatientDetail>(`/patients/${initialPatientId}`)
      setPatient({ ...p, allergies: p.allergies.filter((a) => a.isActive && (a.severity === 'SEVERE' || a.severity === 'LIFE_THREATENING')) })
      return p
    },
    enabled: open && !!initialPatientId && !patient,
    staleTime: Infinity,
  })

  const book = useMutation({
    mutationFn: () =>
      api<Appointment>('/appointments', {
        method: 'POST',
        body: JSON.stringify({
          doctorId,
          date,
          startTime,
          type,
          source,
          reason: reason.trim() || null,
          ...(mode === 'registered' ? { patientId: patient?.id } : { bookingName: name.trim(), bookingPhone: cleanMobile(phone) }),
        }),
      }),
    onSuccess: async (a) => {
      await refresh()
      toast.success(`Booked token #${a.tokenNumber} — ${formatDate(a.date)} at ${formatTime(a.startTime)}`)
      onOpenChange(false)
      setStartTime(null)
      setReason('')
    },
    onError: (e) => {
      setError(e.message)
      void refresh()
    },
  })

  const submit = () => {
    setError(null)
    if (mode === 'registered' && !patient) return setError('Choose a patient')
    if (mode === 'new' && name.trim().length < 2) return setError('Enter the patient name')
    if (mode === 'new' && !MOBILE.test(cleanMobile(phone))) return setError('Enter a valid 10-digit mobile number')
    if (!doctorId) return setError('Choose a doctor')
    if (!startTime) return setError('Choose a time slot')
    book.mutate()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Book appointment</DialogTitle>
          <DialogDescription>For phone calls and walk-ins. Patients can also book online.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <Field label="Patient">
            <Tabs value={mode} onValueChange={(v) => setMode(v as 'registered' | 'new')}>
              <TabsList>
                <TabsTrigger value="registered">Registered patient</TabsTrigger>
                <TabsTrigger value="new">Not registered yet</TabsTrigger>
              </TabsList>
            </Tabs>
            {mode === 'registered' ? (
              <PatientPicker value={patient} onChange={setPatient} />
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Patient name" aria-label="Patient name" />
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile number" inputMode="numeric" aria-label="Mobile number" />
              </div>
            )}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Doctor">
              <SimpleSelect value={doctorId} onChange={(v) => { setDoctorId(v); setStartTime(null) }} options={doctorOptions(doctors)} placeholder="Choose doctor" />
            </Field>
            <Field label="Date" htmlFor="book-date">
              <Input id="book-date" type="date" value={date} min={todayIST()} max={addDays(todayIST(), 30)} onChange={(e) => { setDate(e.target.value); setStartTime(null) }} />
            </Field>
          </div>
          <Field label="Time">
            <SlotPicker doctorId={doctorId} date={date} value={startTime} onChange={setStartTime} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Visit type">
              <SimpleSelect value={type} onChange={(v) => setType(v as 'NEW' | 'FOLLOW_UP')} options={[{ value: 'NEW', label: 'New consultation' }, { value: 'FOLLOW_UP', label: 'Follow-up' }]} />
            </Field>
            <Field label="Booked via">
              <SimpleSelect value={source} onChange={(v) => setSource(v as 'PHONE' | 'WALK_IN')} options={[{ value: 'WALK_IN', label: 'Walk-in' }, { value: 'PHONE', label: 'Phone call' }]} />
            </Field>
          </div>
          <Field label="Reason for visit" htmlFor="book-reason">
            <Input id="book-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Fever since 2 days" />
          </Field>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={book.isPending}>
            {book.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Book appointment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Check in ──

export function CheckInDialog({ appointment, onClose }: { appointment: Appointment | null; onClose: () => void }) {
  const refresh = useRefreshAppointments()
  const navigate = useNavigate()
  const [patient, setPatient] = useState<PatientSummary | null>(null)
  const mutation = useMutation({
    mutationFn: () =>
      api(`/appointments/${appointment!.id}/check-in`, { method: 'POST', body: JSON.stringify(patient ? { patientId: patient.id } : {}) }),
    onSuccess: async () => {
      await refresh()
      toast.success('Patient checked in')
      setPatient(null)
      onClose()
    },
    onError: (e) => toast.error(e.message),
  })
  if (!appointment) return null
  const linked = !!appointment.patient

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Check in — token #{appointment.tokenNumber}</DialogTitle>
          <DialogDescription>
            {appointment.doctor.fullName} · {formatTime(appointment.startTime)}
          </DialogDescription>
        </DialogHeader>
        {linked ? (
          <p className="text-sm">
            Check in <span className="font-medium">{fullName(appointment.patient!)}</span> ({appointment.patient!.uhid})?
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-sm">
              Booked as <span className="font-medium">{appointment.bookingName}</span> ({appointment.bookingPhone}). Link a registered patient or register them now.
            </p>
            <PatientPicker value={patient} onChange={setPatient} initialQuery={appointment.bookingPhone} />
            <Button
              variant="outline"
              onClick={() =>
                navigate(`/patients/new?${new URLSearchParams({ appointmentId: appointment.id, name: appointment.bookingName, phone: appointment.bookingPhone })}`)
              }
            >
              <UserPlus /> Register as new patient
            </Button>
          </div>
        )}
        <DialogFooter>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || (!linked && !patient)}>
            {mutation.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Check in
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Complete consultation (doctor) ──

export function CompleteDialog({ appointment, onClose }: { appointment: Appointment | null; onClose: () => void }) {
  const refresh = useRefreshAppointments()
  const [form, setForm] = useState({ chiefComplaint: '', diagnosis: '', notes: '', followUpDate: '' })
  const mutation = useMutation({
    mutationFn: () =>
      api(`/appointments/${appointment!.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({
          chiefComplaint: form.chiefComplaint.trim() || null,
          diagnosis: form.diagnosis.trim() || null,
          notes: form.notes.trim() || null,
          followUpDate: form.followUpDate || null,
        }),
      }),
    onSuccess: async () => {
      await refresh()
      toast.success('Consultation completed')
      setForm({ chiefComplaint: '', diagnosis: '', notes: '', followUpDate: '' })
      onClose()
    },
    onError: (e) => toast.error(e.message),
  })
  if (!appointment) return null
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value })

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Consultation notes</DialogTitle>
          <DialogDescription>
            {appointment.patient ? `${fullName(appointment.patient)} (${appointment.patient.uhid})` : appointment.bookingName}
            {appointment.reason && ` · ${appointment.reason}`}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <Field label="Chief complaint" htmlFor="cc">
            <Input id="cc" value={form.chiefComplaint} onChange={set('chiefComplaint')} placeholder={appointment.reason ?? ''} autoFocus />
          </Field>
          <Field label="Diagnosis" htmlFor="dx">
            <Input id="dx" value={form.diagnosis} onChange={set('diagnosis')} />
          </Field>
          <Field label="Notes / advice" htmlFor="notes">
            <Textarea id="notes" rows={4} value={form.notes} onChange={set('notes')} />
          </Field>
          <Field label="Follow-up date" htmlFor="fu">
            <Input id="fu" type="date" min={todayIST(1)} value={form.followUpDate} onChange={set('followUpDate')} />
          </Field>
        </div>
        <DialogFooter>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Complete consultation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Reschedule ──

export function RescheduleDialog({ appointment, onClose }: { appointment: Appointment | null; onClose: () => void }) {
  const refresh = useRefreshAppointments()
  const [date, setDate] = useState(appointment?.date.slice(0, 10) ?? todayIST())
  const [startTime, setStartTime] = useState<string | null>(null)
  const mutation = useMutation({
    mutationFn: () => api<Appointment>(`/appointments/${appointment!.id}/reschedule`, { method: 'POST', body: JSON.stringify({ date, startTime }) }),
    onSuccess: async (a) => {
      await refresh()
      toast.success(`Moved to ${formatDate(a.date)} at ${formatTime(a.startTime)}`)
      onClose()
    },
    onError: (e) => {
      toast.error(e.message)
      void refresh()
    },
  })
  if (!appointment) return null

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Reschedule</DialogTitle>
          <DialogDescription>
            {appointment.patient ? fullName(appointment.patient) : appointment.bookingName} · {appointment.doctor.fullName} · now {formatDate(appointment.date)}{' '}
            {formatTime(appointment.startTime)}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <Field label="New date" htmlFor="rs-date">
            <Input id="rs-date" type="date" value={date} min={todayIST()} max={addDays(todayIST(), 30)} onChange={(e) => { setDate(e.target.value); setStartTime(null) }} />
          </Field>
          <SlotPicker doctorId={appointment.doctorId} date={date} value={startTime} onChange={setStartTime} />
        </div>
        <DialogFooter>
          <Button onClick={() => mutation.mutate()} disabled={!startTime || mutation.isPending}>
            {mutation.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Reschedule
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Cancel ──

export function CancelDialog({ appointment, onClose }: { appointment: Appointment | null; onClose: () => void }) {
  const refresh = useRefreshAppointments()
  const [reason, setReason] = useState('')
  const mutation = useMutation({
    mutationFn: () => api(`/appointments/${appointment!.id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }),
    onSuccess: async () => {
      await refresh()
      toast.success('Appointment cancelled')
      setReason('')
      onClose()
    },
    onError: (e) => toast.error(e.message),
  })
  if (!appointment) return null
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cancel appointment?</DialogTitle>
          <DialogDescription>
            Token #{appointment.tokenNumber} · {appointment.patient ? fullName(appointment.patient) : appointment.bookingName} · {formatTime(appointment.startTime)}. The slot becomes free again.
          </DialogDescription>
        </DialogHeader>
        <Field label="Reason" htmlFor="cancel-reason">
          <Input id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Patient called to cancel" autoFocus />
        </Field>
        <DialogFooter>
          <Button variant="destructive" onClick={() => mutation.mutate()} disabled={reason.trim().length < 2 || mutation.isPending}>
            {mutation.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Cancel appointment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
