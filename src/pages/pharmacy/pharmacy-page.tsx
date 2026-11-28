import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Loader2, PackagePlus, Pencil, Pill, Plus, Printer, ShoppingBag, Trash2 } from 'lucide-react'
import { Fragment, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { EmptyState, Field, PageHeader } from '@/components/page-header'
import { PatientPicker } from '@/components/patient-picker'
import { SimpleSelect } from '@/components/simple-select'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { addDays, formatDate, formatDateTime, formatINR, fullName, medicineLabel, rupeesToPaise, todayIST } from '@/lib/format'
import type { AdmissionSummary, Medicine, MedicineBatch, PatientSummary, Prescription } from '@/lib/types'

function useRefreshPharmacy() {
  const queryClient = useQueryClient()
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ['medicines'] })
    await queryClient.invalidateQueries({ queryKey: ['prescriptions'] })
    await queryClient.invalidateQueries({ queryKey: ['pharmacy-alerts'] })
    await queryClient.invalidateQueries({ queryKey: ['patient'] })
  }
}

function useMedicines(includeInactive = false) {
  return useQuery({ queryKey: ['medicines', 'all', includeInactive], queryFn: () => api<Medicine[]>(`/medicines?includeInactive=${includeInactive}`) })
}

interface DispenseRow {
  medicineId: string
  name: string
  quantity: string
  prescriptionItemId?: string
}

