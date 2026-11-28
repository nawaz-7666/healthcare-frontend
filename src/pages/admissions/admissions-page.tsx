import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BedDouble, Loader2, Wrench } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { EmptyState, Field, PageHeader } from '@/components/page-header'
import { PatientPicker } from '@/components/patient-picker'
import { SimpleSelect } from '@/components/simple-select'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { formatDateTime, formatINR, fullName, paymentModeLabels, roomTypeLabels, rupeesToPaise, stayDays, toOptions } from '@/lib/format'
import type { AdmissionSummary, BoardRoom, PatientDetail, PatientSummary, PaymentMode } from '@/lib/types'
import { doctorOptions, useDoctors } from '@/lib/use-doctors'
import { cn } from '@/lib/utils'

export const canManageAdmissions = (role?: string) => role === 'ADMIN' || role === 'RECEPTIONIST' || role === 'NURSE' || role === 'DOCTOR'

export function useBedBoard() {
  return useQuery({ queryKey: ['beds'], queryFn: () => api<BoardRoom[]>('/beds/board'), refetchInterval: 60_000 })
}

export function freeBedOptions(rooms: BoardRoom[] | undefined) {
  return (rooms ?? []).flatMap((r) =>
    r.beds
      .filter((b) => b.status === 'AVAILABLE')
      .map((b) => ({ value: b.id, label: `${b.bedNumber} — ${roomTypeLabels[r.type]} · ${formatINR(r.dailyCharge)}/day` })),
  )
}

