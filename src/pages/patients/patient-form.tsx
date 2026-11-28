import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { Field } from '@/components/page-header'
import { SimpleSelect } from '@/components/simple-select'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { bloodGroupLabels, genderLabels, todayIST, toOptions } from '@/lib/format'

const mobile = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'))

export const patientFormSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(100),
  lastName: z.string().trim().max(100),
  gender: z.enum(['MALE', 'FEMALE', 'OTHER'], 'Select gender'),
  dateOfBirth: z.string().refine((v) => !v || v <= todayIST(), 'Date of birth cannot be in the future'),
  bloodGroup: z.enum(['A_POS', 'A_NEG', 'B_POS', 'B_NEG', 'AB_POS', 'AB_NEG', 'O_POS', 'O_NEG', 'UNKNOWN']),
  phone: mobile,
  email: z.union([z.literal(''), z.email('Enter a valid email')]),
  addressLine: z.string().trim().max(250),
  city: z.string().trim().max(100),
  state: z.string().trim().max(100),
  pincode: z.union([z.literal(''), z.string().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit PIN code')]),
  emergencyContactName: z.string().trim().max(120),
  emergencyContactPhone: z.union([z.literal(''), mobile]),
  emergencyContactRelation: z.string().trim().max(60),
  idProofType: z.string(),
  idProofLast4: z.union([z.literal(''), z.string().regex(/^[A-Za-z0-9]{4}$/, 'Last 4 characters only')]),
  notes: z.string().max(1000),
  consent: z.boolean(),
})
export type PatientFormValues = z.input<typeof patientFormSchema>
type PatientFormOutput = z.output<typeof patientFormSchema>

export const emptyPatient: PatientFormValues = {
  firstName: '', lastName: '', gender: undefined as unknown as 'MALE', dateOfBirth: '', bloodGroup: 'UNKNOWN', phone: '', email: '',
  addressLine: '', city: '', state: 'Maharashtra', pincode: '', emergencyContactName: '', emergencyContactPhone: '',
  emergencyContactRelation: '', idProofType: '', idProofLast4: '', notes: '', consent: false,
}

const idProofOptions = [
  { value: 'AADHAAR', label: 'Aadhaar' },
  { value: 'PAN', label: 'PAN' },
  { value: 'VOTER_ID', label: 'Voter ID' },
  { value: 'PASSPORT', label: 'Passport' },
  { value: 'DRIVING_LICENCE', label: 'Driving licence' },
  { value: 'OTHER', label: 'Other' },
]

/** Turns form values into the API body: empty strings become null. */
export function toPatientPayload(values: PatientFormOutput) {
  const nullIfEmpty = (v: string) => (v.trim() === '' ? null : v.trim())
  return {
    firstName: values.firstName,
    lastName: nullIfEmpty(values.lastName),
    gender: values.gender,
    dateOfBirth: nullIfEmpty(values.dateOfBirth),
    bloodGroup: values.bloodGroup,
    phone: values.phone,
    email: nullIfEmpty(values.email),
    addressLine: nullIfEmpty(values.addressLine),
    city: nullIfEmpty(values.city),
    state: nullIfEmpty(values.state),
    pincode: nullIfEmpty(values.pincode),
    emergencyContactName: nullIfEmpty(values.emergencyContactName),
    emergencyContactPhone: nullIfEmpty(values.emergencyContactPhone),
    emergencyContactRelation: nullIfEmpty(values.emergencyContactRelation),
    idProofType: nullIfEmpty(values.idProofType),
    idProofLast4: nullIfEmpty(values.idProofLast4)?.toUpperCase() ?? null,
    notes: nullIfEmpty(values.notes),
  }
}

