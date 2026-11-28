import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Field } from '@/components/page-header'
import { SimpleSelect } from '@/components/simple-select'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { formatINR, paymentModeLabels, rupeesToPaise, toOptions } from '@/lib/format'
import type { Payment, PaymentMode } from '@/lib/types'

/**
 * Take money: against a finalized bill (`billId`), or as an advance deposit for an admission (`admissionId`).
 * Card/UPI/bank need a transaction reference.
 */
export function PaymentDialog({
  billId,
  admissionId,
  due,
  title,
  onClose,
}: {
  billId?: string
  admissionId?: string
  due?: number
  title: string
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [amount, setAmount] = useState(due && due > 0 ? String(due / 100) : '')
  const [mode, setMode] = useState<PaymentMode>('CASH')
  const [reference, setReference] = useState('')
  const [error, setError] = useState<string | null>(null)

  const pay = useMutation({
    mutationFn: () =>
      api<Payment>('/payments', {
        method: 'POST',
        body: JSON.stringify({ billId, admissionId, amount: rupeesToPaise(amount), mode, referenceNumber: reference.trim() || null }),
      }),
    onSuccess: async (p) => {
      await queryClient.invalidateQueries({ queryKey: ['bill'] })
      await queryClient.invalidateQueries({ queryKey: ['bills'] })
      await queryClient.invalidateQueries({ queryKey: ['admission'] })
      await queryClient.invalidateQueries({ queryKey: ['bill-preview'] })
      toast.success(`Received ${formatINR(p.amount)} — receipt ${p.receiptNumber}`)
      onClose()
    },
    onError: (e) => setError(e.message),
  })

  const submit = () => {
    setError(null)
    const paise = rupeesToPaise(amount)
    if (!paise) return setError('Enter the amount received')
    if (due != null && due > 0 && paise > due) return setError(`The balance due is only ${formatINR(due)}`)
    if (mode !== 'CASH' && !reference.trim()) return setError('Enter the transaction / reference number')
    pay.mutate()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {due != null && <DialogDescription>Balance due: {formatINR(due)}</DialogDescription>}
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Amount (₹)" htmlFor="pay-amount">
            <Input id="pay-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          </Field>
          <Field label="Paid by">
            <SimpleSelect value={mode} onChange={(v) => setMode(v as PaymentMode)} options={toOptions(paymentModeLabels)} />
          </Field>
          {mode !== 'CASH' && (
            <Field label="Transaction / reference no." htmlFor="pay-ref" className="sm:col-span-2">
              <Input id="pay-ref" value={reference} onChange={(e) => setReference(e.target.value)} placeholder={mode === 'UPI' ? 'UPI transaction ID' : 'Reference number'} />
            </Field>
          )}
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button onClick={submit} disabled={pay.isPending}>
            {pay.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Record payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
