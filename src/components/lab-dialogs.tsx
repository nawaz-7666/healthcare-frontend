import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Field } from '@/components/page-header'
import { PatientPicker } from '@/components/patient-picker'
import { SimpleSelect } from '@/components/simple-select'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { formatINR, fullName } from '@/lib/format'
import type { LabOrder, LabTest, PatientSummary, ResultFlag } from '@/lib/types'

export function useLabCatalog(includeInactive = false) {
  return useQuery({ queryKey: ['lab-tests', includeInactive], queryFn: () => api<LabTest[]>(`/lab-tests?includeInactive=${includeInactive}`), staleTime: 5 * 60_000 })
}

function useRefreshLab() {
  const queryClient = useQueryClient()
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ['lab-orders'] })
    await queryClient.invalidateQueries({ queryKey: ['patient'] })
    await queryClient.invalidateQueries({ queryKey: ['admission'] })
    await queryClient.invalidateQueries({ queryKey: ['bill-preview'] })
  }
}

/** Order one or more tests. With `patient` fixed (from a profile or admission) the patient picker is hidden. */
export function LabOrderDialog({
  patient,
  admissionId,
  onClose,
}: {
  patient?: { id: string; label: string }
  admissionId?: string
  onClose: () => void
}) {
  const refresh = useRefreshLab()
  const { data: tests } = useLabCatalog()
  const [picked, setPicked] = useState<PatientSummary | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [filter, setFilter] = useState('')
  const [error, setError] = useState<string | null>(null)

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase()
    return (tests ?? []).filter((t) => !q || t.name.toLowerCase().includes(q) || t.code.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))
  }, [tests, filter])
  const total = (tests ?? []).filter((t) => selected.has(t.id)).reduce((s, t) => s + t.price, 0)
  const patientId = patient?.id ?? picked?.id

  const order = useMutation({
    mutationFn: () => api<LabOrder>('/lab-orders', { method: 'POST', body: JSON.stringify({ patientId, labTestIds: [...selected], admissionId: admissionId ?? null }) }),
    onSuccess: async (o) => {
      await refresh()
      toast.success(`Lab order ${o.orderNumber} placed`)
      onClose()
    },
    onError: (e) => setError(e.message),
  })

  const toggle = (id: string) => {
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelected(next)
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Order lab tests</DialogTitle>
          <DialogDescription>{patient ? patient.label : 'Choose the patient and the tests.'}</DialogDescription>
        </DialogHeader>
        {!patient && (
          <Field label="Patient">
            <PatientPicker value={picked} onChange={setPicked} />
          </Field>
        )}
        <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter tests" aria-label="Filter tests" />
        <ul className="max-h-72 divide-y overflow-y-auto rounded-lg border">
          {visible.map((t) => (
            <li key={t.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-muted/50">
                <Checkbox checked={selected.has(t.id)} onCheckedChange={() => toggle(t.id)} />
                <span className="flex-1">
                  {t.name} <span className="text-xs text-muted-foreground">· {t.category}{t.sampleType && ` · ${t.sampleType}`}</span>
                </span>
                <span className="tabular-nums">{formatINR(t.price)}</span>
              </label>
            </li>
          ))}
        </ul>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter className="items-center sm:justify-between">
          <span className="text-sm">
            {selected.size} test{selected.size === 1 ? '' : 's'} · <span className="font-medium">{formatINR(total)}</span>
          </span>
          <Button onClick={() => order.mutate()} disabled={!patientId || selected.size === 0 || order.isPending}>
            {order.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Place order
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const flagOptions = [
  { value: 'AUTO', label: 'Auto (from range)' },
  { value: 'NORMAL', label: 'Normal' },
  { value: 'LOW', label: 'Low' },
  { value: 'HIGH', label: 'High' },
  { value: 'ABNORMAL', label: 'Abnormal' },
  { value: 'CRITICAL', label: 'Critical' },
]

function rangeText(p: { refLow: string | null; refHigh: string | null; referenceText: string | null }) {
  if (p.referenceText) return p.referenceText
  if (p.refLow != null && p.refHigh != null) return `${Number(p.refLow)} – ${Number(p.refHigh)}`
  if (p.refHigh != null) return `< ${Number(p.refHigh)}`
  if (p.refLow != null) return `> ${Number(p.refLow)}`
  return '—'
}

/** Lab technician enters the values for one test of an order. */
export function ResultsDialog({ order, itemId, onClose }: { order: LabOrder; itemId: string; onClose: () => void }) {
  const refresh = useRefreshLab()
  const item = order.items.find((i) => i.id === itemId)!
  const params = item.labTest.parameters
  const [values, setValues] = useState<Record<string, string>>({})
  const [flags, setFlags] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)

  const save = useMutation({
    mutationFn: () =>
      api<LabOrder>(`/lab-orders/${order.id}/items/${itemId}/results`, {
        method: 'POST',
        body: JSON.stringify({
          results: params.map((p) => ({
            parameterId: p.id,
            value: values[p.id].trim(),
            ...(flags[p.id] && flags[p.id] !== 'AUTO' && { flag: flags[p.id] as ResultFlag }),
          })),
        }),
      }),
    onSuccess: async () => {
      await refresh()
      toast.success(`${item.labTest.name} results saved`)
      onClose()
    },
    onError: (e) => setError(e.message),
  })

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Results — {item.labTest.name}</DialogTitle>
          <DialogDescription>
            {fullName(order.patient)} · {order.patient.uhid} · {order.orderNumber}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          {params.map((p, i) => (
            <div key={p.id} className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[1fr_9rem_10rem]">
              <Field label={`${p.name}${p.unit ? ` (${p.unit})` : ''}`} htmlFor={`r-${p.id}`} hint={`Reference: ${rangeText(p)}`}>
                <Input id={`r-${p.id}`} value={values[p.id] ?? ''} onChange={(e) => setValues({ ...values, [p.id]: e.target.value })} autoFocus={i === 0} />
              </Field>
              <div className="sm:col-span-2">
                <SimpleSelect value={flags[p.id] ?? 'AUTO'} onChange={(v) => setFlags({ ...flags, [p.id]: v })} options={flagOptions} />
              </div>
            </div>
          ))}
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button
            disabled={save.isPending}
            onClick={() => {
              setError(null)
              if (params.some((p) => !values[p.id]?.trim())) return setError('Enter a value for every field')
              save.mutate()
            }}
          >
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Save results
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
