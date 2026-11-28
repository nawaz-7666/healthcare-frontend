import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRightLeft, FlaskConical, IndianRupee, Loader2, LogOut, NotebookPen, Pill, ReceiptIndianRupee, Stethoscope, TriangleAlert } from 'lucide-react'
import { PrescriptionDialog } from '@/components/prescription-dialog'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { LabOrderDialog } from '@/components/lab-dialogs'
import { EmptyState, Field, PageHeader } from '@/components/page-header'
import { PaymentDialog } from '@/components/payment-dialog'
import { SimpleSelect } from '@/components/simple-select'
import { LabStatusBadge, ResultFlagMark } from '@/components/status-badges'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import {
  ageFrom,
  bloodGroupLabels,
  dischargeTypeLabels,
  formatDate,
  formatDateTime,
  formatINR,
  fullName,
  genderShort,
  paymentModeLabels,
  roomTypeLabels,
  stayDays,
  toOptions,
} from '@/lib/format'
import type { AdmissionDetail, LabOrder } from '@/lib/types'
import { doctorOptions, useDoctors } from '@/lib/use-doctors'
import { canManageAdmissions, freeBedOptions, useBedBoard } from './admissions-page'

interface Preview {
  lines: { category: string; description: string; quantity: number; unitPrice: number; taxAmount: number; discountAmount: number; amount: number; manual: boolean }[]
  totals: { subtotal: number; discountAmount: number; taxAmount: number; totalAmount: number }
  received: number
  balance: number
  bill: { id: string; billNumber: string; status: string } | null
}

function useRefreshAdmission(id: string) {
  const queryClient = useQueryClient()
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ['admission', id] })
    await queryClient.invalidateQueries({ queryKey: ['admissions'] })
    await queryClient.invalidateQueries({ queryKey: ['beds'] })
    await queryClient.invalidateQueries({ queryKey: ['bill-preview', id] })
  }
}

