import type { AllergySeverity, AppointmentStatus, BloodGroup, Gender, HistoryType } from './types'

const TZ = 'Asia/Kolkata'

/** "2026-11-28" or an ISO timestamp → "28 Nov 2026" (calendar dates are not shifted by timezone). */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const dateOnly = value.slice(0, 10)
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${dateOnly}T00:00:00Z`),
  )
}

/** "2026-11-28" → "Sat, 28 Nov" */
export function formatDayShort(dateOnly: string): string {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${dateOnly.slice(0, 10)}T00:00:00Z`),
  )
}

/** ISO timestamp → "28 Nov 2026, 4:05 pm" in India time */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: TZ }).format(new Date(value))
}

/** "17:30" → "5:30 pm" */
export function formatTime(time: string): string {
  const [h, m] = time.split(':').map(Number)
  const suffix = h >= 12 ? 'pm' : 'am'
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${suffix}`
}

/** Paise → "₹1,500" (or "₹1,500.50") */
export function formatINR(paise: number | null | undefined): string {
  if (paise == null) return '—'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paise / 100)
}

/** Today's date in India as "YYYY-MM-DD", optionally shifted by whole days. */
export function todayIST(offsetDays = 0): string {
  const d = new Date(Date.now() + 5.5 * 3600 * 1000)
  d.setUTCDate(d.getUTCDate() + offsetDays)
  return d.toISOString().slice(0, 10)
}

export function addDays(dateOnly: string, days: number): string {
  const d = new Date(`${dateOnly}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function ageFrom(dateOfBirth: string | null | undefined): string {
  if (!dateOfBirth) return '—'
  const dob = new Date(`${dateOfBirth.slice(0, 10)}T00:00:00Z`)
  const today = new Date(`${todayIST()}T00:00:00Z`)
  let years = today.getUTCFullYear() - dob.getUTCFullYear()
  const beforeBirthday =
    today.getUTCMonth() < dob.getUTCMonth() || (today.getUTCMonth() === dob.getUTCMonth() && today.getUTCDate() < dob.getUTCDate())
  if (beforeBirthday) years--
  if (years >= 2) return `${years} y`
  const months = (today.getUTCFullYear() - dob.getUTCFullYear()) * 12 + today.getUTCMonth() - dob.getUTCMonth() - (today.getUTCDate() < dob.getUTCDate() ? 1 : 0)
  return `${Math.max(months, 0)} m`
}

export function fullName(p: { firstName: string; lastName?: string | null }): string {
  return [p.firstName, p.lastName].filter(Boolean).join(' ')
}

export const genderLabels: Record<Gender, string> = { MALE: 'Male', FEMALE: 'Female', OTHER: 'Other' }
export const genderShort: Record<Gender, string> = { MALE: 'M', FEMALE: 'F', OTHER: 'O' }

export const bloodGroupLabels: Record<BloodGroup, string> = {
  A_POS: 'A+', A_NEG: 'A−', B_POS: 'B+', B_NEG: 'B−', AB_POS: 'AB+', AB_NEG: 'AB−', O_POS: 'O+', O_NEG: 'O−', UNKNOWN: 'Unknown',
}

export const severityLabels: Record<AllergySeverity, string> = {
  MILD: 'Mild', MODERATE: 'Moderate', SEVERE: 'Severe', LIFE_THREATENING: 'Life-threatening',
}

export const historyTypeLabels: Record<HistoryType, string> = {
  CHRONIC_CONDITION: 'Chronic condition', PAST_ILLNESS: 'Past illness', SURGERY: 'Surgery', FAMILY_HISTORY: 'Family history', OTHER: 'Other',
}

export const statusLabels: Record<AppointmentStatus, string> = {
  BOOKED: 'Booked', CHECKED_IN: 'Checked in', COMPLETED: 'Completed', CANCELLED: 'Cancelled', NO_SHOW: 'No-show',
}

export const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const dayShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export const toOptions = <K extends string>(labels: Record<K, string>) =>
  (Object.entries(labels) as [K, string][]).map(([value, label]) => ({ value, label }))

/** Converts the error a form submit caught into a readable message. */
export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong'
}

export const paymentModeLabels = { CASH: 'Cash', UPI: 'UPI', CARD: 'Card', BANK_TRANSFER: 'Bank transfer' } as const
export const billStatusLabels = { DRAFT: 'Draft', FINALIZED: 'Unpaid', PARTIALLY_PAID: 'Part paid', PAID: 'Paid', CANCELLED: 'Cancelled' } as const
export const labStatusLabels = { ORDERED: 'Ordered', SAMPLE_COLLECTED: 'Sample collected', IN_PROGRESS: 'In progress', COMPLETED: 'Completed', CANCELLED: 'Cancelled' } as const
export const roomTypeLabels = { GENERAL: 'General ward', SEMI_PRIVATE: 'Semi-private', PRIVATE: 'Private' } as const
export const dischargeTypeLabels = { NORMAL: 'Normal discharge', LAMA: 'Left against medical advice', REFERRED: 'Referred elsewhere', DEATH: 'Death' } as const

/** Rupees typed by a person ("1,500.50") → paise, or null if not a valid amount. */
export function rupeesToPaise(text: string): number | null {
  const n = Number(text.replace(/[₹,\s]/g, ''))
  if (text.trim() === '' || Number.isNaN(n) || n < 0) return null
  return Math.round(n * 100)
}

/** Days between admission and discharge/now, counting both ends (matches the billing rule). */
export function stayDays(admittedAt: string, dischargedAt?: string | null): number {
  const toDay = (iso: string) => new Date(new Date(iso).getTime() + 5.5 * 3600e3).toISOString().slice(0, 10)
  const a = new Date(`${toDay(admittedAt)}T00:00:00Z`).getTime()
  const b = new Date(`${toDay(dischargedAt ?? new Date().toISOString())}T00:00:00Z`).getTime()
  return Math.round((b - a) / 86_400_000) + 1
}

/** "Amoxicillin 500" + "500 mg" → "Amoxicillin 500" (no repeated strength); "Calamine" + "8%" → "Calamine 8%". */
export function medicineLabel(name: string, strength: string | null | undefined): string {
  if (!strength) return name
  const number = strength.match(/\d+(\.\d+)?/)?.[0]
  return number && name.includes(number) ? name : `${name} ${strength}`
}
