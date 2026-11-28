import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Loader2, Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Controller, useForm, type DefaultValues, type FieldValues, type Resolver, type UseFormReturn } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Field } from '@/components/page-header'
import { SimpleSelect } from '@/components/simple-select'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/lib/api'
import { historyTypeLabels, severityLabels, todayIST, toOptions } from '@/lib/format'

/** Generic "add record" dialog: a trigger button, a form, POST to the API, refresh the patient. */
function AddRecordDialog<TValues extends FieldValues, TOut>({
  title,
  description,
  triggerLabel,
  savedMessage,
  schema,
  defaultValues,
  path,
  patientId,
  toBody,
  children,
}: {
  title: string
  description?: string
  triggerLabel: string
  savedMessage: string
  schema: z.ZodType<TOut, TValues>
  defaultValues: DefaultValues<TValues>
  path: string
  patientId: string
  toBody: (values: TOut) => unknown
  children: (form: UseFormReturn<TValues, unknown, TOut>) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  // The generic schema type can't be narrowed for zodResolver's overloads; the cast is safe because schema matches TValues/TOut.
  const resolver = zodResolver(schema as never) as unknown as Resolver<TValues, unknown, TOut>
  const form = useForm<TValues, unknown, TOut>({ resolver, defaultValues })
  const { isSubmitting, errors } = form.formState

  const submit = form.handleSubmit(async (values) => {
    try {
      await api(`/patients/${patientId}/${path}`, { method: 'POST', body: JSON.stringify(toBody(values)) })
      await queryClient.invalidateQueries({ queryKey: ['patient', patientId] })
      await queryClient.invalidateQueries({ queryKey: ['patients'] })
      toast.success(savedMessage)
      form.reset(defaultValues)
      setOpen(false)
    } catch (error) {
      form.setError('root', { message: error instanceof Error ? error.message : 'Could not save' })
    }
  })

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" variant="outline" />}>
        <Plus /> {triggerLabel}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          {children(form)}
          {errors.root && <p className="text-sm text-destructive">{errors.root.message}</p>}
          <DialogFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

const text = (max: number) => z.string().trim().max(max)
const nullIfEmpty = (v: string) => (v.trim() === '' ? null : v.trim())

// ── Allergy ──

const allergySchema = z.object({
  allergen: z.string().trim().min(1, 'Enter the allergen').max(120),
  type: z.enum(['DRUG', 'FOOD', 'ENVIRONMENTAL', 'OTHER']),
  severity: z.enum(['MILD', 'MODERATE', 'SEVERE', 'LIFE_THREATENING']),
  reaction: text(250),
})

export function AddAllergyDialog({ patientId }: { patientId: string }) {
  return (
    <AddRecordDialog
      title="Add allergy"
      triggerLabel="Add allergy"
      savedMessage="Allergy saved"
      schema={allergySchema}
      defaultValues={{ allergen: '', type: 'DRUG', severity: 'MODERATE', reaction: '' }}
      path="allergies"
      patientId={patientId}
      toBody={(v) => ({ ...v, reaction: nullIfEmpty(v.reaction) })}
    >
      {({ register, control, formState: { errors } }) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Allergen *" htmlFor="allergen" error={errors.allergen?.message} className="sm:col-span-2">
            <Input id="allergen" placeholder="e.g. Penicillin, Peanuts" autoFocus {...register('allergen')} />
          </Field>
          <Field label="Type">
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <SimpleSelect
                  value={field.value}
                  onChange={field.onChange}
                  options={[
                    { value: 'DRUG', label: 'Drug / medicine' },
                    { value: 'FOOD', label: 'Food' },
                    { value: 'ENVIRONMENTAL', label: 'Environmental' },
                    { value: 'OTHER', label: 'Other' },
                  ]}
                />
              )}
            />
          </Field>
          <Field label="Severity">
            <Controller control={control} name="severity" render={({ field }) => <SimpleSelect value={field.value} onChange={field.onChange} options={toOptions(severityLabels)} />} />
          </Field>
          <Field label="Reaction" htmlFor="reaction" className="sm:col-span-2">
            <Input id="reaction" placeholder="e.g. Rash, swelling, breathing difficulty" {...register('reaction')} />
          </Field>
        </div>
      )}
    </AddRecordDialog>
  )
}

