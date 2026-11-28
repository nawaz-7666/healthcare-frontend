import { CalendarOff, CalendarRange, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { EmptyState, PageHeader } from '@/components/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/lib/auth'
import { dayShort, formatINR, formatTime } from '@/lib/format'
import type { Doctor, ScheduleSession } from '@/lib/types'
import { useDoctors } from '@/lib/use-doctors'
import { DoctorProfileDialog, LeaveDialog, ScheduleDialog } from './doctor-dialogs'

/** Groups sessions as "Mon–Sat 10:00 am–1:00 pm" style lines. */
export function scheduleLines(sessions: Pick<ScheduleSession, 'dayOfWeek' | 'startTime' | 'endTime'>[]) {
  const byTime = new Map<string, number[]>()
  for (const s of sessions) {
    const key = `${s.startTime}-${s.endTime}`
    byTime.set(key, [...(byTime.get(key) ?? []), s.dayOfWeek])
  }
  return [...byTime.entries()].map(([key, days]) => {
    const [start, end] = key.split('-')
    const sorted = [...new Set(days)].sort((a, b) => a - b)
    const consecutive = sorted.length > 2 && sorted.every((d, i) => i === 0 || d === sorted[i - 1] + 1)
    const dayText = consecutive ? `${dayShort[sorted[0]]}–${dayShort[sorted.at(-1)!]}` : sorted.map((d) => dayShort[d]).join(', ')
    return `${dayText} · ${formatTime(start)}–${formatTime(end)}`
  })
}

export function DoctorsPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const canLeave = isAdmin || user?.role === 'RECEPTIONIST'
  const [showInactive, setShowInactive] = useState(false)
  const { data, isPending, isError, error } = useDoctors(isAdmin && showInactive)
  const [dialog, setDialog] = useState<{ kind: 'profile' | 'schedule' | 'leave'; doctor?: Doctor } | null>(null)

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Doctors"
        description="Consultation fees, visiting days and leave."
        actions={
          isAdmin && (
            <>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={showInactive} onCheckedChange={(c) => setShowInactive(c === true)} /> Show inactive
              </label>
              <Button onClick={() => setDialog({ kind: 'profile' })}>
                <Plus /> Add doctor
              </Button>
            </>
          )
        }
      />
      {isError ? (
        <EmptyState>{error.message}</EmptyState>
      ) : isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : data.length === 0 ? (
        <EmptyState>No doctors yet.</EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((d) => (
            <Card key={d.id} className={d.isActive ? '' : 'opacity-60'}>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                  {d.fullName}
                  <Badge variant={d.type === 'VISITING' ? 'outline' : 'secondary'}>{d.type === 'VISITING' ? 'Visiting' : 'In-house'}</Badge>
                  {!d.isActive && <Badge variant="destructive">Inactive</Badge>}
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  {d.specialty.name}
                  {d.qualification && ` · ${d.qualification}`}
                </p>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm">
                <dl className="grid grid-cols-3 gap-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">Consultation</dt>
                    <dd className="font-medium">{formatINR(d.consultationFee)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Follow-up</dt>
                    <dd className="font-medium">{formatINR(d.followUpFee)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">IPD visit</dt>
                    <dd className="font-medium">{formatINR(d.ipVisitFee)}</dd>
                  </div>
                </dl>
                <div>
                  <p className="text-xs text-muted-foreground">Visiting hours ({d.slotDurationMinutes}-min slots)</p>
                  {d.schedules.length === 0 ? (
                    <p className="text-amber-700">No schedule set</p>
                  ) : (
                    <ul>
                      {scheduleLines(d.schedules).map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  )}
                </div>
                {isAdmin && <p className="text-xs text-muted-foreground">{d.user ? `Login: ${d.user.email}` : 'No login account'}</p>}
              </CardContent>
              {(isAdmin || canLeave) && (
                <CardFooter className="flex flex-wrap gap-2">
                  {isAdmin && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'profile', doctor: d })}>
                        <Pencil /> Edit
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'schedule', doctor: d })}>
                        <CalendarRange /> Schedule
                      </Button>
                    </>
                  )}
                  {canLeave && (
                    <Button size="sm" variant="outline" onClick={() => setDialog({ kind: 'leave', doctor: d })}>
                      <CalendarOff /> Leave
                    </Button>
                  )}
                </CardFooter>
              )}
            </Card>
          ))}
        </div>
      )}

      {dialog?.kind === 'profile' && <DoctorProfileDialog key={dialog.doctor?.id ?? 'new'} doctor={dialog.doctor} open onClose={() => setDialog(null)} />}
      {dialog?.kind === 'schedule' && dialog.doctor && <ScheduleDialog doctor={dialog.doctor} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'leave' && dialog.doctor && <LeaveDialog doctor={dialog.doctor} onClose={() => setDialog(null)} />}
    </div>
  )
}
