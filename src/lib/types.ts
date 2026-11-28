import type { Role } from './roles'

export type Gender = 'MALE' | 'FEMALE' | 'OTHER'
export type BloodGroup = 'A_POS' | 'A_NEG' | 'B_POS' | 'B_NEG' | 'AB_POS' | 'AB_NEG' | 'O_POS' | 'O_NEG' | 'UNKNOWN'
export type AllergySeverity = 'MILD' | 'MODERATE' | 'SEVERE' | 'LIFE_THREATENING'
export type AllergyType = 'DRUG' | 'FOOD' | 'ENVIRONMENTAL' | 'OTHER'
export type HistoryType = 'CHRONIC_CONDITION' | 'PAST_ILLNESS' | 'SURGERY' | 'FAMILY_HISTORY' | 'OTHER'
export type AppointmentStatus = 'BOOKED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW'

export interface PatientSummary {
  id: string
  uhid: string
  firstName: string
  lastName: string | null
  gender: Gender
  dateOfBirth: string | null
  phone: string
  city: string | null
  bloodGroup: BloodGroup
  createdAt: string
  allergies: { allergen: string; severity: AllergySeverity }[]
}

export interface Paged<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface Allergy {
  id: string
  allergen: string
  type: AllergyType
  severity: AllergySeverity
  reaction: string | null
  isActive: boolean
  createdAt: string
}

export interface HistoryEntry {
  id: string
  type: HistoryType
  condition: string
  status: 'ACTIVE' | 'RESOLVED'
  diagnosedOn: string | null
  notes: string | null
}

export interface Medication {
  id: string
  medicineName: string
  dosage: string | null
  frequency: string | null
  route: string | null
  startDate: string | null
  endDate: string | null
  isCurrent: boolean
  isPreferred: boolean
  notes: string | null
}

export interface Vital {
  id: string
  recordedAt: string
  bpSystolic: number | null
  bpDiastolic: number | null
  pulse: number | null
  temperatureC: string | null
  spo2: number | null
  respiratoryRate: number | null
  weightKg: string | null
  heightCm: string | null
  bloodSugarMgDl: number | null
  notes: string | null
}

export interface PatientDetail extends Omit<PatientSummary, 'allergies'> {
  email: string | null
  addressLine: string | null
  state: string | null
  pincode: string | null
  emergencyContactName: string | null
  emergencyContactPhone: string | null
  emergencyContactRelation: string | null
  idProofType: string | null
  idProofLast4: string | null
  consentGivenAt: string | null
  notes: string | null
  allergies: Allergy[]
  medicalHistory: HistoryEntry[]
  medications: Medication[]
  vitals: Vital[]
  appointments: {
    id: string
    date: string
    startTime: string
    tokenNumber: number
    status: AppointmentStatus
    type: 'NEW' | 'FOLLOW_UP'
    reason: string | null
    doctor: { id: string; fullName: string; specialty: { name: string } }
  }[]
  visits: {
    id: string
    visitDate: string
    chiefComplaint: string | null
    diagnosis: string | null
    notes: string | null
    followUpDate: string | null
    doctor: { fullName: string }
  }[]
}

export interface Specialty {
  id: string
  name: string
  description?: string | null
}

export interface ScheduleSession {
  id?: string
  dayOfWeek: number
  startTime: string
  endTime: string
}

export interface Doctor {
  id: string
  fullName: string
  type: 'IN_HOUSE' | 'VISITING'
  qualification: string | null
  registrationNumber: string | null
  phone: string | null
  email: string | null
  consultationFee: number
  followUpFee: number | null
  ipVisitFee: number
  slotDurationMinutes: number
  bio: string | null
  isActive: boolean
  specialty: Specialty
  schedules: ScheduleSession[]
  user: { id: string; email: string; isActive: boolean } | null
  leaves?: { id: string; date: string; reason: string | null }[]
}

export interface Slot {
  startTime: string
  endTime: string
  available: boolean
}

export interface DaySlots {
  date: string
  onLeave: boolean
  slotDurationMinutes: number
  slots: Slot[]
}

export interface Appointment {
  id: string
  date: string
  startTime: string
  endTime: string
  tokenNumber: number
  status: AppointmentStatus
  type: 'NEW' | 'FOLLOW_UP'
  source: 'ONLINE' | 'PHONE' | 'WALK_IN'
  reason: string | null
  bookingName: string
  bookingPhone: string
  bookingEmail: string | null
  cancellationReason: string | null
  patientId: string | null
  doctorId: string
  doctor: { id: string; fullName: string; specialty: { name: string } }
  patient: { id: string; uhid: string; firstName: string; lastName: string | null; phone: string; gender: Gender; dateOfBirth: string | null } | null
}

export interface StaffMember {
  id: string
  email: string
  fullName: string
  phone: string | null
  role: Role
  isActive: boolean
  mustChangePassword: boolean
  lastLoginAt: string | null
  createdAt: string
  doctor: { id: string; fullName: string } | null
}
