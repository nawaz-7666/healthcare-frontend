import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Field } from '@/components/page-header'
import { SimpleSelect } from '@/components/simple-select'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/lib/api'
import { dayNames, formatDate, todayIST } from '@/lib/format'
import type { Doctor, ScheduleSession, Specialty } from '@/lib/types'

function useRefreshDoctors() {
  const queryClient = useQueryClient()
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ['doctors'] })
    await queryClient.invalidateQueries({ queryKey: ['doctor'] })
    await queryClient.invalidateQueries({ queryKey: ['slots'] })
  }
}

const rupeesToPaise = (v: string) => Math.round(Number(v) * 100)
const paiseToRupees = (v: number | null | undefined) => (v == null ? '' : String(v / 100))
const isMoney = (v: string) => v.trim() !== '' && !Number.isNaN(Number(v)) && Number(v) >= 0 && Number(v) <= 1_000_000

// ── Add / edit doctor profile (admin) ──

export function DoctorProfileDialog({ doctor, open, onClose }: { doctor?: Doctor; open: boolean; onClose: () => void }) {
  const refresh = useRefreshDoctors()
  const { data: specialties } = useQuery({ queryKey: ['specialties'], queryFn: () => api<Specialty[]>('/specialties'), staleTime: Infinity })
  const [f, setF] = useState({
    fullName: doctor?.fullName ?? 'Dr. ',
    specialtyId: doctor?.specialty.id ?? '',
    type: doctor?.type ?? 'IN_HOUSE',
    qualification: doctor?.qualification ?? '',
    registrationNumber: doctor?.registrationNumber ?? '',
    phone: doctor?.phone ?? '',
    email: doctor?.email ?? '',
    consultationFee: paiseToRupees(doctor?.consultationFee),
    followUpFee: paiseToRupees(doctor?.followUpFee),
    ipVisitFee: paiseToRupees(doctor?.ipVisitFee),
    slotDurationMinutes: String(doctor?.slotDurationMinutes ?? 15),
    bio: doctor?.bio ?? '',
    isActive: doctor?.isActive ?? true,
  })
  const [error, setError] = useState<string | null>(null)
  const set = (key: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [key]: e.target.value })

  const save = useMutation({
    mutationFn: () => {
      const body = {
        fullName: f.fullName.trim(),
        specialtyId: f.specialtyId,
        type: f.type,
        qualification: f.qualification.trim() || null,
        registrationNumber: f.registrationNumber.trim() || null,
        phone: f.phone.trim() || null,
        email: f.email.trim() || null,
        consultationFee: rupeesToPaise(f.consultationFee),
        followUpFee: f.followUpFee.trim() ? rupeesToPaise(f.followUpFee) : null,
        ipVisitFee: rupeesToPaise(f.ipVisitFee),
        slotDurationMinutes: Number(f.slotDurationMinutes),
        bio: f.bio.trim() || null,
        ...(doctor && { isActive: f.isActive }),
      }
      return doctor
        ? api<Doctor>(`/doctors/${doctor.id}`, { method: 'PATCH', body: JSON.stringify(body) })
        : api<Doctor>('/doctors', { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: async (d) => {
      await refresh()
      toast.success(doctor ? 'Doctor updated' : `${d.fullName} added. Set their weekly schedule next.`)
      onClose()
    },
    onError: (e) => setError(e.message),
  })

  const submit = () => {
    setError(null)
    if (f.fullName.trim().length < 2) return setError('Enter the doctor name')
    if (!f.specialtyId) return setError('Choose a specialty')
    if (!isMoney(f.consultationFee) || !isMoney(f.ipVisitFee)) return setError('Enter valid fees in rupees')
    if (f.followUpFee.trim() && !isMoney(f.followUpFee)) return setError('Enter a valid follow-up fee')
    const slot = Number(f.slotDurationMinutes)
    if (!Number.isInteger(slot) || slot < 5 || slot > 120) return setError('Slot length must be 5–120 minutes')
    save.mutate()
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{doctor ? `Edit ${doctor.fullName}` : 'Add doctor'}</DialogTitle>
          <DialogDescription>Fees are in rupees. Changing a fee does not change bills already made.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name *" htmlFor="d-name">
            <Input id="d-name" value={f.fullName} onChange={set('fullName')} />
          </Field>
          <Field label="Specialty *">
            <SimpleSelect value={f.specialtyId || null} onChange={(v) => setF({ ...f, specialtyId: v })} options={(specialties ?? []).map((s) => ({ value: s.id, label: s.name }))} />
          </Field>
          <Field label="Type">
            <SimpleSelect value={f.type} onChange={(v) => setF({ ...f, type: v as Doctor['type'] })} options={[{ value: 'IN_HOUSE', label: 'In-house' }, { value: 'VISITING', label: 'Visiting' }]} />
          </Field>
          <Field label="Qualification" htmlFor="d-q">
            <Input id="d-q" value={f.qualification} onChange={set('qualification')} placeholder="MBBS, MD" />
          </Field>
          <Field label="Medical council reg. no." htmlFor="d-reg">
            <Input id="d-reg" value={f.registrationNumber} onChange={set('registrationNumber')} />
          </Field>
          <Field label="Mobile" htmlFor="d-phone">
            <Input id="d-phone" value={f.phone} onChange={set('phone')} inputMode="numeric" />
          </Field>
          <Field label="Email" htmlFor="d-email">
            <Input id="d-email" type="email" value={f.email} onChange={set('email')} />
          </Field>
          <Field label="Slot length (minutes)" htmlFor="d-slot">
            <Input id="d-slot" type="number" min={5} max={120} value={f.slotDurationMinutes} onChange={set('slotDurationMinutes')} />
          </Field>
          <Field label="Consultation fee (₹) *" htmlFor="d-fee">
            <Input id="d-fee" inputMode="decimal" value={f.consultationFee} onChange={set('consultationFee')} />
          </Field>
          <Field label="Follow-up fee (₹)" htmlFor="d-fu">
            <Input id="d-fu" inputMode="decimal" value={f.followUpFee} onChange={set('followUpFee')} />
          </Field>
          <Field label="In-patient visit fee (₹) *" htmlFor="d-ip">
            <Input id="d-ip" inputMode="decimal" value={f.ipVisitFee} onChange={set('ipVisitFee')} />
          </Field>
          <Field label="About (shown on the booking page)" htmlFor="d-bio" className="sm:col-span-2">
            <Textarea id="d-bio" rows={2} value={f.bio} onChange={set('bio')} />
          </Field>
          {doctor && (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <Checkbox checked={f.isActive} onCheckedChange={(c) => setF({ ...f, isActive: c === true })} /> Active (shown for booking)
            </label>
          )}
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button onClick={submit} disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
            {doctor ? 'Save' : 'Add doctor'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Weekly schedule (admin) ──

export function ScheduleDialog({ doctor, onClose }: { doctor: Doctor; onClose: () => void }) {
  const refresh = useRefreshDoctors()
  const [sessions, setSessions] = useState<ScheduleSession[]>(
    doctor.schedules.map(({ dayOfWeek, startTime, endTime }) => ({ dayOfWeek, startTime, endTime })),
  )
  const [error, setError] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: () => api(`/doctors/${doctor.id}/schedule`, { method: 'PUT', body: JSON.stringify({ sessions }) }),
    onSuccess: async () => {
      await refresh()
      toast.success('Schedule saved')
      onClose()
    },
    onError: (e) => setError(e.message),
  })
  const update = (i: number, changes: Partial<ScheduleSession>) => setSessions(sessions.map((s, j) => (i === j ? { ...s, ...changes } : s)))
  const dayOptions = dayNames.map((label, value) => ({ value: String(value), label }))

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Weekly schedule — {doctor.fullName}</DialogTitle>
          <DialogDescription>
            Consultation sessions each week. Slots of {doctor.slotDurationMinutes} minutes are created from these. Existing bookings are not moved.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          {sessions.length === 0 && <p className="text-sm text-muted-foreground">No sessions. Patients cannot book this doctor.</p>}
          {sessions.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <SimpleSelect className="w-36" value={String(s.dayOfWeek)} onChange={(v) => update(i, { dayOfWeek: Number(v) })} options={dayOptions} />
              <Input type="time" value={s.startTime} onChange={(e) => update(i, { startTime: e.target.value })} className="w-32" aria-label="Start time" />
              <span className="text-sm text-muted-foreground">to</span>
              <Input type="time" value={s.endTime} onChange={(e) => update(i, { endTime: e.target.value })} className="w-32" aria-label="End time" />
              <Button variant="ghost" size="icon-sm" aria-label="Remove session" onClick={() => setSessions(sessions.filter((_, j) => j !== i))}>
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button
            variant="outline"
            size="sm"
            className="w-fit"
            onClick={() => setSessions([...sessions, { dayOfWeek: 1, startTime: '10:00', endTime: '13:00' }])}
          >
            <Plus /> Add session
          </Button>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Save schedule
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ── Leave days (admin, reception) ──

export function LeaveDialog({ doctor, onClose }: { doctor: Doctor; onClose: () => void }) {
  const refresh = useRefreshDoctors()
  const { data } = useQuery({ queryKey: ['doctor', doctor.id], queryFn: () => api<Doctor>(`/doctors/${doctor.id}`) })
  const [date, setDate] = useState(todayIST(1))
  const [reason, setReason] = useState('')
  const add = useMutation({
    mutationFn: () => api<{ affectedAppointments: number }>(`/doctors/${doctor.id}/leaves`, { method: 'POST', body: JSON.stringify({ date, reason: reason.trim() || null }) }),
    onSuccess: async (r) => {
      await refresh()
      setReason('')
      if (r.affectedAppointments > 0) {
        toast.warning(`Leave saved. ${r.affectedAppointments} booked patient(s) on ${formatDate(date)} need to be informed and rescheduled.`, { duration: 10_000 })
      } else toast.success('Leave saved')
    },
    onError: (e) => toast.error(e.message),
  })
  const remove = useMutation({
    mutationFn: (leaveId: string) => api(`/doctors/${doctor.id}/leaves/${leaveId}`, { method: 'DELETE' }),
    onSuccess: async () => {
      await refresh()
      toast.success('Leave removed')
    },
    onError: (e) => toast.error(e.message),
  })

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Leave days — {doctor.fullName}</DialogTitle>
          <DialogDescription>No new bookings can be made on leave days.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          {(data?.leaves ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No upcoming leave.</p>
          ) : (
            data!.leaves!.map((l) => (
              <div key={l.id} className="flex items-center justify-between rounded-lg border px-3 py-1.5 text-sm">
                <span>
                  {formatDate(l.date)}
                  {l.reason && <span className="text-muted-foreground"> · {l.reason}</span>}
                </span>
                <Button variant="ghost" size="icon-sm" aria-label="Remove leave" onClick={() => remove.mutate(l.id)}>
                  <Trash2 />
                </Button>
              </div>
            ))
          )}
        </div>
        <div className="flex flex-wrap items-end gap-2 border-t pt-3">
          <Field label="Date" htmlFor="leave-date">
            <Input id="leave-date" type="date" min={todayIST()} value={date} onChange={(e) => setDate(e.target.value)} className="w-40" />
          </Field>
          <Field label="Reason" htmlFor="leave-reason" className="flex-1">
            <Input id="leave-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional" />
          </Field>
          <Button onClick={() => add.mutate()} disabled={!date || add.isPending}>
            {add.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Add leave
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
