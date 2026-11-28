import {
  BedDouble,
  CalendarDays,
  FlaskConical,
  LayoutDashboard,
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

const ALL: Role[] = ['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'NURSE', 'LAB_TECH', 'ACCOUNTANT']

export const navItems: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ALL },
  { to: '/appointments', label: 'Appointments', icon: CalendarDays, roles: ['RECEPTIONIST', 'DOCTOR', 'NURSE'], phase: 1 },
  { to: '/patients', label: 'Patients', icon: Users, roles: ['RECEPTIONIST', 'DOCTOR', 'NURSE', 'LAB_TECH', 'ACCOUNTANT'], phase: 1 },
  { to: '/doctors', label: 'Doctors', icon: Stethoscope, roles: ['RECEPTIONIST', 'DOCTOR', 'NURSE'], phase: 1 },
  { to: '/admissions', label: 'Admissions & Beds', icon: BedDouble, roles: ['RECEPTIONIST', 'DOCTOR', 'NURSE', 'ACCOUNTANT'], phase: 2 },
  { to: '/lab', label: 'Laboratory', icon: FlaskConical, roles: ['LAB_TECH', 'DOCTOR', 'NURSE', 'RECEPTIONIST'], phase: 2 },
  { to: '/billing', label: 'Billing', icon: ReceiptIndianRupee, roles: ['ACCOUNTANT', 'RECEPTIONIST'], phase: 2 },
  { to: '/staff', label: 'Staff & Access', icon: ShieldCheck, roles: [], phase: 1 },
]

export function navItemsFor(role: Role) {
  return navItems.filter((item) => role === 'ADMIN' || item.roles.includes(role))
}
