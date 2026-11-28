import {
  BedDouble,
  CalendarDays,
  FlaskConical,
  LayoutDashboard,
  Pill,
  Settings,
  ReceiptIndianRupee,
  ShieldCheck,
  Stethoscope,
  Users,
  type LucideIcon,
} from 'lucide-react'
import type { Role } from './roles'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  /** Roles that see this item. Admins see everything. */
  roles: Role[]
  /** Which build phase delivers the page (shown as "coming soon" until then). */
  phase?: 1 | 2 | 3
}

const ALL: Role[] = ['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'NURSE', 'LAB_TECH', 'ACCOUNTANT', 'PHARMACIST']

export const navItems: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ALL },
  { to: '/appointments', label: 'Appointments', icon: CalendarDays, roles: ['RECEPTIONIST', 'DOCTOR', 'NURSE'] },
  { to: '/patients', label: 'Patients', icon: Users, roles: ['RECEPTIONIST', 'DOCTOR', 'NURSE', 'LAB_TECH', 'ACCOUNTANT', 'PHARMACIST'] },
  { to: '/doctors', label: 'Doctors', icon: Stethoscope, roles: ['RECEPTIONIST', 'DOCTOR', 'NURSE', 'LAB_TECH', 'ACCOUNTANT'] },
  { to: '/admissions', label: 'Admissions & Beds', icon: BedDouble, roles: ['RECEPTIONIST', 'DOCTOR', 'NURSE', 'ACCOUNTANT'] },
  { to: '/lab', label: 'Laboratory', icon: FlaskConical, roles: ['LAB_TECH', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'ACCOUNTANT'] },
  { to: '/pharmacy', label: 'Pharmacy', icon: Pill, roles: ['PHARMACIST', 'DOCTOR', 'NURSE'] },
  { to: '/billing', label: 'Billing', icon: ReceiptIndianRupee, roles: ['ACCOUNTANT', 'RECEPTIONIST'] },
  { to: '/staff', label: 'Staff & Access', icon: ShieldCheck, roles: [] },
  { to: '/settings', label: 'Hospital settings', icon: Settings, roles: [] },
]

export function navItemsFor(role: Role) {
  return navItems.filter((item) => role === 'ADMIN' || item.roles.includes(role))
}