function AdmitDialog({ initialPatientId, onClose }: { initialPatientId?: string | null; onClose: () => void }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { data: rooms } = useBedBoard()
  const { data: doctors } = useDoctors()
  const [patient, setPatient] = useState<PatientSummary | null>(null)
  const [doctorId, setDoctorId] = useState<string | null>(null)
  const [bedId, setBedId] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [diagnosis, setDiagnosis] = useState('')
  const [advance, setAdvance] = useState('')
  const [mode, setMode] = useState<PaymentMode>('CASH')
  const [reference, setReference] = useState('')
  const [error, setError] = useState<string | null>(null)

  useQuery({
    queryKey: ['patient', initialPatientId, 'admit-prefill'],
    queryFn: async () => {
      const p = await api<PatientDetail>(`/patients/${initialPatientId}`)
      setPatient({ ...p, allergies: p.allergies.filter((a) => a.isActive && (a.severity === 'SEVERE' || a.severity === 'LIFE_THREATENING')) })
      return p
    },
    enabled: !!initialPatientId && !patient,
    staleTime: Infinity,
  })

  const admit = useMutation({
    mutationFn: () => {
      const advancePaise = rupeesToPaise(advance) ?? 0
      return api<{ id: string; admissionNumber: string }>('/admissions', {
        method: 'POST',
        body: JSON.stringify({
          patientId: patient!.id,
          admittingDoctorId: doctorId,
          bedId,
          reason: reason.trim() || null,
          provisionalDiagnosis: diagnosis.trim() || null,
          ...(advancePaise > 0 && { advanceAmount: advancePaise, advanceMode: mode, advanceReference: reference.trim() || null }),
        }),
      })
    },
    onSuccess: async (a) => {
      await queryClient.invalidateQueries({ queryKey: ['beds'] })
      await queryClient.invalidateQueries({ queryKey: ['admissions'] })
      toast.success(`Admitted — ${a.admissionNumber}`)
      navigate(`/admissions/${a.id}`)
    },
    onError: (e) => {
      setError(e.message)
      void queryClient.invalidateQueries({ queryKey: ['beds'] })
    },
  })

  const submit = () => {
    setError(null)
    if (!patient) return setError('Choose the patient (register them first if new)')
    if (!doctorId) return setError('Choose the admitting doctor')
    if (!bedId) return setError('Choose a bed')
    if (advance.trim() && rupeesToPaise(advance) == null) return setError('Enter a valid advance amount')
    if ((rupeesToPaise(advance) ?? 0) > 0 && mode !== 'CASH' && !reference.trim()) return setError('Enter the transaction reference for the advance')
    admit.mutate()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Admit patient</DialogTitle>
          <DialogDescription>The bed's daily and nursing charges are fixed for this stay at today's rates.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <Field label="Patient">
            <PatientPicker value={patient} onChange={setPatient} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Admitting doctor">
              <SimpleSelect value={doctorId} onChange={setDoctorId} options={doctorOptions(doctors)} placeholder="Choose doctor" />
            </Field>
            <Field label="Bed">
              <SimpleSelect value={bedId} onChange={setBedId} options={freeBedOptions(rooms)} placeholder="Choose a free bed" />
            </Field>
          </div>
          <Field label="Reason for admission" htmlFor="adm-reason">
            <Input id="adm-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <Field label="Provisional diagnosis" htmlFor="adm-dx">
            <Input id="adm-dx" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} />
          </Field>
          <div className="grid gap-3 rounded-lg border bg-muted/30 p-3 sm:grid-cols-3">
            <Field label="Advance deposit (₹)" htmlFor="adm-adv">
              <Input id="adm-adv" inputMode="decimal" value={advance} onChange={(e) => setAdvance(e.target.value)} placeholder="Optional" />
            </Field>
            <Field label="Paid by">
              <SimpleSelect value={mode} onChange={(v) => setMode(v as PaymentMode)} options={toOptions(paymentModeLabels)} />
            </Field>
            {mode !== 'CASH' && (
              <Field label="Reference no." htmlFor="adm-ref">
                <Input id="adm-ref" value={reference} onChange={(e) => setReference(e.target.value)} />
              </Field>
            )}
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={admit.isPending}>
            {admit.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Admit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const bedStyles = {
  AVAILABLE: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  OCCUPIED: 'border-rose-200 bg-rose-50 text-rose-950',
  MAINTENANCE: 'border-amber-200 bg-amber-50 text-amber-900',
  RESERVED: 'border-sky-200 bg-sky-50 text-sky-900',
}

export function AdmissionsPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const canManage = canManageAdmissions(user?.role)
  const { data: rooms, isPending: boardPending } = useBedBoard()
  const { data: current, isPending, isError, error } = useQuery({
    queryKey: ['admissions', 'ADMITTED'],
    queryFn: () => api<AdmissionSummary[]>('/admissions?status=ADMITTED'),
  })
  const bedStatus = useMutation({
    mutationFn: ({ bedId, status }: { bedId: string; status: 'AVAILABLE' | 'MAINTENANCE' }) =>
      api(`/beds/${bedId}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['beds'] }),
    onError: (e) => toast.error(e.message),
  })

  const beds = (rooms ?? []).flatMap((r) => r.beds)
  const free = beds.filter((b) => b.status === 'AVAILABLE').length

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Admissions & beds"
        description={rooms ? `${beds.length - free} of ${beds.length} beds occupied · ${free} free` : ' '}
        actions={
          canManage && (
            <Button onClick={() => setParams({ admit: '1' })}>
              <BedDouble /> Admit patient
            </Button>
          )
        }
      />

      {boardPending ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rooms!.map((room) => (
            <Card key={room.id} size="sm">
              <CardHeader>
                <CardTitle className="flex items-center justify-between text-sm">
                  <span>
                    Room {room.roomNumber} · {roomTypeLabels[room.type]}
                  </span>
                  <span className="text-xs font-normal text-muted-foreground">
                    {formatINR(room.dailyCharge)}/day + {formatINR(room.nursingChargePerDay)} nursing
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-2">
                {room.beds.map((bed) => (
                  <div key={bed.id} className={cn('flex min-h-20 flex-col gap-1 rounded-lg border p-2 text-xs', bedStyles[bed.status])}>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{bed.bedNumber}</span>
                      {bed.status !== 'OCCUPIED' && canManage && (
                        <button
                          type="button"
                          className="rounded p-0.5 hover:bg-black/5"
                          title={bed.status === 'MAINTENANCE' ? 'Mark ready' : 'Mark under maintenance'}
                          aria-label={bed.status === 'MAINTENANCE' ? `Mark ${bed.bedNumber} ready` : `Mark ${bed.bedNumber} under maintenance`}
                          onClick={() => bedStatus.mutate({ bedId: bed.id, status: bed.status === 'MAINTENANCE' ? 'AVAILABLE' : 'MAINTENANCE' })}
                        >
                          <Wrench className="size-3" />
                        </button>
                      )}
                    </div>
                    {bed.current ? (
                      <Link to={`/admissions/${bed.current.id}`} className="hover:underline">
                        <span className="block font-medium">{fullName(bed.current.patient)}</span>
                        <span className="block opacity-75">
                          Day {stayDays(bed.current.admittedAt)} · {bed.current.admittingDoctor.fullName}
                        </span>
                      </Link>
                    ) : (
                      <span className="opacity-75">{bed.status === 'AVAILABLE' ? 'Free' : bed.status === 'MAINTENANCE' ? 'Under maintenance' : 'Reserved'}</span>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <h2 className="mt-2 text-sm font-medium text-muted-foreground">Currently admitted</h2>
      {isError ? (
        <EmptyState>{error.message}</EmptyState>
      ) : isPending ? (
        <Skeleton className="h-32 w-full" />
      ) : current.length === 0 ? (
        <EmptyState>No patients are admitted right now.</EmptyState>
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Admission</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Bed</TableHead>
                <TableHead className="hidden md:table-cell">Doctor</TableHead>
                <TableHead className="hidden lg:table-cell">Admitted</TableHead>
                <TableHead>Day</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {current.map((a) => (
                <TableRow key={a.id}>
                  <TableCell>
                    <Link to={`/admissions/${a.id}`} className="font-mono text-xs hover:underline">
                      {a.admissionNumber}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link to={`/admissions/${a.id}`} className="font-medium hover:underline">
                      {fullName(a.patient)}
                    </Link>
                    <div className="text-xs text-muted-foreground">{a.provisionalDiagnosis ?? a.reason ?? ''}</div>
                  </TableCell>
                  <TableCell>{a.currentBed ? <Badge variant="outline">{a.currentBed.bedNumber}</Badge> : '—'}</TableCell>
                  <TableCell className="hidden md:table-cell">{a.admittingDoctor.fullName}</TableCell>
                  <TableCell className="hidden text-xs lg:table-cell">{formatDateTime(a.admittedAt)}</TableCell>
                  <TableCell className="tabular-nums">{stayDays(a.admittedAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {params.get('admit') === '1' && <AdmitDialog initialPatientId={params.get('patientId')} onClose={() => setParams({})} />}
    </div>
  )
}
