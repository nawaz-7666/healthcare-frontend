import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, Plus, Printer, Trash2, TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Field } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { api, ApiError } from '@/lib/api'
import { formatINR, medicineLabel } from '@/lib/format'
import type { AllergyWarning, Medicine, Prescription } from '@/lib/types'

interface Row {
  medicineId: string | null
  medicineName: string
  dosage: string
  frequency: string
  durationDays: string
  quantity: string
  instructions: string
}

const emptyRow: Row = { medicineId: null, medicineName: '', dosage: '', frequency: '', durationDays: '', quantity: '', instructions: '' }

/** Medicine name box with suggestions from the pharmacy list (free text is allowed too). */
function MedicineInput({ row, onChange }: { row: Row; onChange: (row: Row) => void }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setQ(row.medicineName.trim()), 250)
    return () => clearTimeout(t)
  }, [row.medicineName])
  const { data } = useQuery({
    queryKey: ['medicines', 'search', q],
    queryFn: () => api<Medicine[]>(`/medicines?q=${encodeURIComponent(q)}`),
    enabled: open && q.length >= 2 && !row.medicineId,
  })
  return (
    <div className="relative">
      <Input
        value={row.medicineName}
        onChange={(e) => {
          onChange({ ...row, medicineName: e.target.value, medicineId: null })
          setOpen(true)
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Medicine name"
        aria-label="Medicine"
      />
      {open && !row.medicineId && (data ?? []).length > 0 && (
        <ul className="absolute z-10 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border bg-popover text-sm shadow">
          {data!.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                className="flex w-full justify-between gap-2 px-2 py-1.5 text-left hover:bg-muted"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange({ ...row, medicineId: m.id, medicineName: medicineLabel(m.name, m.strength), dosage: row.dosage || m.strength || '' })
                  setOpen(false)
                }}
              >
                <span>
                  {m.name} <span className="text-xs text-muted-foreground">{m.genericName}</span>
                </span>
                <span className={m.stock > 0 ? 'text-xs text-muted-foreground' : 'text-xs text-destructive'}>
                  {m.stock > 0 ? `${m.stock} in stock · ${formatINR(m.unitPrice)}` : 'out of stock'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function PrescriptionDialog({
  patient,
  admissionId,
  appointmentId,
  onClose,
}: {
  patient: { id: string; label: string }
  admissionId?: string
  appointmentId?: string
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [rows, setRows] = useState<Row[]>([{ ...emptyRow }])
  const [notes, setNotes] = useState('')
  const [warnings, setWarnings] = useState<AllergyWarning[] | null>(null)
  const [acknowledged, setAcknowledged] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<Prescription | null>(null)

  const save = useMutation({
    mutationFn: () =>
      api<Prescription>('/prescriptions', {
        method: 'POST',
        body: JSON.stringify({
          patientId: patient.id,
          admissionId: admissionId ?? null,
          appointmentId: appointmentId ?? null,
          notes: notes.trim() || null,
          acknowledgeAllergyWarnings: acknowledged,
          items: rows
            .filter((r) => r.medicineName.trim())
            .map((r) => ({
              medicineId: r.medicineId,
              medicineName: r.medicineName.trim(),
              dosage: r.dosage.trim() || null,
              frequency: r.frequency.trim() || null,
              durationDays: r.durationDays ? Number(r.durationDays) : null,
              quantity: r.quantity ? Number(r.quantity) : null,
              instructions: r.instructions.trim() || null,
            })),
        }),
      }),
    onSuccess: async (p) => {
      await queryClient.invalidateQueries({ queryKey: ['patient', patient.id] })
      await queryClient.invalidateQueries({ queryKey: ['prescriptions'] })
      toast.success('Prescription saved')
      setSaved(p)
    },
    onError: (e) => {
      if (e instanceof ApiError && e.status === 409 && (e.details as { errorCode?: string } | null)?.errorCode === 'allergy_warning') {
        setWarnings((e.details as { warnings: AllergyWarning[] }).warnings)
        return
      }
      setError(e.message)
    },
  })

  // A changed medicine list must be checked again: clear any earlier warning and confirmation.
  const changeRows = (next: Row[]) => {
    setRows(next)
    setWarnings(null)
    setAcknowledged(false)
  }
  const update = (i: number, row: Row) => changeRows(rows.map((r, j) => (i === j ? row : r)))
  const submit = () => {
    setError(null)
    const filled = rows.filter((r) => r.medicineName.trim())
    if (!filled.length) return setError('Add at least one medicine')
    if (filled.some((r) => (r.quantity && !(Number(r.quantity) > 0)) || (r.durationDays && !(Number(r.durationDays) > 0)))) return setError('Days and quantity must be positive numbers')
    if (warnings && !acknowledged) return setError('Confirm the allergy warning, or change the medicine')
    save.mutate()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Prescription</DialogTitle>
          <DialogDescription>{patient.label}</DialogDescription>
        </DialogHeader>
        {saved ? (
          <>
            <p className="text-sm">Saved. The pharmacy can now dispense the medicines with a quantity.</p>
            <DialogFooter>
              <a href={`/print/prescription/${saved.id}`} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-sm hover:bg-muted">
                <Printer className="size-4" aria-hidden /> Print prescription
              </a>
              <Button onClick={onClose}>Done</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <div className="hidden grid-cols-[2fr_1fr_1.2fr_0.6fr_0.6fr_1.4fr_auto] gap-2 text-xs text-muted-foreground md:grid">
                <span>Medicine</span>
                <span>Dose</span>
                <span>When</span>
                <span>Days</span>
                <span>Qty</span>
                <span>Instructions</span>
                <span />
              </div>
              {rows.map((r, i) => (
                <div key={i} className="grid grid-cols-2 gap-2 border-b pb-2 md:grid-cols-[2fr_1fr_1.2fr_0.6fr_0.6fr_1.4fr_auto] md:border-0 md:pb-0">
                  <div className="col-span-2 md:col-span-1">
                    <MedicineInput row={r} onChange={(row) => update(i, row)} />
                  </div>
                  <Input value={r.dosage} onChange={(e) => update(i, { ...r, dosage: e.target.value })} placeholder="500 mg" aria-label="Dose" />
                  <Input value={r.frequency} onChange={(e) => update(i, { ...r, frequency: e.target.value })} placeholder="1-0-1 after food" aria-label="When" />
                  <Input value={r.durationDays} onChange={(e) => update(i, { ...r, durationDays: e.target.value })} inputMode="numeric" placeholder="5" aria-label="Days" />
                  <Input value={r.quantity} onChange={(e) => update(i, { ...r, quantity: e.target.value })} inputMode="numeric" placeholder="10" aria-label="Quantity to dispense" />
                  <Input value={r.instructions} onChange={(e) => update(i, { ...r, instructions: e.target.value })} placeholder="Instructions" aria-label="Instructions" />
                  <Button variant="ghost" size="icon-sm" aria-label="Remove" disabled={rows.length === 1} onClick={() => changeRows(rows.filter((_, j) => j !== i))}>
                    <Trash2 />
                  </Button>
                </div>
              ))}
              <Button variant="outline" size="sm" className="w-fit" onClick={() => changeRows([...rows, { ...emptyRow }])}>
                <Plus /> Add medicine
              </Button>
            </div>
            <Field label="Advice / notes" htmlFor="rx-notes">
              <Textarea id="rx-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Plenty of fluids, review after 5 days" />
            </Field>
            {warnings && (
              <div role="alert" className="flex flex-col gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">
                <p className="flex items-center gap-2 font-semibold">
                  <TriangleAlert className="size-4" aria-hidden /> Possible allergy clash
                </p>
                <ul className="list-disc pl-5">
                  {warnings.map((w, i) => (
                    <li key={i}>
                      {w.medicine} — patient allergic to <span className="font-medium">{w.allergen}</span> ({w.severity.toLowerCase().replace('_', '-')})
                    </li>
                  ))}
                </ul>
                <label className="flex items-center gap-2">
                  <Checkbox checked={acknowledged} onCheckedChange={(c) => setAcknowledged(c === true)} /> I have reviewed this and still want to prescribe (recorded in the audit log)
                </label>
              </div>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter>
              <Button onClick={submit} disabled={save.isPending}>
                {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
                {warnings ? 'Prescribe anyway' : 'Save prescription'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
