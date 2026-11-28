import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, BadgePercent, CheckCircle2, IndianRupee, Loader2, Plus, Printer, RotateCcw, Trash2, XCircle } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { EmptyState, Field, PageHeader } from '@/components/page-header'
import { PaymentDialog } from '@/components/payment-dialog'
import { SimpleSelect } from '@/components/simple-select'
import { BillStatusBadge } from '@/components/status-badges'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { formatDate, formatDateTime, formatINR, fullName, paymentModeLabels, rupeesToPaise, toOptions } from '@/lib/format'
import type { Bill, BillItem, PaymentMode, ServiceCharge } from '@/lib/types'

interface Billable {
  consultations: { appointmentId: string; date: string; doctorName: string; type: string; fee: number }[]
  labTests: { labOrderItemId: string; orderNumber: string; orderedAt: string; name: string; price: number }[]
}

const categoryOptions = [
  { value: 'MEDICINE', label: 'Medicine' },
  { value: 'PROCEDURE', label: 'Procedure' },
  { value: 'CONSULTATION', label: 'Consultation' },
  { value: 'LAB_TEST', label: 'Lab test' },
  { value: 'NURSING', label: 'Nursing' },
  { value: 'OTHER', label: 'Other' },
]

function useRefreshBill(id: string) {
  const queryClient = useQueryClient()
  return async () => {
    await queryClient.invalidateQueries({ queryKey: ['bill', id] })
    await queryClient.invalidateQueries({ queryKey: ['bills'] })
    await queryClient.invalidateQueries({ queryKey: ['billable'] })
    await queryClient.invalidateQueries({ queryKey: ['bill-preview'] })
  }
}

