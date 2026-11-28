import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, BedDouble, CalendarPlus, FlaskConical, Pencil, Phone, Pill, TriangleAlert } from 'lucide-react'
import { LabOrderDialog } from '@/components/lab-dialogs'
import { PrescriptionDialog } from '@/components/prescription-dialog'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { EmptyState, PageHeader } from '@/components/page-header'
import { AppointmentStatusBadge, LabStatusBadge, ResultFlagMark, SeverityBadge } from '@/components/status-badges'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import {
  ageFrom,
  bloodGroupLabels,
  formatDate,
  formatDateTime,
  formatTime,
  fullName,
  genderLabels,
  historyTypeLabels,
} from '@/lib/format'
import type { PatientDetail } from '@/lib/types'
import { AddAllergyDialog, AddHistoryDialog, AddMedicationDialog, AddVitalsDialog } from './clinical-dialogs'
import { emptyPatient, PatientForm, type PatientFormValues } from './patient-form'

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{value || '—'}</dd>
    </div>
  )
}

export function PatientDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const { data: p, isPending, isError, error } = useQuery({
    queryKey: ['patient', id],
    queryFn: () => api<PatientDetail>(`/patients/${id}`),
  })

  const canEditClinical = user?.role === 'DOCTOR' || user?.role === 'NURSE'
  const canEditDemographics = user?.role === 'ADMIN' || user?.role === 'RECEPTIONIST' || user?.role === 'NURSE'
  const canBook = user?.role === 'ADMIN' || user?.role === 'RECEPTIONIST' || user?.role === 'NURSE'
  const canOrderLab = ['ADMIN', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'LAB_TECH'].includes(user?.role ?? '')
  const canAdmit = ['ADMIN', 'DOCTOR', 'NURSE', 'RECEPTIONIST'].includes(user?.role ?? '')
  const [orderingLab, setOrderingLab] = useState(false)
  const [prescribing, setPrescribing] = useState(false)
  const isDoctor = user?.role === 'DOCTOR'

  if (isError) return <EmptyState>{error.message}</EmptyState>
  if (isPending) return <Skeleton className="h-96 w-full" />

  const activeAllergies = p.allergies.filter((a) => a.isActive)
  const latest = p.vitals[0]
  const currentAdmission = p.admissions.find((a) => a.status === 'ADMITTED')

  return (
    <div className="flex flex-col gap-4">
      <Link to="/patients" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Patients
      </Link>
      <PageHeader
        title={fullName(p)}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono">{p.uhid}</span>
            <span>
              {ageFrom(p.dateOfBirth)} · {genderLabels[p.gender]}
            </span>
            <span>Blood group {bloodGroupLabels[p.bloodGroup]}</span>
            <span className="flex items-center gap-1">
              <Phone className="size-3" aria-hidden />
              {p.phone}
            </span>
          </span>
        }
        actions={
          <>
            {isDoctor && (
              <Button variant="outline" onClick={() => setPrescribing(true)}>
                <Pill /> Write prescription
              </Button>
            )}
            {canOrderLab && (
              <Button variant="outline" onClick={() => setOrderingLab(true)}>
                <FlaskConical /> Order tests
              </Button>
            )}
            {canAdmit && !currentAdmission && (
              <Link to={`/admissions?admit=1&patientId=${p.id}`} className={buttonVariants({ variant: 'outline' })}>
                <BedDouble /> Admit
              </Link>
            )}
            {canBook && (
              <Link to={`/appointments?book=1&patientId=${p.id}`} className={buttonVariants({ variant: 'outline' })}>
                <CalendarPlus /> Book appointment
              </Link>
            )}
          </>
        }
      />

      {currentAdmission && (
        <Link to={`/admissions/${currentAdmission.id}`} className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900 hover:underline">
          <BedDouble className="size-4" aria-hidden />
          Currently admitted since {formatDateTime(currentAdmission.admittedAt)} ({currentAdmission.admissionNumber})
          {currentAdmission.provisionalDiagnosis && ` · ${currentAdmission.provisionalDiagnosis}`}
        </Link>
      )}
      {orderingLab && <LabOrderDialog patient={{ id: p.id, label: `${fullName(p)} · ${p.uhid}` }} onClose={() => setOrderingLab(false)} />}
      {prescribing && (
        <PrescriptionDialog patient={{ id: p.id, label: `${fullName(p)} · ${p.uhid}` }} admissionId={currentAdmission?.id} onClose={() => setPrescribing(false)} />
      )}

      {activeAllergies.length > 0 && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            <span className="font-semibold">Allergies: </span>
            {activeAllergies.map((a, i) => (
              <span key={a.id}>
                {i > 0 && ', '}
                {a.allergen} ({a.severity.toLowerCase().replace('_', '-')})
              </span>
            ))}
          </div>
        </div>
      )}

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="allergies">Allergies ({activeAllergies.length})</TabsTrigger>
          <TabsTrigger value="history">History ({p.medicalHistory.length})</TabsTrigger>
          <TabsTrigger value="medicines">Medicines ({p.medications.filter((m) => m.isCurrent).length})</TabsTrigger>
          <TabsTrigger value="vitals">Vitals</TabsTrigger>
          <TabsTrigger value="lab">Lab results ({p.labOrders.length})</TabsTrigger>
          <TabsTrigger value="rx">Prescriptions ({p.prescriptions.length})</TabsTrigger>
          <TabsTrigger value="visits">Visits & appointments</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4 flex flex-col gap-4">
          {editing ? (
            <Card>
              <CardContent>
                <PatientForm
                  defaultValues={toFormValues(p)}
                  requireConsent={false}
                  submitLabel="Save changes"
                  onCancel={() => setEditing(false)}
                  onSubmit={async (payload) => {
                    await api(`/patients/${p.id}`, { method: 'PATCH', body: JSON.stringify(payload) })
                    await queryClient.invalidateQueries({ queryKey: ['patient', id] })
                    await queryClient.invalidateQueries({ queryKey: ['patients'] })
                    toast.success('Patient details updated')
                    setEditing(false)
                  }}
                />
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-base">Details</CardTitle>
                  {canEditDemographics && (
                    <Button size="sm" variant="outline" onClick={() => setEditing(true)}>
                      <Pencil /> Edit
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <Detail label="Date of birth" value={formatDate(p.dateOfBirth)} />
                    <Detail label="Email" value={p.email} />
                    <Detail label="Address" value={[p.addressLine, p.city, p.state, p.pincode].filter(Boolean).join(', ')} />
                    <Detail
                      label="Emergency contact"
                      value={p.emergencyContactName && `${p.emergencyContactName}${p.emergencyContactRelation ? ` (${p.emergencyContactRelation})` : ''} · ${p.emergencyContactPhone ?? ''}`}
                    />
                    <Detail label="ID proof" value={p.idProofType && `${p.idProofType.replace('_', ' ')} ••••${p.idProofLast4 ?? ''}`} />
                    <Detail label="Consent recorded" value={formatDateTime(p.consentGivenAt)} />
                    {p.notes && <Detail label="Notes" value={p.notes} />}
                  </dl>
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Latest vitals</CardTitle>
                </CardHeader>
                <CardContent>
                  {latest ? (
                    <dl className="grid grid-cols-2 gap-3">
                      <Detail label="BP" value={latest.bpSystolic && `${latest.bpSystolic}/${latest.bpDiastolic} mmHg`} />
                      <Detail label="Pulse" value={latest.pulse && `${latest.pulse} /min`} />
                      <Detail label="Temp" value={latest.temperatureC && `${latest.temperatureC} °C`} />
                      <Detail label="SpO₂" value={latest.spo2 && `${latest.spo2}%`} />
                      <Detail label="Weight" value={latest.weightKg && `${latest.weightKg} kg`} />
                      <Detail label="Sugar" value={latest.bloodSugarMgDl && `${latest.bloodSugarMgDl} mg/dL`} />
                      <p className="col-span-2 text-xs text-muted-foreground">{formatDateTime(latest.recordedAt)}</p>
                    </dl>
                  ) : (
                    <p className="text-sm text-muted-foreground">No vitals recorded.</p>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="allergies" className="mt-4 flex flex-col gap-3">
          {canEditClinical && <div><AddAllergyDialog patientId={p.id} /></div>}
          {p.allergies.length === 0 ? (
            <EmptyState>No known allergies recorded.</EmptyState>
          ) : (
            <Card className="py-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Allergen</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>Reaction</TableHead>
                    <TableHead>Recorded</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {p.allergies.map((a) => (
                    <TableRow key={a.id} className={a.isActive ? '' : 'opacity-50'}>
                      <TableCell className="font-medium">{a.allergen}</TableCell>
                      <TableCell className="capitalize">{a.type.toLowerCase()}</TableCell>
                      <TableCell>
                        <SeverityBadge severity={a.severity} />
                      </TableCell>
                      <TableCell>{a.reaction ?? '—'}</TableCell>
                      <TableCell>{formatDate(a.createdAt)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="history" className="mt-4 flex flex-col gap-3">
          {canEditClinical && <div><AddHistoryDialog patientId={p.id} /></div>}
          {p.medicalHistory.length === 0 ? (
            <EmptyState>No medical history recorded.</EmptyState>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {p.medicalHistory.map((h) => (
                <Card key={h.id} size="sm">
                  <CardContent className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{h.condition}</span>
                      <Badge variant={h.status === 'ACTIVE' ? 'default' : 'secondary'}>{h.status === 'ACTIVE' ? 'Active' : 'Resolved'}</Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {historyTypeLabels[h.type]}
                      {h.diagnosedOn && ` · since ${formatDate(h.diagnosedOn)}`}
                    </span>
                    {h.notes && <p className="text-sm">{h.notes}</p>}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="medicines" className="mt-4 flex flex-col gap-3">
          {canEditClinical && <div><AddMedicationDialog patientId={p.id} /></div>}
          {p.medications.length === 0 ? (
            <EmptyState>No medicines recorded.</EmptyState>
          ) : (
            <Card className="py-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Medicine</TableHead>
                    <TableHead>Dose</TableHead>
                    <TableHead>Frequency</TableHead>
                    <TableHead>Period</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {p.medications.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell>
                        <span className="font-medium">{m.medicineName}</span>
                        {m.isPreferred && <Badge className="ml-2 border-transparent bg-primary/10 text-primary">Preferred</Badge>}
                        {m.notes && <div className="text-xs text-muted-foreground">{m.notes}</div>}
                      </TableCell>
                      <TableCell>{m.dosage ?? '—'}</TableCell>
                      <TableCell>{m.frequency ?? '—'}</TableCell>
                      <TableCell className="text-xs">
                        {m.startDate ? formatDate(m.startDate) : '—'}
                        {m.endDate && ` → ${formatDate(m.endDate)}`}
                      </TableCell>
                      <TableCell>{m.isCurrent ? <Badge>Current</Badge> : <Badge variant="secondary">Past</Badge>}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="vitals" className="mt-4 flex flex-col gap-3">
          {canEditClinical && <div><AddVitalsDialog patientId={p.id} /></div>}
          {p.vitals.length === 0 ? (
            <EmptyState>No vitals recorded.</EmptyState>
          ) : (
            <Card className="py-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Recorded</TableHead>
                    <TableHead>BP</TableHead>
                    <TableHead>Pulse</TableHead>
                    <TableHead>Temp °C</TableHead>
                    <TableHead>SpO₂</TableHead>
                    <TableHead>Weight</TableHead>
                    <TableHead>Sugar</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {p.vitals.map((v) => (
                    <TableRow key={v.id}>
                      <TableCell className="text-xs">{formatDateTime(v.recordedAt)}</TableCell>
                      <TableCell>{v.bpSystolic ? `${v.bpSystolic}/${v.bpDiastolic ?? '—'}` : '—'}</TableCell>
                      <TableCell>{v.pulse ?? '—'}</TableCell>
                      <TableCell>{v.temperatureC ?? '—'}</TableCell>
                      <TableCell>{v.spo2 ? `${v.spo2}%` : '—'}</TableCell>
                      <TableCell>{v.weightKg ? `${v.weightKg} kg` : '—'}</TableCell>
                      <TableCell>{v.bloodSugarMgDl ?? '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="lab" className="mt-4 flex flex-col gap-3">
          {p.labOrders.length === 0 ? (
            <EmptyState>No lab tests yet.</EmptyState>
          ) : (
            p.labOrders.map((o) => (
              <Card key={o.id} size="sm">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between text-sm">
                    <span>
                      {formatDateTime(o.orderedAt)} · {o.orderNumber}
                    </span>
                    <span className="flex items-center gap-2">
                      <LabStatusBadge status={o.status} />
                      {o.items.some((i) => i.status === 'COMPLETED') && (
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
                            <li key={r.parameterName}>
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

        <TabsContent value="rx" className="mt-4 flex flex-col gap-3">
          {p.prescriptions.length === 0 ? (
            <EmptyState>No prescriptions yet.</EmptyState>
          ) : (
            p.prescriptions.map((rx) => (
              <Card key={rx.id} size="sm">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between text-sm">
                    <span>
                      {formatDateTime(rx.createdAt)} · {rx.doctor.fullName}
                    </span>
                    <a href={`/print/prescription/${rx.id}`} target="_blank" rel="noreferrer" className="text-xs font-normal text-primary hover:underline">
                      Print
                    </a>
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col gap-1 text-sm">
                  {rx.items.map((i) => (
                    <p key={i.id}>
                      <span className="font-medium">{i.medicineName}</span>
                      <span className="text-muted-foreground">
                        {' '}
                        {[i.dosage, i.frequency, i.durationDays && `${i.durationDays} days`, i.instructions].filter(Boolean).join(' · ')}
                      </span>
                      {i.quantity != null && (
                        <Badge variant="outline" className="ml-2">
                          {i.dispensedQuantity}/{i.quantity} dispensed
                        </Badge>
                      )}
                    </p>
                  ))}
                  {rx.notes && <p className="text-muted-foreground">Advice: {rx.notes}</p>}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        <TabsContent value="visits" className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Consultations</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {p.visits.length === 0 ? (
                <p className="text-sm text-muted-foreground">No consultations yet.</p>
              ) : (
                p.visits.map((v) => (
                  <div key={v.id} className="rounded-lg border p-3">
                    <div className="flex justify-between gap-2 text-xs text-muted-foreground">
                      <span>{formatDateTime(v.visitDate)}</span>
                      <span>{v.doctor.fullName}</span>
                    </div>
                    {v.chiefComplaint && <p className="mt-1 text-sm"><span className="text-muted-foreground">Complaint: </span>{v.chiefComplaint}</p>}
                    {v.diagnosis && <p className="text-sm font-medium">{v.diagnosis}</p>}
                    {v.notes && <p className="mt-1 text-sm whitespace-pre-line">{v.notes}</p>}
                    {v.followUpDate && <p className="mt-1 text-xs text-primary">Follow-up: {formatDate(v.followUpDate)}</p>}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Appointments</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {p.appointments.length === 0 ? (
                <p className="text-sm text-muted-foreground">No appointments.</p>
              ) : (
                p.appointments.map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-2 rounded-lg border p-2 text-sm">
                    <div>
                      <div className="font-medium">
                        {formatDate(a.date)} · {formatTime(a.startTime)}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {a.doctor.fullName} · {a.doctor.specialty.name}
                      </div>
                    </div>
                    <AppointmentStatusBadge status={a.status} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function toFormValues(p: PatientDetail): PatientFormValues {
  return {
    ...emptyPatient,
    firstName: p.firstName,
    lastName: p.lastName ?? '',
    gender: p.gender,
    dateOfBirth: p.dateOfBirth?.slice(0, 10) ?? '',
    bloodGroup: p.bloodGroup,
    phone: p.phone,
    email: p.email ?? '',
    addressLine: p.addressLine ?? '',
    city: p.city ?? '',
    state: p.state ?? '',
    pincode: p.pincode ?? '',
    emergencyContactName: p.emergencyContactName ?? '',
    emergencyContactPhone: p.emergencyContactPhone ?? '',
    emergencyContactRelation: p.emergencyContactRelation ?? '',
    idProofType: p.idProofType ?? '',
    idProofLast4: p.idProofLast4 ?? '',
    notes: p.notes ?? '',
    consent: true,
  }
}