/** Shared registration / edit form. `requireConsent` adds the DPDP consent checkbox (registration only). */
export function PatientForm({
  defaultValues,
  requireConsent,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  defaultValues: PatientFormValues
  requireConsent: boolean
  submitLabel: string
  onSubmit: (payload: ReturnType<typeof toPatientPayload>) => Promise<void>
  onCancel?: () => void
}) {
  const schema = requireConsent
    ? patientFormSchema.refine((v) => v.consent, { message: 'The patient must give consent to register', path: ['consent'] })
    : patientFormSchema
  const form = useForm<PatientFormValues, unknown, PatientFormOutput>({ resolver: zodResolver(schema), defaultValues })
  const { errors, isSubmitting } = form.formState
  const reg = form.register

  const submit = form.handleSubmit(async (values) => {
    try {
      await onSubmit(toPatientPayload(values))
    } catch (error) {
      form.setError('root', { message: error instanceof Error ? error.message : 'Could not save' })
    }
  })

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <h2 className="text-sm font-semibold text-muted-foreground sm:col-span-2 lg:col-span-3">Personal details</h2>
        <Field label="First name *" htmlFor="firstName" error={errors.firstName?.message}>
          <Input id="firstName" autoFocus aria-invalid={!!errors.firstName} {...reg('firstName')} />
        </Field>
        <Field label="Last name" htmlFor="lastName" error={errors.lastName?.message}>
          <Input id="lastName" {...reg('lastName')} />
        </Field>
        <Field label="Gender *" htmlFor="gender" error={errors.gender?.message}>
          <Controller
            control={form.control}
            name="gender"
            render={({ field }) => (
              <SimpleSelect id="gender" value={field.value} onChange={field.onChange} options={toOptions(genderLabels)} aria-invalid={!!errors.gender} />
            )}
          />
        </Field>
        <Field label="Date of birth" htmlFor="dateOfBirth" error={errors.dateOfBirth?.message}>
          <Input id="dateOfBirth" type="date" max={todayIST()} {...reg('dateOfBirth')} />
        </Field>
        <Field label="Blood group" htmlFor="bloodGroup">
          <Controller
            control={form.control}
            name="bloodGroup"
            render={({ field }) => <SimpleSelect id="bloodGroup" value={field.value} onChange={field.onChange} options={toOptions(bloodGroupLabels)} />}
          />
        </Field>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <h2 className="text-sm font-semibold text-muted-foreground sm:col-span-2 lg:col-span-3">Contact</h2>
        <Field label="Mobile number *" htmlFor="phone" error={errors.phone?.message}>
          <Input id="phone" type="tel" inputMode="numeric" placeholder="98XXXXXXXX" aria-invalid={!!errors.phone} {...reg('phone')} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" {...reg('email')} />
        </Field>
        <Field label="Address" htmlFor="addressLine" className="sm:col-span-2 lg:col-span-1">
          <Input id="addressLine" {...reg('addressLine')} />
        </Field>
        <Field label="City" htmlFor="city">
          <Input id="city" {...reg('city')} />
        </Field>
        <Field label="State" htmlFor="state">
          <Input id="state" {...reg('state')} />
        </Field>
        <Field label="PIN code" htmlFor="pincode" error={errors.pincode?.message}>
          <Input id="pincode" inputMode="numeric" maxLength={6} {...reg('pincode')} />
        </Field>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <h2 className="text-sm font-semibold text-muted-foreground sm:col-span-2 lg:col-span-3">Emergency contact</h2>
        <Field label="Name" htmlFor="emergencyContactName">
          <Input id="emergencyContactName" {...reg('emergencyContactName')} />
        </Field>
        <Field label="Mobile number" htmlFor="emergencyContactPhone" error={errors.emergencyContactPhone?.message}>
          <Input id="emergencyContactPhone" type="tel" inputMode="numeric" {...reg('emergencyContactPhone')} />
        </Field>
        <Field label="Relation" htmlFor="emergencyContactRelation">
          <Input id="emergencyContactRelation" placeholder="e.g. Spouse" {...reg('emergencyContactRelation')} />
        </Field>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <h2 className="text-sm font-semibold text-muted-foreground sm:col-span-2 lg:col-span-3">ID proof (optional)</h2>
        <Field label="ID type" htmlFor="idProofType">
          <Controller
            control={form.control}
            name="idProofType"
            render={({ field }) => <SimpleSelect id="idProofType" value={field.value || null} onChange={field.onChange} options={idProofOptions} placeholder="None" />}
          />
        </Field>
        <Field label="Last 4 characters of ID" htmlFor="idProofLast4" error={errors.idProofLast4?.message} hint="For privacy, never enter the full Aadhaar number.">
          <Input id="idProofLast4" maxLength={4} {...reg('idProofLast4')} />
        </Field>
        <Field label="Notes" htmlFor="notes" className="sm:col-span-2 lg:col-span-3">
          <Textarea id="notes" rows={2} {...reg('notes')} />
        </Field>
      </section>

      {requireConsent && (
        <div className="flex flex-col gap-1 rounded-lg border bg-muted/40 p-3">
          <Controller
            control={form.control}
            name="consent"
            render={({ field }) => (
              <label className="flex items-start gap-3 text-sm">
                <Checkbox checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} className="mt-0.5" />
                <span>
                  The patient (or guardian) consents to Vithara HealthCare storing and using these details and their health records for
                  treatment, billing and legal record-keeping, as required under the Digital Personal Data Protection Act, 2023.
                </span>
              </label>
            )}
          />
          {errors.consent && <p className="text-xs text-destructive">{errors.consent.message}</p>}
        </div>
      )}

      {errors.root && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errors.root.message}
        </p>
      )}

      <div className="flex gap-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  )
}
