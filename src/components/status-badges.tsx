import { TriangleAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { billStatusLabels, labStatusLabels, severityLabels, statusLabels } from '@/lib/format'
import type { AllergySeverity, AppointmentStatus, BillStatus, LabStatus, ResultFlag } from '@/lib/types'
import { cn } from '@/lib/utils'

const statusStyles: Record<AppointmentStatus, string> = {
  BOOKED: 'bg-sky-100 text-sky-800',
  CHECKED_IN: 'bg-amber-100 text-amber-900',
  COMPLETED: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-muted text-muted-foreground line-through',
  NO_SHOW: 'bg-rose-100 text-rose-800',
}

export function AppointmentStatusBadge({ status }: { status: AppointmentStatus }) {
  return <Badge className={cn('border-transparent', statusStyles[status])}>{statusLabels[status]}</Badge>
}

const severityStyles: Record<AllergySeverity, string> = {
  MILD: 'bg-muted text-foreground',
  MODERATE: 'bg-amber-100 text-amber-900',
  SEVERE: 'bg-rose-100 text-rose-800',
  LIFE_THREATENING: 'bg-rose-600 text-white',
}

export function SeverityBadge({ severity }: { severity: AllergySeverity }) {
  return <Badge className={cn('border-transparent', severityStyles[severity])}>{severityLabels[severity]}</Badge>
}

/** Compact red flag for serious allergies, shown wherever the patient appears. */
export function AllergyFlag({ allergies }: { allergies: { allergen: string; severity: AllergySeverity }[] }) {
  if (allergies.length === 0) return null
  return (
    <Badge className="gap-1 border-transparent bg-rose-100 text-rose-800" title={allergies.map((a) => a.allergen).join(', ')}>
      <TriangleAlert className="size-3" aria-hidden />
      Allergy: {allergies.map((a) => a.allergen).join(', ')}
    </Badge>
  )
}

const billStyles: Record<BillStatus, string> = {
  DRAFT: 'bg-muted text-foreground',
  FINALIZED: 'bg-rose-100 text-rose-800',
  PARTIALLY_PAID: 'bg-amber-100 text-amber-900',
  PAID: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-muted text-muted-foreground line-through',
}

export function BillStatusBadge({ status }: { status: BillStatus }) {
  return <Badge className={cn('border-transparent', billStyles[status])}>{billStatusLabels[status]}</Badge>
}

const labStyles: Record<LabStatus, string> = {
  ORDERED: 'bg-sky-100 text-sky-800',
  SAMPLE_COLLECTED: 'bg-violet-100 text-violet-800',
  IN_PROGRESS: 'bg-amber-100 text-amber-900',
  COMPLETED: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-muted text-muted-foreground line-through',
}

export function LabStatusBadge({ status }: { status: LabStatus }) {
  return <Badge className={cn('border-transparent', labStyles[status])}>{labStatusLabels[status]}</Badge>
}

/** Result flag next to a lab value; nothing for normal values. */
export function ResultFlagMark({ flag }: { flag: ResultFlag }) {
  if (flag === 'NORMAL') return null
  const style = flag === 'CRITICAL' ? 'bg-rose-600 text-white' : flag === 'ABNORMAL' ? 'bg-amber-100 text-amber-900' : 'bg-rose-100 text-rose-800'
  const label = flag === 'LOW' ? 'L' : flag === 'HIGH' ? 'H' : flag === 'CRITICAL' ? 'Critical' : 'Abnormal'
  return <Badge className={cn('ml-1 border-transparent px-1.5', style)} title={flag.toLowerCase()}>{label}</Badge>
}
