import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { todayIST } from '@/lib/format'
import { navItemsFor } from '@/lib/navigation'
import { roleLabels, type AuthUser } from '@/lib/roles'
import type { Appointment } from '@/lib/types'

function greeting(now: Date) {
  const hour = Number(new Intl.DateTimeFormat('en-IN', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }).format(now))
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function TodayCard({ user }: { user: AuthUser }) {
  const doctorFilter = user.role === 'DOCTOR' && user.doctorId ? `&doctorId=${user.doctorId}` : ''
  const { data } = useQuery({
    queryKey: ['appointments', todayIST(), user.role === 'DOCTOR' ? user.doctorId : '', ''],
    queryFn: () => api<Appointment[]>(`/appointments?date=${todayIST()}${doctorFilter}`),
    refetchInterval: 60_000,
  })
  const count = (status: Appointment['status']) => data?.filter((a) => a.status === status).length ?? 0
  const stats = [
    { label: 'Waiting to arrive', value: count('BOOKED') },
    { label: 'Checked in', value: count('CHECKED_IN') },
    { label: 'Completed', value: count('COMPLETED') },
  ]
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{user.role === 'DOCTOR' ? 'Your patients today' : "Today's appointments"}</CardTitle>
        <CardDescription>
          <Link to="/appointments" className="text-primary hover:underline">
            Open appointments →
          </Link>
        </CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-3 gap-4">
          {stats.map((s) => (
            <div key={s.label}>
              <dd className="text-3xl font-semibold tabular-nums">{data ? s.value : '–'}</dd>
              <dt className="text-xs text-muted-foreground">{s.label}</dt>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  )
}

export function DashboardPage() {
  const { user } = useAuth()
  const [now] = useState(() => new Date())
  if (!user) return null
  const today = new Intl.DateTimeFormat('en-IN', { dateStyle: 'full', timeZone: 'Asia/Kolkata' }).format(now)
  const modules = navItemsFor(user.role).filter((item) => item.to !== '/')
  const seesAppointments = ['ADMIN', 'RECEPTIONIST', 'DOCTOR', 'NURSE'].includes(user.role)

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted-foreground">{today}</p>
        <h1 className="text-2xl font-semibold tracking-tight">{`${greeting(now)}, ${user.role === 'DOCTOR' ? user.fullName : user.fullName.split(' ')[0]}`}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Signed in as <Badge variant="secondary">{roleLabels[user.role]}</Badge>
        </p>
      </div>

      {seesAppointments && <TodayCard user={user} />}

      <section aria-labelledby="modules-heading" className="flex flex-col gap-3">
        <h2 id="modules-heading" className="text-sm font-medium text-muted-foreground">
          Your modules
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((item) => (
            <Link key={item.to} to={item.to} className="group rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
              <Card className="h-full transition-colors group-hover:border-primary/40">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <item.icon className="size-4 text-primary" aria-hidden />
                    {item.label}
                  </CardTitle>
                  <CardDescription>{item.phase ? `Coming in Phase ${item.phase}` : 'Open'}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