// ── Medical history ──

const historySchema = z.object({
  type: z.enum(['CHRONIC_CONDITION', 'PAST_ILLNESS', 'SURGERY', 'FAMILY_HISTORY', 'OTHER']),
  condition: z.string().trim().min(1, 'Describe the condition').max(250),
  status: z.enum(['ACTIVE', 'RESOLVED']),
  diagnosedOn: z.string().refine((v) => !v || v <= todayIST(), 'Cannot be in the future'),
  notes: text(1000),
})

export function AddHistoryDialog({ patientId }: { patientId: string }) {
  return (
    <AddRecordDialog
      title="Add medical history"
      triggerLabel="Add history"
      savedMessage="Medical history saved"
      schema={historySchema}
      defaultValues={{ type: 'CHRONIC_CONDITION', condition: '', status: 'ACTIVE', diagnosedOn: '', notes: '' }}
      path="history"
      patientId={patientId}
      toBody={(v) => ({ ...v, diagnosedOn: nullIfEmpty(v.diagnosedOn), notes: nullIfEmpty(v.notes) })}
    >
      {({ register, control, formState: { errors } }) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type">
            <Controller control={control} name="type" render={({ field }) => <SimpleSelect value={field.value} onChange={field.onChange} options={toOptions(historyTypeLabels)} />} />
          </Field>
          <Field label="Status">
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <SimpleSelect value={field.value} onChange={field.onChange} options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'RESOLVED', label: 'Resolved' }]} />
              )}
            />
          </Field>
          <Field label="Condition *" htmlFor="condition" error={errors.condition?.message} className="sm:col-span-2">
            <Input id="condition" placeholder="e.g. Type 2 diabetes, Appendectomy" autoFocus {...register('condition')} />
          </Field>
          <Field label="Since / date" htmlFor="diagnosedOn" error={errors.diagnosedOn?.message}>
            <Input id="diagnosedOn" type="date" max={todayIST()} {...register('diagnosedOn')} />
          </Field>
          <Field label="Notes" htmlFor="notes" className="sm:col-span-2">
            <Textarea id="notes" rows={2} {...register('notes')} />
          </Field>
        </div>
      )}
    </AddRecordDialog>
  )
}

// ── Medicines ──

const medicationSchema = z
  .object({
    medicineName: z.string().trim().min(1, 'Enter the medicine').max(150),
    dosage: text(60),
    frequency: text(100),
    route: text(40),
    startDate: z.string(),
    endDate: z.string(),
    isCurrent: z.boolean(),
    isPreferred: z.boolean(),
    notes: text(500),
  })
  .refine((v) => !v.startDate || !v.endDate || v.endDate >= v.startDate, { message: 'End date is before start date', path: ['endDate'] })

export function AddMedicationDialog({ patientId }: { patientId: string }) {
  return (
    <AddRecordDialog
      title="Add medicine"
      description="Current medicines and the patient's preferred brands."
      triggerLabel="Add medicine"
      savedMessage="Medicine saved"
      schema={medicationSchema}
      defaultValues={{ medicineName: '', dosage: '', frequency: '', route: '', startDate: '', endDate: '', isCurrent: true, isPreferred: false, notes: '' }}
      path="medications"
      patientId={patientId}
      toBody={(v) => ({
        ...v,
        dosage: nullIfEmpty(v.dosage),
        frequency: nullIfEmpty(v.frequency),
        route: nullIfEmpty(v.route),
        startDate: nullIfEmpty(v.startDate),
        endDate: nullIfEmpty(v.endDate),
        notes: nullIfEmpty(v.notes),
      })}
    >
      {({ register, control, formState: { errors } }) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Medicine *" htmlFor="medicineName" error={errors.medicineName?.message} className="sm:col-span-2">
            <Input id="medicineName" placeholder="e.g. Metformin 500" autoFocus {...register('medicineName')} />
          </Field>
          <Field label="Dose" htmlFor="dosage">
            <Input id="dosage" placeholder="e.g. 500 mg" {...register('dosage')} />
          </Field>
          <Field label="Frequency" htmlFor="frequency">
            <Input id="frequency" placeholder="e.g. 1-0-1 after food" {...register('frequency')} />
          </Field>
          <Field label="Start date" htmlFor="startDate">
            <Input id="startDate" type="date" {...register('startDate')} />
          </Field>
          <Field label="End date" htmlFor="endDate" error={errors.endDate?.message}>
            <Input id="endDate" type="date" {...register('endDate')} />
          </Field>
          <div className="flex flex-wrap gap-6 sm:col-span-2">
            <Controller
              control={control}
              name="isCurrent"
              render={({ field }) => (
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={field.value} onCheckedChange={(c) => field.onChange(c === true)} /> Currently taking
                </label>
              )}
            />
            <Controller
              control={control}
              name="isPreferred"
              render={({ field }) => (
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={field.value} onCheckedChange={(c) => field.onChange(c === true)} /> Preferred medicine / brand
                </label>
              )}
            />
          </div>
          <Field label="Notes" htmlFor="medNotes" className="sm:col-span-2">
            <Input id="medNotes" {...register('notes')} />
          </Field>
        </div>
      )}
    </AddRecordDialog>
  )
}