/** Panel for adding lines to a draft bill. */
function AddItems({ bill }: { bill: Bill }) {
  const refresh = useRefreshBill(bill.id)
  const { data: billable } = useQuery({ queryKey: ['billable', bill.patient.id], queryFn: () => api<Billable>(`/patients/${bill.patient.id}/billable`), enabled: bill.type !== 'IPD' })
  const { data: services } = useQuery({ queryKey: ['service-charges', false], queryFn: () => api<ServiceCharge[]>('/service-charges') })
  const [serviceId, setServiceId] = useState<string | null>(null)
  const [serviceQty, setServiceQty] = useState('1')
  const [custom, setCustom] = useState({ category: 'MEDICINE', description: '', quantity: '1', price: '', gst: '0' })

  const add = useMutation({
    mutationFn: (body: object) => api(`/bills/${bill.id}/items`, { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: refresh,
    onError: (e) => toast.error(e.message),
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Add to bill</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {billable && (billable.consultations.length > 0 || billable.labTests.length > 0) && (
          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-muted-foreground">Not billed yet for this patient</p>
            <div className="flex flex-wrap gap-2">
              {billable.consultations.map((c) => (
                <Button key={c.appointmentId} size="sm" variant="outline" disabled={add.isPending} onClick={() => add.mutate({ kind: 'consultation', appointmentId: c.appointmentId })}>
                  <Plus /> {c.type === 'FOLLOW_UP' ? 'Follow-up' : 'Consultation'} · {c.doctorName} · {formatDate(c.date)} · {formatINR(c.fee)}
                </Button>
              ))}
              {billable.labTests.map((t) => (
                <Button key={t.labOrderItemId} size="sm" variant="outline" disabled={add.isPending} onClick={() => add.mutate({ kind: 'lab', labOrderItemId: t.labOrderItemId })}>
                  <Plus /> {t.name} · {formatINR(t.price)}
                </Button>
              ))}
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Service / procedure" className="min-w-64 flex-1">
            <SimpleSelect value={serviceId} onChange={setServiceId} options={(services ?? []).map((s) => ({ value: s.id, label: `${s.name} — ${formatINR(s.price)}` }))} placeholder="Choose from price list" />
          </Field>
          <Field label="Qty" htmlFor="svc-qty">
            <Input id="svc-qty" className="w-20" inputMode="decimal" value={serviceQty} onChange={(e) => setServiceQty(e.target.value)} />
          </Field>
          <Button
            variant="outline"
            disabled={!serviceId || !(Number(serviceQty) > 0) || add.isPending}
            onClick={() => add.mutate({ kind: 'service', serviceChargeId: serviceId, quantity: Number(serviceQty) }, { onSuccess: () => setServiceId(null) })}
          >
            <Plus /> Add
          </Button>
        </div>
        <div className="grid items-end gap-2 sm:grid-cols-[9rem_1fr_5rem_7rem_5rem_auto]">
          <Field label="Other item">
            <SimpleSelect value={custom.category} onChange={(v) => setCustom({ ...custom, category: v })} options={categoryOptions} />
          </Field>
          <Field label="Description" htmlFor="c-desc">
            <Input id="c-desc" value={custom.description} onChange={(e) => setCustom({ ...custom, description: e.target.value })} placeholder="e.g. Paracetamol 500 (strip of 10)" />
          </Field>
          <Field label="Qty" htmlFor="c-qty">
            <Input id="c-qty" inputMode="decimal" value={custom.quantity} onChange={(e) => setCustom({ ...custom, quantity: e.target.value })} />
          </Field>
          <Field label="Rate (₹)" htmlFor="c-price">
            <Input id="c-price" inputMode="decimal" value={custom.price} onChange={(e) => setCustom({ ...custom, price: e.target.value })} />
          </Field>
          <Field label="GST %" htmlFor="c-gst">
            <Input id="c-gst" inputMode="decimal" value={custom.gst} onChange={(e) => setCustom({ ...custom, gst: e.target.value })} />
          </Field>
          <Button
            variant="outline"
            disabled={custom.description.trim().length < 2 || rupeesToPaise(custom.price) == null || !(Number(custom.quantity) > 0) || add.isPending}
            onClick={() =>
              add.mutate(
                {
                  kind: 'custom',
                  category: custom.category,
                  description: custom.description.trim(),
                  quantity: Number(custom.quantity),
                  unitPrice: rupeesToPaise(custom.price),
                  taxRatePercent: Number(custom.gst) || 0,
                },
                { onSuccess: () => setCustom({ ...custom, description: '', quantity: '1', price: '' }) },
              )
            }
          >
            <Plus /> Add
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function DiscountDialog({ bill, item, onClose }: { bill: Bill; item: BillItem; onClose: () => void }) {
  const refresh = useRefreshBill(bill.id)
  const [amount, setAmount] = useState(item.discountAmount ? String(item.discountAmount / 100) : '')
  const [reason, setReason] = useState('')
  const save = useMutation({
    mutationFn: () => api(`/bills/${bill.id}/items/${item.id}/discount`, { method: 'POST', body: JSON.stringify({ discountAmount: rupeesToPaise(amount), reason }) }),
    onSuccess: async () => {
      await refresh()
      toast.success('Discount applied')
      onClose()
    },
    onError: (e) => toast.error(e.message),
  })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Discount</DialogTitle>
          <DialogDescription>
            {item.description} · {formatINR(Math.round(Number(item.quantity) * item.unitPrice))}. GST is charged on the discounted amount.
          </DialogDescription>
        </DialogHeader>
        <Field label="Discount (₹)" htmlFor="d-amt">
          <Input id="d-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
        </Field>
        <Field label="Reason" htmlFor="d-reason">
          <Input id="d-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Senior citizen concession" />
        </Field>
        <DialogFooter>
          <Button onClick={() => save.mutate()} disabled={rupeesToPaise(amount) == null || reason.trim().length < 2 || save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Apply discount
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RefundDialog({ bill, onClose }: { bill: Bill; onClose: () => void }) {
  const refresh = useRefreshBill(bill.id)
  const excess = bill.paidAmount - bill.totalAmount
  const [amount, setAmount] = useState(excess > 0 ? String(excess / 100) : '')
  const [mode, setMode] = useState<PaymentMode>('CASH')
  const [reference, setReference] = useState('')
  const [reason, setReason] = useState(excess > 0 ? 'Excess advance returned' : '')
  const save = useMutation({
    mutationFn: () => api(`/bills/${bill.id}/refund`, { method: 'POST', body: JSON.stringify({ amount: rupeesToPaise(amount), mode, referenceNumber: reference.trim() || null, reason }) }),
    onSuccess: async () => {
      await refresh()
      toast.success('Refund recorded')
      onClose()
    },
    onError: (e) => toast.error(e.message),
  })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Refund</DialogTitle>
          <DialogDescription>
            Received so far: {formatINR(bill.paidAmount)}
            {excess > 0 && ` · ${formatINR(excess)} more than the bill`}. Use a refund to return excess money. If a charge on this bill was wrong, refund the full amount,
            cancel the bill and make a corrected one — issued bills cannot be edited.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Amount (₹)" htmlFor="rf-amt">
            <Input id="rf-amt" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Paid back by">
            <SimpleSelect value={mode} onChange={(v) => setMode(v as PaymentMode)} options={toOptions(paymentModeLabels)} />
          </Field>
          {mode !== 'CASH' && (
            <Field label="Reference no." htmlFor="rf-ref" className="sm:col-span-2">
              <Input id="rf-ref" value={reference} onChange={(e) => setReference(e.target.value)} />
            </Field>
          )}
          <Field label="Reason" htmlFor="rf-reason" className="sm:col-span-2">
            <Input id="rf-reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="destructive" onClick={() => save.mutate()} disabled={!rupeesToPaise(amount) || reason.trim().length < 2 || save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Record refund
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function BillDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const refresh = useRefreshBill(id)
  const [dialog, setDialog] = useState<{ kind: 'pay' | 'refund' } | { kind: 'discount'; item: BillItem } | null>(null)
  const { data: bill, isPending, isError, error } = useQuery({ queryKey: ['bill', id], queryFn: () => api<Bill>(`/bills/${id}`) })

  const action = useMutation({
    mutationFn: ({ path, body, method = 'POST' }: { path: string; body?: object; method?: string }) => api(path, { method, body: body ? JSON.stringify(body) : undefined }),
    onSuccess: refresh,
    onError: (e) => toast.error(e.message),
  })

  if (isError) return <EmptyState>{error.message}</EmptyState>
  if (isPending) return <Skeleton className="h-96 w-full" />

  const isFinance = user?.role === 'ADMIN' || user?.role === 'ACCOUNTANT'
  const draft = bill.status === 'DRAFT'
  const due = bill.totalAmount - bill.paidAmount
  const items = bill.items ?? []
  const payments = bill.payments ?? []

  return (
    <div className="flex flex-col gap-4">
      <Link to="/billing" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Billing
      </Link>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {bill.billNumber} <BillStatusBadge status={bill.status} />
          </span>
        }
        description={
          <span className="flex flex-wrap gap-x-3">
            <Link to={`/patients/${bill.patient.id}`} className="font-medium text-foreground hover:underline">
              {fullName(bill.patient)}
            </Link>
            <span>{bill.patient.uhid}</span>
            <span>{bill.type === 'IPD' ? 'In-patient' : 'Out-patient'} bill</span>
            {bill.admission && (
              <Link to={`/admissions/${bill.admission.id}`} className="hover:underline">
                {bill.admission.admissionNumber}
              </Link>
            )}
            <span>Created {formatDateTime(bill.createdAt)}</span>
          </span>
        }
        actions={
          <>
            {!draft && bill.status !== 'CANCELLED' && (
              <Link to={`/print/bill/${bill.id}`} target="_blank" className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-sm hover:bg-muted">
                <Printer className="size-4" aria-hidden /> Print
              </Link>
            )}
            {draft && (
              <Button
                onClick={() => window.confirm('Issue this bill? It cannot be edited afterwards.') && action.mutate({ path: `/bills/${bill.id}/finalize` })}
                disabled={items.length === 0 || action.isPending}
              >
                <CheckCircle2 /> Finalize bill
              </Button>
            )}
            {(bill.status === 'FINALIZED' || bill.status === 'PARTIALLY_PAID') && (
              <Button onClick={() => setDialog({ kind: 'pay' })}>
                <IndianRupee /> Collect payment
              </Button>
            )}
            {isFinance && bill.paidAmount > 0 && (
              <Button variant="outline" onClick={() => setDialog({ kind: 'refund' })}>
                <RotateCcw /> Refund
              </Button>
            )}
            {isFinance && bill.status !== 'CANCELLED' && bill.paidAmount === 0 && (
              <Button
                variant="ghost"
                onClick={() => {
                  const reason = window.prompt('Why is this bill being cancelled?')
                  if (reason && reason.trim().length >= 2) action.mutate({ path: `/bills/${bill.id}/cancel`, body: { reason: reason.trim() } })
                }}
              >
                <XCircle /> Cancel bill
              </Button>
            )}
          </>
        }
      />

      {draft && bill.type === 'IPD' && (
        <p className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
          Room, nursing, doctor rounds and lab tests are added automatically and refreshed when the bill is finalized after discharge. Add medicines, procedures or other charges below.
        </p>
      )}

      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Item</TableHead>
              <TableHead className="text-right">Qty</TableHead>
              <TableHead className="text-right">Rate</TableHead>
              <TableHead className="hidden text-right sm:table-cell">Discount</TableHead>
              <TableHead className="hidden text-right sm:table-cell">GST</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              {draft && <TableHead className="w-20" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="text-center text-muted-foreground">
                  No items yet.
                </TableCell>
              </TableRow>
            )}
            {items.map((i) => (
              <TableRow key={i.id}>
                <TableCell>
                  {i.description}
                  <div className="text-xs text-muted-foreground capitalize">{i.category.toLowerCase().replace('_', ' ')}</div>
                </TableCell>
                <TableCell className="text-right tabular-nums">{Number(i.quantity)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatINR(i.unitPrice)}</TableCell>
                <TableCell className="hidden text-right tabular-nums sm:table-cell">{i.discountAmount ? `− ${formatINR(i.discountAmount)}` : '—'}</TableCell>
                <TableCell className="hidden text-right tabular-nums sm:table-cell">{i.taxAmount ? `${formatINR(i.taxAmount)} (${Number(i.taxRatePercent)}%)` : '—'}</TableCell>
                <TableCell className="text-right tabular-nums">{formatINR(i.amount)}</TableCell>
                {draft && (
                  <TableCell className="text-right">
                    {isFinance && (
                      <Button variant="ghost" size="icon-sm" aria-label="Discount" onClick={() => setDialog({ kind: 'discount', item: i })}>
                        <BadgePercent />
                      </Button>
                    )}
                    <Button variant="ghost" size="icon-sm" aria-label="Remove" onClick={() => action.mutate({ path: `/bills/${bill.id}/items/${i.id}`, method: 'DELETE' })}>
                      <Trash2 />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={draft ? 6 : 5} className="hidden sm:table-cell">Subtotal</TableCell>
              <TableCell className="text-right tabular-nums">{formatINR(bill.subtotal)}</TableCell>
            </TableRow>
            {bill.discountAmount > 0 && (
              <TableRow>
                <TableCell colSpan={draft ? 6 : 5}>Discount</TableCell>
                <TableCell className="text-right tabular-nums">− {formatINR(bill.discountAmount)}</TableCell>
              </TableRow>
            )}
            {bill.taxAmount > 0 && (
              <TableRow>
                <TableCell colSpan={draft ? 6 : 5}>GST</TableCell>
                <TableCell className="text-right tabular-nums">{formatINR(bill.taxAmount)}</TableCell>
              </TableRow>
            )}
            <TableRow>
              <TableCell colSpan={draft ? 6 : 5} className="font-semibold">Total</TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{formatINR(bill.totalAmount)}</TableCell>
            </TableRow>
            {!draft && (
              <>
                <TableRow>
                  <TableCell colSpan={5}>Received</TableCell>
                  <TableCell className="text-right tabular-nums">{formatINR(bill.paidAmount)}</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell colSpan={5} className="font-semibold">{due >= 0 ? 'Balance due' : 'Refundable to patient'}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{formatINR(Math.abs(due))}</TableCell>
                </TableRow>
              </>
            )}
          </TableFooter>
        </Table>
      </Card>

      {draft && <AddItems bill={bill} />}

      {payments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Payments</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-1 text-sm">
            {payments.map((p) => (
              <div key={p.id} className="flex justify-between gap-2">
                <span>
                  {formatDateTime(p.receivedAt)} · {p.receiptNumber} · {p.type === 'ADVANCE' ? 'Advance' : p.type === 'REFUND' ? 'Refund' : 'Payment'} · {paymentModeLabels[p.mode]}
                  {p.referenceNumber && <span className="text-muted-foreground"> · {p.referenceNumber}</span>}
                  {p.notes && <span className="text-muted-foreground"> · {p.notes}</span>}
                </span>
                <span className="tabular-nums">
                  {p.type === 'REFUND' ? '− ' : ''}
                  {formatINR(p.amount)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {dialog?.kind === 'pay' && <PaymentDialog billId={bill.id} due={due} title={`Payment — ${bill.billNumber}`} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'refund' && <RefundDialog bill={bill} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'discount' && <DiscountDialog bill={bill} item={dialog.item} onClose={() => setDialog(null)} />}
    </div>
  )
}
