import { useQuery } from '@tanstack/react-query'
import { Printer } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useParams } from 'react-router'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { ageFrom, formatDate, formatDateTime, formatINR, fullName, genderLabels, paymentModeLabels } from '@/lib/format'
import type { Bill, HospitalProfile, LabOrder, Prescription } from '@/lib/types'

/** A4-style page with the hospital letterhead. The toolbar is hidden when printing. */
function PrintShell({ title, children }: { title: string; children: ReactNode }) {
  const { data: h } = useQuery({ queryKey: ['hospital-profile'], queryFn: () => api<HospitalProfile>('/settings/hospital-profile'), staleTime: Infinity })
  const address = [h?.addressLine, h?.city, h?.state, h?.pincode].filter(Boolean).join(', ')
  const [printedAt] = useState(() => new Date().toISOString())
  return (
    <div className="min-h-svh bg-muted/40 py-6 print:bg-white print:py-0">
      <div className="mx-auto mb-3 flex max-w-[210mm] justify-end gap-2 print:hidden">
        <Button onClick={() => window.print()}>
          <Printer /> Print
        </Button>
      </div>
      <article className="mx-auto max-w-[210mm] bg-white p-10 text-sm text-black shadow print:max-w-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between border-b-2 border-black pb-3">
          <div>
            <h1 className="text-xl font-bold">{h?.name ?? 'Vithara HealthCare'}</h1>
            {address && <p>{address}</p>}
            <p>{[h?.phone && `Ph: ${h.phone}`, h?.email].filter(Boolean).join(' · ')}</p>
          </div>
          <div className="text-right text-xs">
            {h?.gstin && <p>GSTIN: {h.gstin}</p>}
            {h?.registrationNumber && <p>Reg. No: {h.registrationNumber}</p>}
            <p className="mt-1 text-base font-semibold uppercase">{title}</p>
          </div>
        </header>
        {children}
        <footer className="mt-10 flex justify-between text-xs text-neutral-600">
          <span>Printed {formatDateTime(printedAt)}</span>
          <span>This is a computer-generated document.</span>
        </footer>
      </article>
    </div>
  )
}

function PatientBlock({ patient, right }: { patient: { firstName: string; lastName: string | null; uhid: string; gender: keyof typeof genderLabels; dateOfBirth: string | null; phone: string }; right: ReactNode }) {
  return (
    <section className="my-4 grid grid-cols-2 gap-4">
      <div>
        <p className="font-semibold">{fullName(patient)}</p>
        <p>
          UHID {patient.uhid} · {ageFrom(patient.dateOfBirth)} / {genderLabels[patient.gender]}
        </p>
        <p>Mobile {patient.phone}</p>
      </div>
      <div className="text-right">{right}</div>
    </section>
  )
}

