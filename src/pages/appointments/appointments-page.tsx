import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarPlus, ChevronLeft, ChevronRight, Download, Globe, MoreHorizontal, Phone, UserRound } from 'lucide-react'
import { PrescriptionDialog } from '@/components/prescription-dialog'
import { downloadFile } from '@/lib/download'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { EmptyState, PageHeader } from '@/components/page-header'
import { SimpleSelect } from '@/components/simple-select'
import { AppointmentStatusBadge } from '@/components/status-badges'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { addDays, ageFrom, formatDayShort, formatTime, fullName, genderShort, statusLabels, todayIST, toOptions } from '@/lib/format'
import type { Appointment } from '@/lib/types'
import { doctorOptions, useDoctors } from '@/lib/use-doctors'
import { BookAppointmentDialog, CancelDialog, CheckInDialog, CompleteDialog, RescheduleDialog } from './appointment-dialogs'

type DialogKind = 'checkIn' | 'complete' | 'reschedule' | 'cancel' | 'prescribe'

export function AppointmentsPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const date = params.get('date') ?? todayIST()
  // Doctors see their own list by default.
  const doctorId = params.get('doctorId') ?? (user?.role === 'DOCTOR' ? user.doctorId : null) ?? ''
  const status = params.get('status') ?? ''
  const [active, setActive] = useState<{ kind: DialogKind; appointment: Appointment } | null>(null)
  const bookOpen = params.get('book') === '1'

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    setParams(next, { replace: true })
  }

  const { data: doctors } = useDoctors()
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['appointments', date, doctorId, status],
    queryFn: () => api<Appointment[]>(`/appointments?${new URLSearchParams({ date, ...(doctorId && { doctorId }), ...(status && { status }) })}`),
    refetchInterval: 30_000, // keep the front-desk queue fresh
  })

  const noShow = useMutation({
    mutationFn: (id: string) => api(`/appointments/${id}/no-show`, { method: 'POST' }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['appointments'] })
      toast.success('Marked as no-show')
    },
    onError: (e) => toast.error(e.message),
  })

  const canManage = user?.role === 'ADMIN' || user?.role === 'RECEPTIONIST' || user?.role === 'NURSE'
  const isToday = date === todayIST()
  const counts = (data ?? []).reduce<Record<string, number>>((acc, a) => ({ ...acc, [a.status]: (acc[a.status] ?? 0) + 1 }), {})

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Appointments"
        description={
          data &&
          (data.length === 0
            ? 'No appointments'
            : `${data.length} appointment${data.length === 1 ? '' : 's'} · ${counts.BOOKED ?? 0} waiting to arrive · ${counts.CHECKED_IN ?? 0} checked in · ${counts.COMPLETED ?? 0} completed`)
        }
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => downloadFile(`/exports/appointments.csv?date=${date}`, `appointments_${date}.csv`).catch((e) => toast.error(e.message))}
            >
              <Download /> Export
            </Button>
            {canManage && (
              <Button onClick={() => update({ book: '1' })}>
                <CalendarPlus /> Book appointment
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" aria-label="Previous day" onClick={() => update({ date: addDays(date, -1) })}>
            <ChevronLeft />
          </Button>
          <Input type="date" value={date} onChange={(e) => e.target.value && update({ date: e.target.value })} className="w-40" aria-label="Date" />
          <Button variant="outline" size="icon" aria-label="Next day" onClick={() => update({ date: addDays(date, 1) })}>
            <ChevronRight />
          </Button>
          {!isToday && (
            <Button variant="ghost" onClick={() => update({ date: null })}>
              Today
            </Button>
          )}
        </div>
        <span className="text-sm font-medium">{formatDayShort(date)}</span>
        <div className="ml-auto flex flex-wrap gap-2">
          <SimpleSelect
            className="w-64"
            value={doctorId || 'all'}
            onChange={(v) => update({ doctorId: v === 'all' ? null : v })}
            options={[{ value: 'all', label: 'All doctors' }, ...doctorOptions(doctors)]}
          />
          <SimpleSelect
            className="w-40"
            value={status || 'all'}
            onChange={(v) => update({ status: v === 'all' ? null : v })}
            options={[{ value: 'all', label: 'All statuses' }, ...toOptions(statusLabels)]}
          />
        </div>
      </div>

      {isError ? (
        <EmptyState>{error.message}</EmptyState>
      ) : isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : data.length === 0 ? (
        <EmptyState>No appointments for this day{doctorId || status ? ' with these filters' : ''}.</EmptyState>
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Token</TableHead>
                <TableHead className="w-24">Time</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead className="hidden md:table-cell">Doctor</TableHead>
                <TableHead className="hidden lg:table-cell">Reason</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((a) => {
                const ownAppointment = user?.role === 'DOCTOR' && user.doctorId === a.doctorId
                const actions = [
                  canManage && a.status === 'BOOKED' && isToday && { label: 'Check in', run: () => setActive({ kind: 'checkIn', appointment: a }) },
                  ownAppointment && a.status === 'CHECKED_IN' && { label: 'Write notes & complete', run: () => setActive({ kind: 'complete', appointment: a }) },
                  ownAppointment && a.patient && (a.status === 'CHECKED_IN' || a.status === 'COMPLETED') && { label: 'Write prescription', run: () => setActive({ kind: 'prescribe', appointment: a }) },
                  canManage && a.status === 'BOOKED' && { label: 'Reschedule', run: () => setActive({ kind: 'reschedule', appointment: a }) },
                  canManage && a.status === 'BOOKED' && date <= todayIST() && { label: 'Mark no-show', run: () => noShow.mutate(a.id) },
                  canManage && (a.status === 'BOOKED' || a.status === 'CHECKED_IN') && { label: 'Cancel', run: () => setActive({ kind: 'cancel', appointment: a }), danger: true },
                ].filter(Boolean) as { label: string; run: () => void; danger?: boolean }[]

                return (
                  <TableRow key={a.id} className={a.status === 'CANCELLED' ? 'opacity-60' : ''}>
                    <TableCell className="text-lg font-semibold tabular-nums">#{a.tokenNumber}</TableCell>
                    <TableCell className="tabular-nums">{formatTime(a.startTime)}</TableCell>
                    <TableCell>
                      {a.patient ? (
                        <Link to={`/patients/${a.patient.id}`} className="font-medium hover:underline">
                          {fullName(a.patient)}
                        </Link>
                      ) : (
                        <span className="font-medium">{a.bookingName}</span>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        {a.patient ? (
                          <span>
                            {a.patient.uhid} · {ageFrom(a.patient.dateOfBirth)}/{genderShort[a.patient.gender]}
                          </span>
                        ) : (
                          <Badge variant="outline" className="text-[10px]">
                            Not registered
                          </Badge>
                        )}
                        <span>{a.bookingPhone}</span>
                        {a.source === 'ONLINE' ? (
                          <Globe className="size-3" aria-label="Booked online" />
                        ) : a.source === 'PHONE' ? (
                          <Phone className="size-3" aria-label="Booked by phone" />
                        ) : (
                          <UserRound className="size-3" aria-label="Walk-in" />
                        )}
                        {a.type === 'FOLLOW_UP' && <Badge variant="secondary" className="text-[10px]">Follow-up</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div>{a.doctor.fullName}</div>
                      <div className="text-xs text-muted-foreground">{a.doctor.specialty.name}</div>
                    </TableCell>
                    <TableCell className="hidden max-w-48 truncate lg:table-cell" title={a.reason ?? undefined}>
                      {a.reason ?? '—'}
                    </TableCell>
                    <TableCell>
                      <AppointmentStatusBadge status={a.status} />
                    </TableCell>
                    <TableCell>
                      {actions.length > 0 && (
                        <DropdownMenu>
                          <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for token ${a.tokenNumber}`} />}>
                            <MoreHorizontal />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {actions.map((action, i) => (
                              <span key={action.label}>
                                {action.danger && i > 0 && <DropdownMenuSeparator />}
                                <DropdownMenuItem variant={action.danger ? 'destructive' : 'default'} onClick={action.run}>
                                  {action.label}
                                </DropdownMenuItem>
                              </span>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      <BookAppointmentDialog
        key={params.get('patientId') ?? 'new'}
        open={bookOpen}
        onOpenChange={(open) => update({ book: open ? '1' : null, patientId: open ? params.get('patientId') : null })}
        initialPatientId={params.get('patientId')}
        initialDate={date >= todayIST() ? date : todayIST()}
      />
      {active?.kind === 'checkIn' && <CheckInDialog appointment={active.appointment} onClose={() => setActive(null)} />}
      {active?.kind === 'complete' && <CompleteDialog appointment={active.appointment} onClose={() => setActive(null)} />}
      {active?.kind === 'reschedule' && <RescheduleDialog appointment={active.appointment} onClose={() => setActive(null)} />}
      {active?.kind === 'cancel' && <CancelDialog appointment={active.appointment} onClose={() => setActive(null)} />}
      {active?.kind === 'prescribe' && active.appointment.patient && (
        <PrescriptionDialog
          patient={{ id: active.appointment.patient.id, label: `${fullName(active.appointment.patient)} · ${active.appointment.patient.uhid}` }}
          appointmentId={active.appointment.id}
          onClose={() => setActive(null)}
        />
      )}
    </div>
  )
}
