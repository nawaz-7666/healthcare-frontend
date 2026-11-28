export type Role = 'ADMIN' | 'DOCTOR' | 'RECEPTIONIST' | 'NURSE' | 'LAB_TECH' | 'ACCOUNTANT' | 'PHARMACIST'

export interface AuthUser {
  id: string
  email: string
  fullName: string
  role: Role
  doctorId: string | null
  mustChangePassword: boolean
}

export const roleLabels: Record<Role, string> = {
  ADMIN: 'Administrator',
  DOCTOR: 'Doctor',
  RECEPTIONIST: 'Receptionist',
  NURSE: 'Nurse',
  LAB_TECH: 'Lab Technician',
  ACCOUNTANT: 'Accountant',
  PHARMACIST: 'Pharmacist',
}