export function PrintBillPage() {
  const { id = '' } = useParams()
  const { data: bill, isPending, isError, error } = useQuery({ queryKey: ['bill', id], queryFn: () => api<Bill>(`/bills/${id}`) })
  if (isError) return <p className="p-6">{error.message}</p>
  if (isPending) return <p className="p-6">Loading…</p>
  const due = bill.totalAmount - bill.paidAmount
  return (
    <PrintShell title={bill.type === 'IPD' ? 'In-patient bill' : 'Bill / Receipt'}>
      <PatientBlock
        patient={bill.patient}
        right={
          <>
            <p className="font-semibold">Bill No. {bill.billNumber}</p>
            <p>Date {formatDate(bill.finalizedAt ?? bill.createdAt)}</p>
            {bill.admission && (
              <p>
                {bill.admission.admissionNumber}: {formatDate(bill.admission.admittedAt)} – {bill.admission.dischargedAt ? formatDate(bill.admission.dischargedAt) : 'now'}
              </p>
            )}
          </>
        }
      />
      <table className="w-full border-collapse text-xs">
        <thead>
          <tr className="border-y border-black text-left">
            <th className="py-1">#</th>
            <th>Particulars</th>
            <th className="text-right">Qty</th>
            <th className="text-right">Rate</th>
            <th className="text-right">Disc.</th>
            <th className="text-right">GST</th>
            <th className="text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {(bill.items ?? []).map((i, n) => (
            <tr key={i.id} className="border-b border-neutral-200 align-top [&>td]:py-1">
              <td>{n + 1}</td>
              <td>{i.description}</td>
              <td className="text-right">{Number(i.quantity)}</td>
              <td className="text-right">{formatINR(i.unitPrice)}</td>
              <td className="text-right">{i.discountAmount ? formatINR(i.discountAmount) : '—'}</td>
              <td className="text-right">{i.taxAmount ? `${formatINR(i.taxAmount)} @${Number(i.taxRatePercent)}%` : '—'}</td>
              <td className="text-right">{formatINR(i.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 ml-auto w-64 text-sm">
        <Row label="Subtotal" value={formatINR(bill.subtotal)} />
        {bill.discountAmount > 0 && <Row label="Discount" value={`− ${formatINR(bill.discountAmount)}`} />}
        {bill.taxAmount > 0 && <Row label="GST" value={formatINR(bill.taxAmount)} />}
        <Row label="Total" value={formatINR(bill.totalAmount)} bold />
        <Row label="Received" value={formatINR(bill.paidAmount)} />
        <Row label={due >= 0 ? 'Balance due' : 'Refundable'} value={formatINR(Math.abs(due))} bold />
      </div>
      {(bill.payments ?? []).length > 0 && (
        <section className="mt-6 text-xs">
          <p className="font-semibold">Payments</p>
          {bill.payments!.map((p) => (
            <p key={p.id}>
              {formatDate(p.receivedAt)} · Receipt {p.receiptNumber} · {p.type === 'ADVANCE' ? 'Advance' : p.type === 'REFUND' ? 'Refund' : 'Payment'} by {paymentModeLabels[p.mode]}
              {p.referenceNumber && ` (${p.referenceNumber})`} · {p.type === 'REFUND' ? '− ' : ''}
              {formatINR(p.amount)}
            </p>
          ))}
        </section>
      )}
      <div className="mt-12 flex justify-end text-xs">
        <span className="border-t border-black px-6 pt-1">Authorised signatory</span>
      </div>
    </PrintShell>
  )
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between py-0.5 ${bold ? 'border-t border-black font-semibold' : ''}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}

export function PrintLabReportPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const { data: order, isPending, isError, error } = useQuery({ queryKey: ['lab-order', id], queryFn: () => api<LabOrder>(`/lab-orders/${id}`) })
  if (isError) return <p className="p-6">{error.message}</p>
  if (isPending) return <p className="p-6">Loading…</p>
  const done = order.items.filter((i) => i.status === 'COMPLETED')
  return (
    <PrintShell title="Laboratory report">
      <PatientBlock
        patient={order.patient}
        right={
          <>
            <p className="font-semibold">Order {order.orderNumber}</p>
            <p>Ordered {formatDateTime(order.orderedAt)}</p>
            {order.orderedByDoctor && <p>Ref. by {order.orderedByDoctor.fullName}</p>}
          </>
        }
      />
      {done.map((item) => (
        <section key={item.id} className="mb-5 break-inside-avoid">
          <h2 className="border-b border-black pb-0.5 font-semibold">
            {item.labTest.name} <span className="font-normal text-neutral-600">({item.labTest.sampleType ?? 'Sample'})</span>
          </h2>
          <table className="mt-1 w-full text-xs">
            <thead>
              <tr className="text-left text-neutral-600">
                <th className="py-1">Test</th>
                <th>Result</th>
                <th>Unit</th>
                <th>Reference range</th>
              </tr>
            </thead>
            <tbody>
              {item.results.map((r) => (
                <tr key={r.id}>
                  <td className="py-0.5">{r.parameterName}</td>
                  <td className={r.flag !== 'NORMAL' ? 'font-bold' : ''}>
                    {r.value}
                    {r.flag !== 'NORMAL' && ` (${r.flag === 'LOW' ? 'L' : r.flag === 'HIGH' ? 'H' : r.flag.toLowerCase()})`}
                  </td>
                  <td>{r.unit ?? ''}</td>
                  <td>{r.referenceRange ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-[11px] text-neutral-600">
            Sample collected {formatDateTime(item.sampleCollectedAt)} · Reported {formatDateTime(item.completedAt)}
          </p>
        </section>
      ))}
      {done.length < order.items.filter((i) => i.status !== 'CANCELLED').length && <p className="text-xs italic">Some tests in this order are still pending.</p>}
      <div className="mt-12 flex justify-between text-xs">
        <span>Printed by {user?.fullName}</span>
        <span className="border-t border-black px-6 pt-1">Lab technician / Pathologist</span>
      </div>
    </PrintShell>
  )
}

export function PrintPrescriptionPage() {
  const { id = '' } = useParams()
  const { data: rx, isPending, isError, error } = useQuery({ queryKey: ['prescription', id], queryFn: () => api<Prescription>(`/prescriptions/${id}`) })
  if (isError) return <p className="p-6">{error.message}</p>
  if (isPending) return <p className="p-6">Loading…</p>
  return (
    <PrintShell title="Prescription">
      <PatientBlock
        patient={rx.patient}
        right={
          <>
            <p className="font-semibold">{rx.doctor.fullName}</p>
            <p>{[rx.doctor.qualification, rx.doctor.specialty.name].filter(Boolean).join(' · ')}</p>
            {rx.doctor.registrationNumber && <p>Reg. No. {rx.doctor.registrationNumber}</p>}
            <p>Date {formatDate(rx.createdAt)}</p>
          </>
        }
      />
      {rx.patient.allergies && rx.patient.allergies.length > 0 && (
        <p className="mb-3 border border-black px-2 py-1 text-xs font-semibold">Allergies: {rx.patient.allergies.map((a) => a.allergen).join(', ')}</p>
      )}
      <p className="text-2xl font-bold">℞</p>
      <table className="mt-1 w-full border-collapse text-sm">
        <thead>
          <tr className="border-y border-black text-left text-xs">
            <th className="py-1">#</th>
            <th>Medicine</th>
            <th>Dose</th>
            <th>When</th>
            <th>Days</th>
            <th className="text-right">Qty</th>
          </tr>
        </thead>
        <tbody>
          {rx.items.map((i, n) => (
            <tr key={i.id} className="border-b border-neutral-200 align-top [&>td]:py-1.5">
              <td>{n + 1}</td>
              <td>
                <span className="font-medium">{i.medicineName}</span>
                {i.instructions && <span className="block text-xs">{i.instructions}</span>}
              </td>
              <td>{i.dosage ?? ''}</td>
              <td>{i.frequency ?? ''}</td>
              <td>{i.durationDays ?? ''}</td>
              <td className="text-right">{i.quantity ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rx.notes && (
        <section className="mt-4 text-sm">
          <p className="font-semibold">Advice</p>
          <p className="whitespace-pre-line">{rx.notes}</p>
        </section>
      )}
      <div className="mt-16 flex justify-end text-xs">
        <span className="border-t border-black px-6 pt-1">{rx.doctor.fullName}</span>
      </div>
    </PrintShell>
  )
}
