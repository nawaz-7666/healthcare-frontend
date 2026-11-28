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
  labOrders: {
    id: string
    orderNumber: string
    orderedAt: string
    status: 'ORDERED' | 'SAMPLE_COLLECTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
    items: {
      id: string
      status: 'ORDERED' | 'SAMPLE_COLLECTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
      completedAt: string | null
      labTest: { name: string; code: string }
      results: { parameterName: string; value: string; unit: string | null; referenceRange: string | null; flag: 'NORMAL' | 'LOW' | 'HIGH' | 'CRITICAL' | 'ABNORMAL' }[]
    }[]
  }[]
  prescriptions: {
    id: string
    createdAt: string
    notes: string | null
    doctor: { fullName: string }
    items: { id: string; medicineName: string; dosage: string | null; frequency: string | null; durationDays: number | null; quantity: number | null; dispensedQuantity: number; instructions: string | null }[]
  }[]
  admissions: {
    id: string
    admissionNumber: string
    admittedAt: string
    dischargedAt: string | null
    status: 'ADMITTED' | 'DISCHARGED' | 'CANCELLED'
    provisionalDiagnosis: string | null
    finalDiagnosis: string | null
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

// ── Phase 2: admissions, lab, billing ──

export type PaymentMode = 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER'
export type BillStatus = 'DRAFT' | 'FINALIZED' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED'
export type LabStatus = 'ORDERED' | 'SAMPLE_COLLECTED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
export type ResultFlag = 'NORMAL' | 'LOW' | 'HIGH' | 'CRITICAL' | 'ABNORMAL'
export type RoomType = 'GENERAL' | 'SEMI_PRIVATE' | 'PRIVATE'

export interface PatientRef {
  id: string
  uhid: string
  firstName: string
  lastName: string | null
  gender: Gender
  dateOfBirth: string | null
  phone: string
}

export interface BoardRoom {
  id: string
  roomNumber: string
  type: RoomType
  floor: number | null
  dailyCharge: number
  nursingChargePerDay: number
  beds: {
    id: string
    bedNumber: string
    status: 'AVAILABLE' | 'OCCUPIED' | 'MAINTENANCE' | 'RESERVED'
    current: { id: string; admissionNumber: string; admittedAt: string; patient: PatientRef; admittingDoctor: { fullName: string } } | null
  }[]
}

export interface AdmissionSummary {
  id: string
  admissionNumber: string
  admittedAt: string
  dischargedAt: string | null
  status: 'ADMITTED' | 'DISCHARGED' | 'CANCELLED'
  reason: string | null
  provisionalDiagnosis: string | null
  patient: PatientRef
  admittingDoctor: { id: string; fullName: string }
  currentBed: { bedNumber: string; room: { roomNumber: string; type: RoomType } } | null
}

export interface Payment {
  id: string
  receiptNumber: string
  type: 'PAYMENT' | 'ADVANCE' | 'REFUND'
  mode: PaymentMode
  amount: number
  referenceNumber: string | null
  receivedAt: string
  notes: string | null
  billId: string | null
}

export interface AdmissionDetail extends Omit<AdmissionSummary, 'currentBed' | 'patient'> {
  finalDiagnosis: string | null
  dischargeType: 'NORMAL' | 'LAMA' | 'REFERRED' | 'DEATH' | null
  dischargeSummary: string | null
  patient: PatientRef & { bloodGroup: BloodGroup; allergies: { allergen: string; severity: AllergySeverity }[] }
  admittingDoctor: { id: string; fullName: string; specialty: { name: string } }
  bedAssignments: {
    id: string
    assignedAt: string
    releasedAt: string | null
    dailyCharge: number
    nursingChargePerDay: number
    reason: string | null
    bed: { id: string; bedNumber: string; room: { roomNumber: string; type: RoomType } }
  }[]
  doctorVisits: { id: string; visitedAt: string; fee: number; notes: string | null; doctor: { id: string; fullName: string } }[]
  payments: Payment[]
  bills: { id: string; billNumber: string; status: BillStatus; totalAmount: number; paidAmount: number }[]
}

export interface LabParameter {
  id: string
  name: string
  unit: string | null
  refLow: string | null
  refHigh: string | null
  referenceText: string | null
  sortOrder: number
}

export interface LabTest {
  id: string
  code: string
  name: string
  category: string
  sampleType: string | null
  price: number
  turnaroundHours: number | null
  isActive: boolean
  parameters: LabParameter[]
}

export interface LabResult {
  id: string
  parameterId: string | null
  parameterName: string
  value: string
  unit: string | null
  referenceRange: string | null
  flag: ResultFlag
}

export interface LabOrder {
  id: string
  orderNumber: string
  status: LabStatus
  orderedAt: string
  notes: string | null
  patient: PatientRef
  orderedByDoctor: { id: string; fullName: string } | null
  admission: { id: string; admissionNumber: string } | null
  items: {
    id: string
    status: LabStatus
    price: number
    sampleCollectedAt: string | null
    completedAt: string | null
    labTest: LabTest
    results: LabResult[]
  }[]
}

export interface BillItem {
  id: string
  category: string
  description: string
  serviceDate: string
  quantity: string
  unitPrice: number
  discountAmount: number
  taxRatePercent: string
  taxAmount: number
  amount: number
  sourceType: string | null
}

export interface Bill {
  id: string
  billNumber: string
  type: 'OPD' | 'IPD' | 'LAB' | 'PHARMACY'
  status: BillStatus
  subtotal: number
  discountAmount: number
  taxAmount: number
  totalAmount: number
  paidAmount: number
  notes: string | null
  finalizedAt: string | null
  createdAt: string
  patient: PatientRef & { addressLine?: string | null; city?: string | null }
  admission: { id: string; admissionNumber: string; admittedAt?: string; dischargedAt?: string | null; status?: string } | null
  items?: BillItem[]
  payments?: Payment[]
}

export interface ServiceCharge {
  id: string
  code: string
  name: string
  category: 'PROCEDURE' | 'NURSING' | 'CONSUMABLE' | 'OTHER'
  price: number
  gstRatePercent: string
  isActive: boolean
}

export interface HospitalProfile {
  name: string
  tagline: string | null
  addressLine: string | null
  city: string | null
  state: string | null
  pincode: string | null
  phone: string | null
  email: string | null
  gstin: string | null
  registrationNumber: string | null
}

// ── Phase 3: pharmacy, prescriptions, settings ──

export interface MedicineBatch {
  id: string
  batchNumber: string
  expiryDate: string
  quantity: number
  purchasePrice: number | null
  receivedAt: string
}

export interface Medicine {
  id: string
  name: string
  genericName: string | null
  form: string | null
  strength: string | null
  unitPrice: number
  gstRatePercent: string
  reorderLevel: number
  isActive: boolean
  stock: number
  expiredStock: number
  nextExpiry: string | null
  batches: MedicineBatch[]
}

export interface PrescriptionItem {
  id: string
  medicineId: string | null
  medicineName: string
  dosage: string | null
  frequency: string | null
  durationDays: number | null
  quantity: number | null
  dispensedQuantity: number
  instructions: string | null
  medicine?: { id: string; name: string; strength: string | null; unitPrice: number } | null
}

export interface Prescription {
  id: string
  createdAt: string
  notes: string | null
  patient: PatientRef & { allergies?: { allergen: string; severity: AllergySeverity }[] }
  doctor: { id: string; fullName: string; qualification: string | null; registrationNumber: string | null; specialty: { name: string } }
  admission: { id: string; admissionNumber: string; status: string } | null
  items: PrescriptionItem[]
}

export interface AllergyWarning {
  medicine: string
  allergen: string
  severity: AllergySeverity
}

export interface RoomWithBeds {
  id: string
  roomNumber: string
  type: RoomType
  floor: number | null
  dailyCharge: number
  nursingChargePerDay: number
  isActive: boolean
  beds: { id: string; bedNumber: string; status: string }[]
}