function RoundDialog({ admission, onClose }: { admission: AdmissionDetail; onClose: () => void }) {
  const { user } = useAuth()
  const refresh = useRefreshAdmission(admission.id)
  const { data: doctors } = useDoctors()
  const [doctorId, setDoctorId] = useState<string | null>(admission.admittingDoctor.id)
  const [notes, setNotes] = useState('')
  const save = useMutation({
    mutationFn: () =>
      api(`/admissions/${admission.id}/doctor-visits`, {
        method: 'POST',
        body: JSON.stringify({ notes: notes.trim() || null, ...(user?.role !== 'DOCTOR' && { doctorId }) }),
      }),
    onSuccess: async () => {
      await refresh()
      toast.success('Doctor round recorded')
      onClose()
    },
    onError: (e) => toast.error(e.message),
  })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Record doctor round</DialogTitle>
          <DialogDescription>Each round is charged at the doctor's in-patient visit fee.</DialogDescription>
        </DialogHeader>
        {user?.role !== 'DOCTOR' && (
          <Field label="Doctor">
            <SimpleSelect value={doctorId} onChange={setDoctorId} options={doctorOptions(doctors)} />
          </Field>
        )}
        <Field label="Notes" htmlFor="round-notes">
          <Textarea id="round-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} autoFocus />
        </Field>
        <DialogFooter>
          <Button onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Save round
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function TransferDialog({ admission, onClose }: { admission: AdmissionDetail; onClose: () => void }) {
  const refresh = useRefreshAdmission(admission.id)
  const { data: rooms } = useBedBoard()
  const [bedId, setBedId] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const save = useMutation({
    mutationFn: () => api(`/admissions/${admission.id}/transfer`, { method: 'POST', body: JSON.stringify({ bedId, reason: reason.trim() || null }) }),
    onSuccess: async () => {
      await refresh()
      toast.success('Bed changed')
      onClose()
    },
    onError: (e) => toast.error(e.message),
  })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change bed</DialogTitle>
          <DialogDescription>From today, each day is charged at the new bed's rate.</DialogDescription>
        </DialogHeader>
        <Field label="New bed">
          <SimpleSelect value={bedId} onChange={setBedId} options={freeBedOptions(rooms)} placeholder="Choose a free bed" />
        </Field>
        <Field label="Reason" htmlFor="tr-reason">
          <Input id="tr-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Patient requested private room" />
        </Field>
        <DialogFooter>
          <Button onClick={() => save.mutate()} disabled={!bedId || save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Move patient
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ClinicalDialog({ admission, mode, onClose }: { admission: AdmissionDetail; mode: 'clinical' | 'discharge'; onClose: () => void }) {
  const refresh = useRefreshAdmission(admission.id)
  const [provisional, setProvisional] = useState(admission.provisionalDiagnosis ?? '')
  const [final, setFinal] = useState(admission.finalDiagnosis ?? '')
  const [summary, setSummary] = useState(admission.dischargeSummary ?? '')
  const [type, setType] = useState<string>('NORMAL')
  const save = useMutation({
    mutationFn: () =>
      mode === 'discharge'
        ? api(`/admissions/${admission.id}/discharge`, {
            method: 'POST',
            body: JSON.stringify({ dischargeType: type, ...(final.trim() && { finalDiagnosis: final.trim() }), ...(summary.trim() && { dischargeSummary: summary.trim() }) }),
          })
        : api(`/admissions/${admission.id}/clinical`, {
            method: 'PATCH',
            body: JSON.stringify({ provisionalDiagnosis: provisional.trim() || null, finalDiagnosis: final.trim() || null, dischargeSummary: summary.trim() || null }),
          }),
    onSuccess: async () => {
      await refresh()
      toast.success(mode === 'discharge' ? 'Patient discharged. The bed is free. Issue the final bill next.' : 'Saved')
      onClose()
    },
    onError: (e) => toast.error(e.message),
  })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{mode === 'discharge' ? 'Discharge patient' : 'Diagnosis & discharge summary'}</DialogTitle>
          <DialogDescription>
            {fullName(admission.patient)} · {admission.admissionNumber}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          {mode === 'discharge' && (
            <Field label="Discharge type">
              <SimpleSelect value={type} onChange={setType} options={toOptions(dischargeTypeLabels)} />
            </Field>
          )}
          {mode === 'clinical' && (
            <Field label="Provisional diagnosis" htmlFor="cl-prov">
              <Input id="cl-prov" value={provisional} onChange={(e) => setProvisional(e.target.value)} />
            </Field>
          )}
          <Field label="Final diagnosis" htmlFor="cl-final">
            <Input id="cl-final" value={final} onChange={(e) => setFinal(e.target.value)} />
          </Field>
          <Field label="Discharge summary" htmlFor="cl-sum" hint="Course in hospital, treatment given, advice and medicines at discharge.">
            <Textarea id="cl-sum" rows={8} value={summary} onChange={(e) => setSummary(e.target.value)} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant={mode === 'discharge' ? 'destructive' : 'default'} onClick={() => save.mutate()} disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
            {mode === 'discharge' ? 'Discharge now' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RunningBill({ admission }: { admission: AdmissionDetail }) {
  const navigate = useNavigate()
  const refresh = useRefreshAdmission(admission.id)
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['bill-preview', admission.id],
    queryFn: () => api<Preview>(`/admissions/${admission.id}/bill-preview`),
  })
  const makeBill = useMutation({
    mutationFn: () => api<{ id: string }>(`/admissions/${admission.id}/bill`, { method: 'POST' }),
    onSuccess: async (bill) => {
      await refresh()
      navigate(`/billing/${bill.id}`)
    },
    onError: (e) => toast.error(e.message),
  })

  if (isError) return <EmptyState>{error.message}</EmptyState>
  if (isPending) return <Skeleton className="h-40 w-full" />
  const issued = data.bill && data.bill.status !== 'DRAFT'

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {issued ? (
          <Button onClick={() => navigate(`/billing/${data.bill!.id}`)}>
            <ReceiptIndianRupee /> Open final bill {data.bill!.billNumber}
          </Button>
        ) : (
          <Button onClick={() => makeBill.mutate()} disabled={makeBill.isPending}>
            {makeBill.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <ReceiptIndianRupee />}
            {data.bill ? `Update & open bill ${data.bill.billNumber}` : 'Create bill'}
          </Button>
        )}
        <span className="text-sm text-muted-foreground">
          {admission.status === 'ADMITTED' ? 'Running total until now — room days keep adding up until discharge.' : 'Charges up to discharge.'}
        </span>
      </div>
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Charge</TableHead>
              <TableHead className="text-right">Qty</TableHead>
              <TableHead className="text-right">Rate</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.lines.map((l, i) => (
              <TableRow key={i}>
                <TableCell>
                  {l.description}
                  {l.manual && <Badge variant="outline" className="ml-2 text-[10px]">added</Badge>}
                </TableCell>
                <TableCell className="text-right tabular-nums">{l.quantity}</TableCell>
                <TableCell className="text-right tabular-nums">{formatINR(l.unitPrice)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatINR(l.amount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={3}>Total so far</TableCell>
              <TableCell className="text-right tabular-nums">{formatINR(data.totals.totalAmount)}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell colSpan={3}>Advance / payments received</TableCell>
              <TableCell className="text-right tabular-nums">− {formatINR(data.received)}</TableCell>
            </TableRow>
            <TableRow>
              <TableCell colSpan={3} className="font-semibold">
                {data.balance >= 0 ? 'Balance' : 'Excess advance (refundable)'}
              </TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{formatINR(Math.abs(data.balance))}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </Card>
    </div>
  )
}

export function AdmissionDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const [dialog, setDialog] = useState<'round' | 'transfer' | 'clinical' | 'discharge' | 'lab' | 'advance' | 'prescribe' | null>(null)
  const { data: a, isPending, isError, error } = useQuery({ queryKey: ['admission', id], queryFn: () => api<AdmissionDetail>(`/admissions/${id}`) })
  const { data: labOrders } = useQuery({ queryKey: ['lab-orders', 'admission', id], queryFn: () => api<LabOrder[]>(`/lab-orders?admissionId=${id}`) })

  if (isError) return <EmptyState>{error.message}</EmptyState>
  if (isPending) return <Skeleton className="h-96 w-full" />

  const role = user?.role
  const admitted = a.status === 'ADMITTED'
  const canManage = canManageAdmissions(role)
  const canRound = role === 'DOCTOR' || role === 'NURSE'
  const canOrderLab = role === 'ADMIN' || role === 'DOCTOR' || role === 'NURSE' || role === 'RECEPTIONIST'
  const canBill = role === 'ADMIN' || role === 'ACCOUNTANT' || role === 'RECEPTIONIST'
  const isDoctor = role === 'DOCTOR'
  const currentBed = a.bedAssignments.find((b) => !b.releasedAt)
  const advances = a.payments.filter((p) => p.type === 'ADVANCE').reduce((s, p) => s + p.amount, 0)

  return (
    <div className="flex flex-col gap-4">
      <Link to="/admissions" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Admissions & beds
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            <Link to={`/patients/${a.patient.id}`} className="hover:underline">
              {fullName(a.patient)}
            </Link>
            <Badge variant={admitted ? 'default' : 'secondary'}>{admitted ? `Admitted · day ${stayDays(a.admittedAt)}` : a.status === 'DISCHARGED' ? 'Discharged' : 'Cancelled'}</Badge>
          </span>
        }
        description={
          <span className="flex flex-wrap gap-x-3">
            <span className="font-mono">{a.admissionNumber}</span>
            <span>{a.patient.uhid}</span>
            <span>
              {ageFrom(a.patient.dateOfBirth)}/{genderShort[a.patient.gender]} · {bloodGroupLabels[a.patient.bloodGroup]}
            </span>
            {currentBed && (
              <span>
                Bed {currentBed.bed.bedNumber} ({roomTypeLabels[currentBed.bed.room.type]})
              </span>
            )}
            <span>{a.admittingDoctor.fullName}</span>
          </span>
        }
        actions={
          <>
            {admitted && canRound && (
              <Button variant="outline" onClick={() => setDialog('round')}>
                <Stethoscope /> Doctor round
              </Button>
            )}
            {admitted && canOrderLab && (
              <Button variant="outline" onClick={() => setDialog('lab')}>
                <FlaskConical /> Order tests
              </Button>
            )}
            {admitted && canManage && (
              <Button variant="outline" onClick={() => setDialog('transfer')}>
                <ArrowRightLeft /> Change bed
              </Button>
            )}
            {admitted && canBill && (
              <Button variant="outline" onClick={() => setDialog('advance')}>
                <IndianRupee /> Take advance
              </Button>
            )}
            {isDoctor && admitted && (
              <Button variant="outline" onClick={() => setDialog('prescribe')}>
                <Pill /> Prescribe
              </Button>
            )}
            {isDoctor && (
              <Button variant="outline" onClick={() => setDialog('clinical')}>
                <NotebookPen /> Diagnosis & summary
              </Button>
            )}
            {admitted && canManage && (
              <Button variant="destructive" onClick={() => setDialog('discharge')}>
                <LogOut /> Discharge
              </Button>
            )}
          </>
        }
      />

      {a.patient.allergies.length > 0 && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
          <TriangleAlert className="size-4 shrink-0" aria-hidden />
          <span>
            <span className="font-semibold">Allergies: </span>
            {a.patient.allergies.map((x) => `${x.allergen} (${x.severity.toLowerCase().replace('_', '-')})`).join(', ')}
          </span>
        </div>
      )}

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="rounds">Doctor rounds ({a.doctorVisits.length})</TabsTrigger>
          <TabsTrigger value="lab">Lab ({labOrders?.length ?? 0})</TabsTrigger>
          {canBill && <TabsTrigger value="bill">Bill & payments</TabsTrigger>}
        </TabsList>

        <TabsContent value="overview" className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Clinical</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <p><span className="text-muted-foreground">Admitted: </span>{formatDateTime(a.admittedAt)}</p>
              {a.dischargedAt && <p><span className="text-muted-foreground">Discharged: </span>{formatDateTime(a.dischargedAt)}{a.dischargeType && ` · ${dischargeTypeLabels[a.dischargeType]}`}</p>}
              <p><span className="text-muted-foreground">Reason: </span>{a.reason ?? '—'}</p>
              <p><span className="text-muted-foreground">Provisional diagnosis: </span>{a.provisionalDiagnosis ?? '—'}</p>
              <p><span className="text-muted-foreground">Final diagnosis: </span>{a.finalDiagnosis ?? '—'}</p>
              {a.dischargeSummary && (
                <div>
                  <p className="text-muted-foreground">Discharge summary:</p>
                  <p className="whitespace-pre-line">{a.dischargeSummary}</p>
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Beds</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              {a.bedAssignments.map((b) => (
                <div key={b.id} className="flex justify-between gap-2 rounded-lg border p-2">
                  <span>
                    <span className="font-medium">{b.bed.bedNumber}</span> · {roomTypeLabels[b.bed.room.type]}
                    <span className="block text-xs text-muted-foreground">
                      {formatDateTime(b.assignedAt)} → {b.releasedAt ? formatDateTime(b.releasedAt) : 'now'}
                    </span>
                  </span>
                  <span className="text-right text-xs">
                    {formatINR(b.dailyCharge)}/day
                    <span className="block text-muted-foreground">+ {formatINR(b.nursingChargePerDay)} nursing</span>
                  </span>
                </div>
              ))}
              {canBill && advances > 0 && <p className="text-xs text-muted-foreground">Advance received: {formatINR(advances)}</p>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="rounds" className="mt-4">
          {a.doctorVisits.length === 0 ? (
            <EmptyState>No doctor rounds recorded.</EmptyState>
          ) : (
            <div className="flex flex-col gap-2">
              {a.doctorVisits.map((v) => (
                <Card key={v.id} size="sm">
                  <CardContent className="flex flex-col gap-1 text-sm">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>{formatDateTime(v.visitedAt)}</span>
                      <span>
                        {v.doctor.fullName}
                        {canBill && ` · ${formatINR(v.fee)}`}
                      </span>
                    </div>
                    <p className="whitespace-pre-line">{v.notes ?? '—'}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="lab" className="mt-4 flex flex-col gap-3">
          {(labOrders ?? []).length === 0 ? (
            <EmptyState>No lab tests ordered during this stay.</EmptyState>
          ) : (
            labOrders!.map((o) => (
              <Card key={o.id} size="sm">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between text-sm">
                    <span>
                      {o.orderNumber} · {formatDateTime(o.orderedAt)}
                    </span>
                    <span className="flex items-center gap-2">
                      <LabStatusBadge status={o.status} />
                      {o.status === 'COMPLETED' && (
                        <Link to={`/print/lab/${o.id}`} target="_blank" className="text-xs font-normal text-primary hover:underline">
                          Print report
                        </Link>
                      )}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-2 text-sm">
                  {o.items.map((item) => (
                    <div key={item.id}>
                      <span className="font-medium">{item.labTest.name}</span> <LabStatusBadge status={item.status} />
                      {item.results.length > 0 && (
                        <ul className="mt-1 grid gap-x-4 text-xs sm:grid-cols-2">
                          {item.results.map((r) => (
                            <li key={r.id}>
                              {r.parameterName}: <span className="font-medium">{r.value}</span> {r.unit}
                              <ResultFlagMark flag={r.flag} />
                              <span className="text-muted-foreground"> ({r.referenceRange ?? '—'})</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {canBill && (
          <TabsContent value="bill" className="mt-4 flex flex-col gap-4">
            <RunningBill admission={a} />
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Payments</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-1 text-sm">
                {a.payments.length === 0 ? (
                  <p className="text-muted-foreground">No payments yet.</p>
                ) : (
                  a.payments.map((p) => (
                    <div key={p.id} className="flex justify-between">
                      <span>
                        {formatDate(p.receivedAt)} · {p.receiptNumber} · {p.type === 'ADVANCE' ? 'Advance' : p.type === 'REFUND' ? 'Refund' : 'Payment'} ({paymentModeLabels[p.mode]})
                      </span>
                      <span className="tabular-nums">{p.type === 'REFUND' ? '− ' : ''}{formatINR(p.amount)}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {dialog === 'round' && <RoundDialog admission={a} onClose={() => setDialog(null)} />}
      {dialog === 'transfer' && <TransferDialog admission={a} onClose={() => setDialog(null)} />}
      {(dialog === 'clinical' || dialog === 'discharge') && <ClinicalDialog admission={a} mode={dialog} onClose={() => setDialog(null)} />}
      {dialog === 'lab' && <LabOrderDialog patient={{ id: a.patient.id, label: `${fullName(a.patient)} · ${a.admissionNumber}` }} admissionId={a.id} onClose={() => setDialog(null)} />}
      {dialog === 'prescribe' && <PrescriptionDialog patient={{ id: a.patient.id, label: `${fullName(a.patient)} · ${a.admissionNumber}` }} admissionId={a.id} onClose={() => setDialog(null)} />}
      {dialog === 'advance' && <PaymentDialog admissionId={a.id} title={`Advance deposit — ${fullName(a.patient)}`} onClose={() => setDialog(null)} />}
    </div>
  )
}