/** Hand out medicines and put them on the patient's bill (IPD bill if admitted, otherwise a pharmacy bill). */
function DispenseDialog({ prescription, onClose }: { prescription?: Prescription; onClose: () => void }) {
  const refresh = useRefreshPharmacy()
  const { data: medicines } = useMedicines()
  const [patient, setPatient] = useState<PatientSummary | null>(null)
  const patientId = prescription?.patient.id ?? patient?.id
  const [rows, setRows] = useState<DispenseRow[]>(
    prescription
      ? prescription.items
          .filter((i) => i.medicineId && (i.quantity ?? 0) > i.dispensedQuantity)
          .map((i) => ({ medicineId: i.medicineId!, name: i.medicineName, quantity: String((i.quantity ?? 0) - i.dispensedQuantity), prescriptionItemId: i.id }))
      : [],
  )
  const [addId, setAddId] = useState<string | null>(null)
  const [useAdmission, setUseAdmission] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ billNumber: string; billType: string } | null>(null)

  const { data: admissions } = useQuery({
    queryKey: ['admissions', 'ADMITTED', patientId],
    queryFn: () => api<AdmissionSummary[]>(`/admissions?status=ADMITTED&patientId=${patientId}`),
    enabled: !!patientId,
  })
  const admission = admissions?.[0]
  const stockOf = (id: string) => medicines?.find((m) => m.id === id)

  const dispense = useMutation({
    mutationFn: () =>
      api<{ billNumber: string; billType: string }>('/pharmacy/dispense', {
        method: 'POST',
        body: JSON.stringify({
          patientId,
          prescriptionId: prescription?.id ?? null,
          admissionId: admission && useAdmission ? admission.id : null,
          items: rows.map((r) => ({ medicineId: r.medicineId, quantity: Number(r.quantity), ...(r.prescriptionItemId && { prescriptionItemId: r.prescriptionItemId }) })),
        }),
      }),
    onSuccess: async (r) => {
      await refresh()
      setDone(r)
    },
    onError: (e) => setError(e.message),
  })

  const submit = () => {
    setError(null)
    if (!patientId) return setError('Choose the patient')
    if (!rows.length) return setError('Add at least one medicine')
    for (const r of rows) {
      const q = Number(r.quantity)
      if (!Number.isInteger(q) || q <= 0) return setError(`Enter a whole quantity for ${r.name}`)
      const m = stockOf(r.medicineId)
      if (m && q > m.stock) return setError(`Only ${m.stock} of ${r.name} in stock`)
    }
    dispense.mutate()
  }

  const total = rows.reduce((s, r) => {
    const m = stockOf(r.medicineId)
    return s + (m ? Math.round(Number(r.quantity || 0) * m.unitPrice * (1 + Number(m.gstRatePercent) / 100)) : 0)
  }, 0)

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{prescription ? 'Dispense prescription' : 'Dispense (over the counter)'}</DialogTitle>
          <DialogDescription>
            {prescription
              ? `${fullName(prescription.patient)} · ${prescription.patient.uhid} · ${prescription.doctor.fullName} · ${formatDateTime(prescription.createdAt)}`
              : 'Earliest-expiring stock is used first. Expired batches are never dispensed.'}
          </DialogDescription>
        </DialogHeader>
        {done ? (
          <>
            <p className="text-sm">
              Dispensed and added to bill <span className="font-semibold">{done.billNumber}</span>
              {done.billType === 'IPD' ? ' (in-patient bill — paid at discharge).' : '. Send the patient to the billing counter to pay.'}
            </p>
            <DialogFooter>
              <Button onClick={onClose}>Done</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            {!prescription && (
              <Field label="Patient">
                <PatientPicker value={patient} onChange={setPatient} />
              </Field>
            )}
            {prescription?.patient.allergies && prescription.patient.allergies.length > 0 && (
              <p className="flex items-center gap-2 rounded-lg bg-rose-50 p-2 text-sm text-rose-900">
                <AlertTriangle className="size-4" aria-hidden /> Allergies: {prescription.patient.allergies.map((a) => a.allergen).join(', ')}
              </p>
            )}
            <div className="flex flex-col gap-2">
              {rows.length === 0 && <p className="text-sm text-muted-foreground">No medicines yet.</p>}
              {rows.map((r, i) => {
                const m = stockOf(r.medicineId)
                return (
                  <div key={i} className="flex items-center gap-2 text-sm">
                    <span className="flex-1">
                      {r.name}
                      <span className="block text-xs text-muted-foreground">
                        {m ? `${m.stock} in stock · ${formatINR(m.unitPrice)} + ${Number(m.gstRatePercent)}% GST` : ''}
                      </span>
                    </span>
                    <Input className="w-20" inputMode="numeric" value={r.quantity} onChange={(e) => setRows(rows.map((x, j) => (i === j ? { ...x, quantity: e.target.value } : x)))} aria-label={`Quantity of ${r.name}`} />
                    <Button variant="ghost" size="icon-sm" aria-label="Remove" onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                      <Trash2 />
                    </Button>
                  </div>
                )
              })}
              <div className="flex gap-2">
                <SimpleSelect
                  className="flex-1"
                  value={addId}
                  onChange={setAddId}
                  options={(medicines ?? []).filter((m) => m.stock > 0).map((m) => ({ value: m.id, label: `${medicineLabel(m.name, m.strength)} — ${m.stock} in stock` }))}
                  placeholder="Add a medicine"
                />
                <Button
                  variant="outline"
                  disabled={!addId}
                  onClick={() => {
                    const m = stockOf(addId!)
                    if (m) setRows([...rows, { medicineId: m.id, name: medicineLabel(m.name, m.strength), quantity: '1' }])
                    setAddId(null)
                  }}
                >
                  <Plus /> Add
                </Button>
              </div>
            </div>
            {admission && (
              <label className="flex items-center gap-2 rounded-lg border bg-sky-50 p-2 text-sm text-sky-900">
                <Checkbox checked={useAdmission} onCheckedChange={(c) => setUseAdmission(c === true)} />
                Patient is admitted ({admission.admissionNumber}) — add to the in-patient bill
              </label>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter className="items-center sm:justify-between">
              <span className="text-sm">
                Approx. total <span className="font-medium">{formatINR(total)}</span>
              </span>
              <Button onClick={submit} disabled={dispense.isPending}>
                {dispense.isPending && <Loader2 className="animate-spin" aria-hidden />}
                Dispense
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function Queue({ canDispense }: { canDispense: boolean }) {
  const [dispensing, setDispensing] = useState<Prescription | 'otc' | null>(null)
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['prescriptions', 'pending'],
    queryFn: () => api<Prescription[]>('/prescriptions?pending=true'),
    refetchInterval: 30_000,
  })
  return (
    <div className="flex flex-col gap-3">
      {canDispense && (
        <Button className="w-fit" variant="outline" onClick={() => setDispensing('otc')}>
          <ShoppingBag /> Over-the-counter sale
        </Button>
      )}
      {isError ? (
        <EmptyState>{error.message}</EmptyState>
      ) : isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : data.length === 0 ? (
        <EmptyState>No prescriptions waiting for medicines (last 7 days).</EmptyState>
      ) : (
        data.map((p) => (
          <Card key={p.id} size="sm">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>
                  <Link to={`/patients/${p.patient.id}`} className="font-semibold hover:underline">
                    {fullName(p.patient)}
                  </Link>{' '}
                  <span className="font-normal text-muted-foreground">
                    {p.patient.uhid} · {p.doctor.fullName} · {formatDateTime(p.createdAt)}
                    {p.admission && ` · IPD ${p.admission.admissionNumber}`}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <a href={`/print/prescription/${p.id}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-xs font-normal text-primary hover:underline">
                    <Printer className="size-3" aria-hidden /> Print
                  </a>
                  {canDispense && (
                    <Button size="sm" onClick={() => setDispensing(p)}>
                      <Pill /> Dispense
                    </Button>
                  )}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="text-sm">
                {p.items.map((i) => (
                  <li key={i.id}>
                    {i.medicineName}
                    <span className="text-muted-foreground">
                      {[i.dosage, i.frequency, i.durationDays && `${i.durationDays} days`].filter(Boolean).length > 0 && ` · ${[i.dosage, i.frequency, i.durationDays && `${i.durationDays} days`].filter(Boolean).join(' · ')}`}
                    </span>
                    {i.quantity != null && (
                      <Badge variant={i.dispensedQuantity >= i.quantity ? 'secondary' : 'outline'} className="ml-2">
                        {i.dispensedQuantity}/{i.quantity} given
                      </Badge>
                    )}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))
      )}
      {dispensing && <DispenseDialog prescription={dispensing === 'otc' ? undefined : dispensing} onClose={() => setDispensing(null)} />}
    </div>
  )
}

function MedicineDialog({ medicine, onClose }: { medicine?: Medicine; onClose: () => void }) {
  const refresh = useRefreshPharmacy()
  const [f, setF] = useState({
    name: medicine?.name ?? '',
    genericName: medicine?.genericName ?? '',
    form: medicine?.form ?? '',
    strength: medicine?.strength ?? '',
    unitPrice: medicine ? String(medicine.unitPrice / 100) : '',
    gst: medicine ? String(Number(medicine.gstRatePercent)) : '12',
    reorderLevel: String(medicine?.reorderLevel ?? 20),
    isActive: medicine?.isActive ?? true,
  })
  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: f.name.trim(),
        genericName: f.genericName.trim() || null,
        form: f.form.trim() || null,
        strength: f.strength.trim() || null,
        unitPrice: rupeesToPaise(f.unitPrice),
        gstRatePercent: Number(f.gst),
        reorderLevel: Number(f.reorderLevel),
        ...(medicine && { isActive: f.isActive }),
      }
      return medicine ? api(`/medicines/${medicine.id}`, { method: 'PATCH', body: JSON.stringify(body) }) : api('/medicines', { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: async () => {
      await refresh()
      toast.success('Medicine saved')
      onClose()
    },
    onError: (e) => toast.error(e.message),
  })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{medicine ? `Edit ${medicine.name}` : 'Add medicine'}</DialogTitle>
          <DialogDescription>Price per unit (tablet, strip, bottle…). A new price applies to future sales only.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Brand name *" htmlFor="m-name">
            <Input id="m-name" value={f.name} onChange={set('name')} />
          </Field>
          <Field label="Generic name" htmlFor="m-gen" hint="Used for allergy checks.">
            <Input id="m-gen" value={f.genericName} onChange={set('genericName')} />
          </Field>
          <Field label="Form" htmlFor="m-form">
            <Input id="m-form" value={f.form} onChange={set('form')} placeholder="Tablet, Syrup…" />
          </Field>
          <Field label="Strength" htmlFor="m-str">
            <Input id="m-str" value={f.strength} onChange={set('strength')} placeholder="500 mg" />
          </Field>
          <Field label="Price per unit (₹) *" htmlFor="m-price">
            <Input id="m-price" inputMode="decimal" value={f.unitPrice} onChange={set('unitPrice')} />
          </Field>
          <Field label="GST %" htmlFor="m-gst">
            <Input id="m-gst" inputMode="decimal" value={f.gst} onChange={set('gst')} />
          </Field>
          <Field label="Reorder level (units)" htmlFor="m-reorder" hint="Warn when stock falls below this.">
            <Input id="m-reorder" inputMode="numeric" value={f.reorderLevel} onChange={set('reorderLevel')} />
          </Field>
          {medicine && (
            <label className="flex items-center gap-2 self-end text-sm">
              <Checkbox checked={f.isActive} onCheckedChange={(c) => setF({ ...f, isActive: c === true })} /> In use
            </label>
          )}
        </div>
        <DialogFooter>
          <Button onClick={() => save.mutate()} disabled={f.name.trim().length < 2 || rupeesToPaise(f.unitPrice) == null || save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ReceiveDialog({ medicine, onClose }: { medicine: Medicine; onClose: () => void }) {
  const refresh = useRefreshPharmacy()
  const [f, setF] = useState({ batchNumber: '', expiryDate: addDays(todayIST(), 365), quantity: '', cost: '' })
  const save = useMutation({
    mutationFn: () =>
      api(`/medicines/${medicine.id}/batches`, {
        method: 'POST',
        body: JSON.stringify({ batchNumber: f.batchNumber.trim(), expiryDate: f.expiryDate, quantity: Number(f.quantity), purchasePrice: f.cost.trim() ? rupeesToPaise(f.cost) : null }),
      }),
    onSuccess: async () => {
      await refresh()
      toast.success(`${f.quantity} units of ${medicine.name} added to stock`)
      onClose()
    },
    onError: (e) => toast.error(e.message),
  })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Receive stock — {medicine.name}</DialogTitle>
          <DialogDescription>Enter the batch number and expiry printed on the pack.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Batch number" htmlFor="r-batch">
            <Input id="r-batch" value={f.batchNumber} onChange={(e) => setF({ ...f, batchNumber: e.target.value })} autoFocus />
          </Field>
          <Field label="Expiry date" htmlFor="r-exp">
            <Input id="r-exp" type="date" min={addDays(todayIST(), 1)} value={f.expiryDate} onChange={(e) => setF({ ...f, expiryDate: e.target.value })} />
          </Field>
          <Field label="Units received" htmlFor="r-qty">
            <Input id="r-qty" inputMode="numeric" value={f.quantity} onChange={(e) => setF({ ...f, quantity: e.target.value })} />
          </Field>
          <Field label="Cost per unit (₹)" htmlFor="r-cost">
            <Input id="r-cost" inputMode="decimal" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value })} placeholder="Optional" />
          </Field>
        </div>
        <DialogFooter>
          <Button onClick={() => save.mutate()} disabled={!f.batchNumber.trim() || !(Number(f.quantity) > 0) || save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Add to stock
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function AdjustDialog({ medicine, batch, onClose }: { medicine: Medicine; batch: MedicineBatch; onClose: () => void }) {
  const refresh = useRefreshPharmacy()
  const expired = batch.expiryDate.slice(0, 10) < todayIST()
  const [reason, setReason] = useState<string>(expired ? 'EXPIRED' : 'DAMAGED')
  const [qty, setQty] = useState(expired ? String(batch.quantity) : '')
  const [note, setNote] = useState(expired ? 'Expired stock removed from shelf' : '')
  const save = useMutation({
    mutationFn: () => api(`/medicine-batches/${batch.id}/adjust`, { method: 'POST', body: JSON.stringify({ change: reason === 'RETURN' ? Number(qty) : -Number(qty), reason, note }) }),
    onSuccess: async () => {
      await refresh()
      toast.success('Stock updated')
      onClose()
    },
    onError: (e) => toast.error(e.message),
  })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Adjust stock — {medicine.name}</DialogTitle>
          <DialogDescription>
            Batch {batch.batchNumber} · expires {formatDate(batch.expiryDate)} · {batch.quantity} in stock
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Reason">
            <SimpleSelect
              value={reason}
              onChange={setReason}
              options={[
                { value: 'EXPIRED', label: 'Expired — remove' },
                { value: 'DAMAGED', label: 'Damaged — remove' },
                { value: 'ADJUSTMENT', label: 'Count correction — remove' },
                { value: 'RETURN', label: 'Returned by patient — add back' },
              ]}
            />
          </Field>
          <Field label="Units" htmlFor="a-qty">
            <Input id="a-qty" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
          <Field label="Note" htmlFor="a-note" className="sm:col-span-2">
            <Input id="a-note" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        <DialogFooter>
          <Button onClick={() => save.mutate()} disabled={!(Number(qty) > 0) || note.trim().length < 2 || save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Stock({ canManage }: { canManage: boolean }) {
  const [filter, setFilter] = useState('')
  const [dialog, setDialog] = useState<{ kind: 'edit'; medicine?: Medicine } | { kind: 'receive'; medicine: Medicine } | { kind: 'adjust'; medicine: Medicine; batch: MedicineBatch } | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)
  const { data, isPending } = useMedicines(canManage)
  const today = todayIST()
  const visible = (data ?? []).filter((m) => !filter.trim() || `${m.name} ${m.genericName ?? ''}`.toLowerCase().includes(filter.trim().toLowerCase()))
  if (isPending) return <Skeleton className="h-48 w-full" />
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search medicine" className="max-w-xs" aria-label="Search medicine" />
        {canManage && (
          <Button className="ml-auto" onClick={() => setDialog({ kind: 'edit' })}>
            <Plus /> Add medicine
          </Button>
        )}
      </div>
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Medicine</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">In stock</TableHead>
              <TableHead className="hidden md:table-cell">Next expiry</TableHead>
              {canManage && <TableHead className="w-28" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.map((m) => (
              <Fragment key={m.id}>
                <TableRow className={m.isActive ? 'cursor-pointer' : 'cursor-pointer opacity-50'} onClick={() => setExpanded(expanded === m.id ? null : m.id)}>
                  <TableCell>
                    <span className="font-medium">{m.name}</span> <span className="text-xs text-muted-foreground">{[m.genericName, m.form, m.strength].filter(Boolean).join(' · ')}</span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatINR(m.unitPrice)}
                    <span className="block text-xs text-muted-foreground">+{Number(m.gstRatePercent)}% GST</span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {m.stock}
                    {m.stock < m.reorderLevel && <Badge variant="destructive" className="ml-2">Low</Badge>}
                    {m.expiredStock > 0 && <span className="block text-xs text-destructive">{m.expiredStock} expired</span>}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{m.nextExpiry ? formatDate(m.nextExpiry) : '—'}</TableCell>
                  {canManage && (
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <Button variant="ghost" size="icon-sm" aria-label={`Receive stock of ${m.name}`} onClick={() => setDialog({ kind: 'receive', medicine: m })}>
                        <PackagePlus />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${m.name}`} onClick={() => setDialog({ kind: 'edit', medicine: m })}>
                        <Pencil />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
                {expanded === m.id &&
                  (m.batches.length === 0 ? (
                    <TableRow key={`${m.id}-none`}>
                      <TableCell colSpan={5} className="bg-muted/30 text-xs text-muted-foreground">
                        No stock.
                      </TableCell>
                    </TableRow>
                  ) : (
                    m.batches.map((b) => (
                      <TableRow key={b.id} className="bg-muted/30 text-xs">
                        <TableCell>Batch {b.batchNumber}</TableCell>
                        <TableCell />
                        <TableCell className="text-right tabular-nums">{b.quantity}</TableCell>
                        <TableCell className={b.expiryDate.slice(0, 10) < today ? 'text-destructive' : ''}>
                          {formatDate(b.expiryDate)}
                          {b.expiryDate.slice(0, 10) < today && ' (expired)'}
                        </TableCell>
                        {canManage && (
                          <TableCell className="text-right">
                            <Button variant="ghost" size="xs" onClick={() => setDialog({ kind: 'adjust', medicine: m, batch: b })}>
                              Adjust
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  ))}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </Card>
      {dialog?.kind === 'edit' && <MedicineDialog medicine={dialog.medicine} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'receive' && <ReceiveDialog medicine={dialog.medicine} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'adjust' && <AdjustDialog medicine={dialog.medicine} batch={dialog.batch} onClose={() => setDialog(null)} />}
    </div>
  )
}

interface Alerts {
  lowStock: { id: string; name: string; strength: string | null; stock: number; reorderLevel: number }[]
  expiringSoon: (MedicineBatch & { medicine: { name: string } })[]
  expired: (MedicineBatch & { medicine: { name: string } })[]
}

function AlertsView() {
  const { data, isPending } = useQuery({ queryKey: ['pharmacy-alerts'], queryFn: () => api<Alerts>('/pharmacy/alerts') })
  if (isPending) return <Skeleton className="h-48 w-full" />
  const section = (title: string, tone: string, items: { key: string; text: string; right: string }[]) => (
    <Card>
      <CardHeader>
        <CardTitle className={`text-base ${tone}`}>
          {title} ({items.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-1 text-sm">
        {items.length === 0 ? (
          <p className="text-muted-foreground">Nothing here.</p>
        ) : (
          items.map((i) => (
            <div key={i.key} className="flex justify-between gap-2">
              <span>{i.text}</span>
              <span className="tabular-nums text-muted-foreground">{i.right}</span>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {section('Expired — remove from shelf', 'text-destructive', (data?.expired ?? []).map((b) => ({ key: b.id, text: `${b.medicine.name} · batch ${b.batchNumber}`, right: `${b.quantity} · ${formatDate(b.expiryDate)}` })))}
      {section('Expiring within 60 days', 'text-amber-700', (data?.expiringSoon ?? []).map((b) => ({ key: b.id, text: `${b.medicine.name} · batch ${b.batchNumber}`, right: `${b.quantity} · ${formatDate(b.expiryDate)}` })))}
      {section('Low stock — reorder', '', (data?.lowStock ?? []).map((m) => ({ key: m.id, text: medicineLabel(m.name, m.strength), right: `${m.stock} / ${m.reorderLevel}` })))}
    </div>
  )
}

export function PharmacyPage() {
  const { user } = useAuth()
  const canManage = user?.role === 'ADMIN' || user?.role === 'PHARMACIST'
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={<span className="flex items-center gap-2"><Pill className="size-5 text-primary" aria-hidden /> Pharmacy</span>} description="Prescriptions to dispense, stock by batch and expiry, and alerts." />
      <Tabs defaultValue="queue">
        <TabsList>
          <TabsTrigger value="queue">To dispense</TabsTrigger>
          <TabsTrigger value="stock">Stock</TabsTrigger>
          <TabsTrigger value="alerts">Alerts</TabsTrigger>
        </TabsList>
        <TabsContent value="queue" className="mt-4">
          <Queue canDispense={canManage} />
        </TabsContent>
        <TabsContent value="stock" className="mt-4">
          <Stock canManage={canManage} />
        </TabsContent>
        <TabsContent value="alerts" className="mt-4">
          <AlertsView />
        </TabsContent>
      </Tabs>
    </div>
  )
}