// ── Vitals ──

const num = (min: number, max: number, label: string) =>
  z.string().refine((v) => v.trim() === '' || (!Number.isNaN(Number(v)) && Number(v) >= min && Number(v) <= max), `${label}: ${min}–${max}`)

const vitalsSchema = z
  .object({
    bpSystolic: num(40, 300, 'Systolic'),
    bpDiastolic: num(20, 200, 'Diastolic'),
    pulse: num(20, 250, 'Pulse'),
    temperatureC: num(30, 45, 'Temperature °C'),
    spo2: num(50, 100, 'SpO₂'),
    respiratoryRate: num(4, 80, 'Resp. rate'),
    weightKg: num(0.3, 400, 'Weight'),
    heightCm: num(20, 250, 'Height'),
    bloodSugarMgDl: num(10, 1000, 'Blood sugar'),
    notes: text(500),
  })
  .refine((v) => Object.entries(v).some(([k, value]) => k !== 'notes' && value.trim() !== ''), { message: 'Enter at least one measurement', path: ['notes'] })

const vitalFields: { name: keyof z.input<typeof vitalsSchema>; label: string; integer?: boolean }[] = [
  { name: 'bpSystolic', label: 'BP systolic (mmHg)', integer: true },
  { name: 'bpDiastolic', label: 'BP diastolic (mmHg)', integer: true },
  { name: 'pulse', label: 'Pulse (/min)', integer: true },
  { name: 'temperatureC', label: 'Temperature (°C)' },
  { name: 'spo2', label: 'SpO₂ (%)', integer: true },
  { name: 'respiratoryRate', label: 'Resp. rate (/min)', integer: true },
  { name: 'weightKg', label: 'Weight (kg)' },
  { name: 'heightCm', label: 'Height (cm)' },
  { name: 'bloodSugarMgDl', label: 'Blood sugar (mg/dL)', integer: true },
]

export function AddVitalsDialog({ patientId }: { patientId: string }) {
  return (
    <AddRecordDialog
      title="Record vitals"
      triggerLabel="Record vitals"
      savedMessage="Vitals saved"
      schema={vitalsSchema}
      defaultValues={Object.fromEntries([...vitalFields.map((f) => [f.name, '']), ['notes', '']]) as z.input<typeof vitalsSchema>}
      path="vitals"
      patientId={patientId}
      toBody={(v) => {
        const body: Record<string, unknown> = { notes: nullIfEmpty(v.notes) }
        for (const f of vitalFields) {
          const raw = v[f.name].trim()
          body[f.name] = raw === '' ? null : f.integer ? Math.round(Number(raw)) : Number(raw)
        }
        return body
      }}
    >
      {({ register, formState: { errors } }) => (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {vitalFields.map((f, i) => (
            <Field key={f.name} label={f.label} htmlFor={f.name} error={errors[f.name]?.message}>
              <Input id={f.name} inputMode="decimal" autoFocus={i === 0} {...register(f.name)} />
            </Field>
          ))}
          <Field label="Notes" htmlFor="vitalNotes" error={errors.notes?.message} className="col-span-2 sm:col-span-3">
            <Input id="vitalNotes" {...register('notes')} />
          </Field>
        </div>
      )}
    </AddRecordDialog>
  )
}
