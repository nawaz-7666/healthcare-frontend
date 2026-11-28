import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowLeft, CalendarCheck, CheckCircle2, Loader2, Stethoscope } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Brand } from '@/components/brand'
import { Field } from '@/components/page-header'
import { SlotPicker } from '@/components/slot-picker'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { api } from '@/lib/api'
import { addDays, dayShort, formatDate, formatDayShort, formatINR, formatTime, todayIST } from '@/lib/format'
import type { ScheduleSession, Specialty } from '@/lib/types'
import { cn } from '@/lib/utils'
import { scheduleLines } from './doctors/doctors-page'

interface PublicDoctor {
  id: string
  fullName: string
  qualification: string | null
  type: 'IN_HOUSE' | 'VISITING'
  consultationFee: number
  bio: string | null
  specialty: Specialty
  schedules: ScheduleSession[]
}

interface Confirmation {
  reference: string
  tokenNumber: number
  date: string
  startTime: string
  endTime: string
  doctor: { fullName: string; specialty: string }
}

const DAYS_SHOWN = 14
const cleanMobile = (v: string) => v.replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, '')

/** Public page — no login. Patients pick a doctor and a free slot and leave their contact details. */
export function BookAppointmentPage() {
  const [specialtyId, setSpecialtyId] = useState<string | null>(null)
  const [doctor, setDoctor] = useState<PublicDoctor | null>(null)
  const [date, setDate] = useState<string | null>(null)
  const [startTime, setStartTime] = useState<string | null>(null)
  const [details, setDetails] = useState({ name: '', phone: '', email: '', reason: '', consent: false, website: '' })
  const [error, setError] = useState<string | null>(null)

  const specialties = useQuery({ queryKey: ['public', 'specialties'], queryFn: () => api<Specialty[]>('/public/specialties') })
  const doctors = useQuery({ queryKey: ['public', 'doctors'], queryFn: () => api<PublicDoctor[]>('/public/doctors') })

  const book = useMutation({
    mutationFn: () =>
      api<Confirmation>('/public/appointments', {
        method: 'POST',
        body: JSON.stringify({
          doctorId: doctor!.id,
          date,
          startTime,
          name: details.name.trim(),
          phone: cleanMobile(details.phone),
          email: details.email.trim() || undefined,
          reason: details.reason.trim() || undefined,
          consent: details.consent,
          website: details.website,
        }),
      }),
    onError: (e) => {
      setError(e.message)
      setStartTime(null) // the slot may have just been taken: refresh choices
    },
  })

  const workingDays = new Set(doctor?.schedules.map((s) => s.dayOfWeek))
  const dates = Array.from({ length: DAYS_SHOWN }, (_, i) => addDays(todayIST(), i))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (details.name.trim().length < 2) return setError('Enter the patient name')
    if (!/^[6-9]\d{9}$/.test(cleanMobile(details.phone))) return setError('Enter a valid 10-digit mobile number')
    if (details.email.trim() && !/^\S+@\S+\.\S+$/.test(details.email.trim())) return setError('Enter a valid email or leave it empty')
    if (!details.consent) return setError('Please accept the consent statement to continue')
    book.mutate()
  }

  if (book.data) {
    const c = book.data
    return (
      <Shell>
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <CheckCircle2 className="mx-auto size-10 text-primary" aria-hidden />
            <CardTitle className="text-xl">Appointment booked</CardTitle>
            <CardDescription>Please arrive 10 minutes early and show this screen at reception.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="rounded-xl bg-primary/10 p-4">
              <p className="text-sm text-muted-foreground">Your token number</p>
              <p className="text-4xl font-bold text-primary">#{c.tokenNumber}</p>
            </div>
            <dl className="grid grid-cols-2 gap-2 text-left text-sm">
              <dt className="text-muted-foreground">Doctor</dt>
              <dd>{c.doctor.fullName}</dd>
              <dt className="text-muted-foreground">Department</dt>
              <dd>{c.doctor.specialty}</dd>
              <dt className="text-muted-foreground">Date</dt>
              <dd>{formatDate(c.date)}</dd>
              <dt className="text-muted-foreground">Time</dt>
              <dd>{formatTime(c.startTime)}</dd>
              <dt className="text-muted-foreground">Booking ref.</dt>
              <dd className="font-mono">{c.reference}</dd>
            </dl>
            <p className="text-xs text-muted-foreground">To cancel or change, please call the hospital reception.</p>
          </CardContent>
        </Card>
      </Shell>
    )
  }

  const visibleDoctors = (doctors.data ?? []).filter((d) => !specialtyId || d.specialty.id === specialtyId)

  return (
    <Shell>
      <div className="flex w-full max-w-3xl flex-col gap-6">
        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Book an appointment</h1>
          <p className="text-sm text-muted-foreground">Choose a doctor and a time. No account needed.</p>
        </div>

        {/* Step 1 & 2: doctor */}
        {!doctor ? (
          <section aria-labelledby="step-doctor" className="flex flex-col gap-3">
            <h2 id="step-doctor" className="font-medium">
              1. Choose a doctor
            </h2>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant={specialtyId ? 'outline' : 'default'} onClick={() => setSpecialtyId(null)}>
                All departments
              </Button>
              {specialties.data?.map((s) => (
                <Button key={s.id} size="sm" variant={specialtyId === s.id ? 'default' : 'outline'} onClick={() => setSpecialtyId(s.id)}>
                  {s.name}
                </Button>
              ))}
            </div>
            {doctors.isPending ? (
              <Skeleton className="h-40 w-full" />
            ) : doctors.isError ? (
              <p className="text-sm text-destructive">{doctors.error.message}</p>
            ) : visibleDoctors.length === 0 ? (
              <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                Online booking is not open yet. Please call the hospital to book an appointment.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {visibleDoctors.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setDoctor(d)
                      setDate(dates.find((x) => d.schedules.some((s) => s.dayOfWeek === new Date(`${x}T00:00:00Z`).getUTCDay())) ?? null)
                    }}
                    className="rounded-xl text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                  >
                    <Card className="h-full transition-colors hover:border-primary/50">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                          <Stethoscope className="size-4 text-primary" aria-hidden />
                          {d.fullName}
                        </CardTitle>
                        <CardDescription>
                          {d.specialty.name}
                          {d.qualification && ` · ${d.qualification}`}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="flex flex-col gap-1 text-sm">
                        <span>
                          Consultation fee <span className="font-medium">{formatINR(d.consultationFee)}</span>
                          {d.type === 'VISITING' && (
                            <Badge variant="outline" className="ml-2">
                              Visiting
                            </Badge>
                          )}
                        </span>
                        {scheduleLines(d.schedules).map((line) => (
                          <span key={line} className="text-xs text-muted-foreground">
                            {line}
                          </span>
                        ))}
                      </CardContent>
                    </Card>
                  </button>
                ))}
              </div>
            )}
          </section>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 rounded-xl border bg-background p-3">
              <div>
                <p className="font-medium">{doctor.fullName}</p>
                <p className="text-sm text-muted-foreground">
                  {doctor.specialty.name} · {formatINR(doctor.consultationFee)}
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => { setDoctor(null); setDate(null); setStartTime(null) }}>
                <ArrowLeft /> Change
              </Button>
            </div>

            {/* Step 3: date & time */}
            <section aria-labelledby="step-time" className="flex flex-col gap-3">
              <h2 id="step-time" className="font-medium">
                2. Choose a date and time
              </h2>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {dates.map((d) => {
                  const works = workingDays.has(new Date(`${d}T00:00:00Z`).getUTCDay())
                  return (
                    <button
                      key={d}
                      type="button"
                      disabled={!works}
                      onClick={() => { setDate(d); setStartTime(null) }}
                      className={cn(
                        'flex min-w-16 flex-col items-center rounded-lg border px-2 py-1.5 text-sm',
                        works ? 'hover:border-primary' : 'cursor-not-allowed opacity-40',
                        date === d && 'border-primary bg-primary text-primary-foreground',
                      )}
                      aria-pressed={date === d}
                      aria-label={formatDayShort(d)}
                    >
                      <span className="text-xs">{dayShort[new Date(`${d}T00:00:00Z`).getUTCDay()]}</span>
                      <span className="font-semibold">{Number(d.slice(8))}</span>
                    </button>
                  )
                })}
              </div>
              <SlotPicker publicMode doctorId={doctor.id} date={date} value={startTime} onChange={setStartTime} />
            </section>

            {/* Step 4: details */}
            {startTime && (
              <section aria-labelledby="step-details">
                <Card>
                  <CardHeader>
                    <CardTitle id="step-details" className="flex items-center gap-2 text-base">
                      <CalendarCheck className="size-4 text-primary" aria-hidden />
                      3. Your details — {formatDayShort(date!)} at {formatTime(startTime)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2">
                      <Field label="Patient name *" htmlFor="pb-name">
                        <Input id="pb-name" autoComplete="name" value={details.name} onChange={(e) => setDetails({ ...details, name: e.target.value })} autoFocus />
                      </Field>
                      <Field label="Mobile number *" htmlFor="pb-phone">
                        <Input id="pb-phone" type="tel" autoComplete="tel" inputMode="numeric" value={details.phone} onChange={(e) => setDetails({ ...details, phone: e.target.value })} />
                      </Field>
                      <Field label="Email (optional)" htmlFor="pb-email" hint="For appointment reminders.">
                        <Input id="pb-email" type="email" autoComplete="email" value={details.email} onChange={(e) => setDetails({ ...details, email: e.target.value })} />
                      </Field>
                      <Field label="Reason for visit (optional)" htmlFor="pb-reason">
                        <Input id="pb-reason" value={details.reason} onChange={(e) => setDetails({ ...details, reason: e.target.value })} />
                      </Field>
                      {/* Honeypot for bots: hidden from people and screen readers. */}
                      <input
                        type="text"
                        name="website"
                        tabIndex={-1}
                        autoComplete="off"
                        aria-hidden="true"
                        className="hidden"
                        value={details.website}
                        onChange={(e) => setDetails({ ...details, website: e.target.value })}
                      />
                      <label className="flex items-start gap-3 text-sm sm:col-span-2">
                        <Checkbox checked={details.consent} onCheckedChange={(c) => setDetails({ ...details, consent: c === true })} className="mt-0.5" />
                        <span>I agree that Vithara HealthCare may use these details to manage this appointment and contact me about it.</span>
                      </label>
                      {error && (
                        <p role="alert" className="text-sm text-destructive sm:col-span-2">
                          {error}
                        </p>
                      )}
                      <Button type="submit" size="lg" disabled={book.isPending} className="sm:col-span-2">
                        {book.isPending && <Loader2 className="animate-spin" aria-hidden />}
                        Confirm booking
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </section>
            )}
            {error && !startTime && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </>
        )}
      </div>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col items-center gap-6 bg-muted/40 p-4 pt-10">
      <Brand />
      {children}
      <Link to="/login" className="mt-auto text-sm text-muted-foreground hover:underline">
        Staff sign in
      </Link>
    </div>
  )
}
