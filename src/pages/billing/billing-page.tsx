import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Loader2, Pencil, Plus } from 'lucide-react'
import { downloadFile } from '@/lib/download'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { EmptyState, Field, PageHeader } from '@/components/page-header'
import { PatientPicker } from '@/components/patient-picker'
import { SimpleSelect } from '@/components/simple-select'
import { BillStatusBadge } from '@/components/status-badges'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { addDays, billStatusLabels, formatDate, formatDayShort, formatINR, fullName, rupeesToPaise, todayIST, toOptions } from '@/lib/format'
import type { Bill, PatientSummary, ServiceCharge } from '@/lib/types'

function NewBillDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const [patient, setPatient] = useState<PatientSummary | null>(null)
  const create = useMutation({
    mutationFn: () => api<Bill>('/bills', { method: 'POST', body: JSON.stringify({ patientId: patient!.id, type: 'OPD' }) }),
    onSuccess: (bill) => navigate(`/billing/${bill.id}`),
    onError: (e) => toast.error(e.message),
  })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New OPD bill</DialogTitle>
          <DialogDescription>For consultations, lab tests and services. In-patient bills are made from the admission page.</DialogDescription>
        </DialogHeader>
        <PatientPicker value={patient} onChange={setPatient} />
        <DialogFooter>
          <Button onClick={() => create.mutate()} disabled={!patient || create.isPending}>
            {create.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Create bill
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function BillsList() {
  const [params, setParams] = useSearchParams()
  const [creating, setCreating] = useState(false)
  const view = params.get('view') ?? 'today'
  const date = params.get('date') ?? todayIST()
  const status = params.get('status') ?? ''
  const query =
    view === 'due'
      ? new URLSearchParams({ due: 'true' })
      : view === 'drafts'
        ? new URLSearchParams({ status: 'DRAFT' })
        : new URLSearchParams({ date, ...(status && { status }) })
  const { data, isPending, isError, error } = useQuery({ queryKey: ['bills', query.toString()], queryFn: () => api<Bill[]>(`/bills?${query}`) })
  const set = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    setParams(next, { replace: true })
  }
  const total = (data ?? []).filter((b) => b.status !== 'CANCELLED').reduce((s, b) => s + b.totalAmount, 0)
  const due = (data ?? []).filter((b) => b.status === 'FINALIZED' || b.status === 'PARTIALLY_PAID').reduce((s, b) => s + b.totalAmount - b.paidAmount, 0)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <SimpleSelect
          className="w-48"
          value={view}
          onChange={(v) => set({ view: v === 'today' ? null : v })}
          options={[
            { value: 'today', label: 'Bills by date' },
            { value: 'due', label: 'Unpaid & part-paid' },
            { value: 'drafts', label: 'Drafts (not issued)' },
          ]}
        />
        {view === 'today' && (
          <>
            <Input type="date" value={date} onChange={(e) => e.target.value && set({ date: e.target.value })} className="w-40" aria-label="Date" />
            <Button variant="ghost" size="sm" onClick={() => set({ date: addDays(date, -1) })}>
              Previous day
            </Button>
            <SimpleSelect className="w-40" value={status || 'all'} onChange={(v) => set({ status: v === 'all' ? null : v })} options={[{ value: 'all', label: 'All statuses' }, ...toOptions(billStatusLabels)]} />
          </>
        )}
        <Button className="ml-auto" onClick={() => setCreating(true)}>
          <Plus /> New OPD bill
        </Button>
      </div>
      {isError ? (
        <EmptyState>{error.message}</EmptyState>
      ) : isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : data.length === 0 ? (
        <EmptyState>No bills {view === 'today' ? `on ${formatDayShort(date)}` : 'here'}.</EmptyState>
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bill</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead className="hidden md:table-cell">Date</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((b) => (
                <TableRow key={b.id}>
                  <TableCell>
                    <Link to={`/billing/${b.id}`} className="font-mono text-xs hover:underline">
                      {b.billNumber}
                    </Link>
                    <Badge variant="outline" className="ml-2 text-[10px]">
                      {b.type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Link to={`/billing/${b.id}`} className="font-medium hover:underline">
                      {fullName(b.patient)}
                    </Link>
                    <div className="text-xs text-muted-foreground">
                      {b.patient.uhid}
                      {b.admission && ` · ${b.admission.admissionNumber}`}
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-xs md:table-cell">{formatDate(b.createdAt)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatINR(b.totalAmount)}</TableCell>
                  <TableCell className="text-right tabular-nums">{b.status === 'CANCELLED' || b.status === 'DRAFT' ? '—' : formatINR(b.totalAmount - b.paidAmount)}</TableCell>
                  <TableCell>
                    <BillStatusBadge status={b.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3}>{data.length} bill(s)</TableCell>
                <TableCell className="text-right tabular-nums">{formatINR(total)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatINR(due)}</TableCell>
                <TableCell />
              </TableRow>
            </TableFooter>
          </Table>
        </Card>
      )}
      {creating && <NewBillDialog onClose={() => setCreating(false)} />}
    </div>
  )
}

function ServiceDialog({ service, onClose }: { service?: ServiceCharge; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [f, setF] = useState({
    code: service?.code ?? '',
    name: service?.name ?? '',
    category: service?.category ?? 'PROCEDURE',
    price: service ? String(service.price / 100) : '',
    gst: service ? String(Number(service.gstRatePercent)) : '0',
    isActive: service?.isActive ?? true,
  })
  const save = useMutation({
    mutationFn: () => {
      const body = { code: f.code.trim(), name: f.name.trim(), category: f.category, price: rupeesToPaise(f.price), gstRatePercent: Number(f.gst), ...(service && { isActive: f.isActive }) }
      return service ? api(`/service-charges/${service.id}`, { method: 'PATCH', body: JSON.stringify(body) }) : api('/service-charges', { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['service-charges'] })
      toast.success('Price list updated')
      onClose()
    },
    onError: (e) => toast.error(e.message),
  })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{service ? `Edit ${service.name}` : 'Add service'}</DialogTitle>
          <DialogDescription>Changing a price does not change bills already issued.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Code" htmlFor="s-code">
            <Input id="s-code" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} />
          </Field>
          <Field label="Category">
            <SimpleSelect
              value={f.category}
              onChange={(v) => setF({ ...f, category: v as ServiceCharge['category'] })}
              options={[
                { value: 'PROCEDURE', label: 'Procedure' },
                { value: 'NURSING', label: 'Nursing' },
                { value: 'CONSUMABLE', label: 'Consumable' },
                { value: 'OTHER', label: 'Other' },
              ]}
            />
          </Field>
          <Field label="Name" htmlFor="s-name" className="sm:col-span-2">
            <Input id="s-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Price (₹)" htmlFor="s-price">
            <Input id="s-price" inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
          </Field>
          <Field label="GST %" htmlFor="s-gst" hint="Most healthcare services are exempt (0%).">
            <Input id="s-gst" inputMode="decimal" value={f.gst} onChange={(e) => setF({ ...f, gst: e.target.value })} />
          </Field>
          {service && (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={f.isActive} onCheckedChange={(c) => setF({ ...f, isActive: c === true })} /> Active
            </label>
          )}
        </div>
        <DialogFooter>
          <Button onClick={() => save.mutate()} disabled={save.isPending || rupeesToPaise(f.price) == null || !f.name.trim() || !f.code.trim()}>
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Services({ canEdit }: { canEdit: boolean }) {
  const { data, isPending } = useQuery({ queryKey: ['service-charges', canEdit], queryFn: () => api<ServiceCharge[]>(`/service-charges?includeInactive=${canEdit}`) })
  const [editing, setEditing] = useState<{ service?: ServiceCharge } | null>(null)
  if (isPending) return <Skeleton className="h-48 w-full" />
  return (
    <div className="flex flex-col gap-3">
      {canEdit && (
        <Button className="w-fit" onClick={() => setEditing({})}>
          <Plus /> Add service
        </Button>
      )}
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Service</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">GST</TableHead>
              <TableHead className="text-right">Price</TableHead>
              {canEdit && <TableHead className="w-12" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data ?? []).map((s) => (
              <TableRow key={s.id} className={s.isActive ? '' : 'opacity-50'}>
                <TableCell>
                  {s.name} <span className="font-mono text-xs text-muted-foreground">{s.code}</span>
                </TableCell>
                <TableCell className="capitalize">{s.category.toLowerCase()}</TableCell>
                <TableCell className="text-right">{Number(s.gstRatePercent)}%</TableCell>
                <TableCell className="text-right tabular-nums">{formatINR(s.price)}</TableCell>
                {canEdit && (
                  <TableCell>
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${s.name}`} onClick={() => setEditing({ service: s })}>
                      <Pencil />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      {editing && <ServiceDialog service={editing.service} onClose={() => setEditing(null)} />}
    </div>
  )
}

interface Collections {
  rows: { date: string; byMode: Record<string, number>; received: number; refunded: number; net: number; count: number }[]
  totals: { received: number; refunded: number; net: number; byMode: Record<string, number> }
}

function Reports() {
  const [from, setFrom] = useState(addDays(todayIST(), -6))
  const [to, setTo] = useState(todayIST())
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['reports', 'collections', from, to],
    queryFn: () => api<Collections>(`/reports/collections?from=${from}&to=${to}`),
    enabled: from <= to,
  })
  const modes = ['CASH', 'UPI', 'CARD', 'BANK_TRANSFER']
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-base">
          Daily collections
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="ml-auto w-40" aria-label="From" />
          <span className="text-sm font-normal">to</span>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" aria-label="To" />
          <Button size="sm" variant="outline" onClick={() => downloadFile(`/exports/collections.csv?from=${from}&to=${to}`, 'collections.csv').catch((e) => toast.error(e.message))}>
            <Download /> Collections
          </Button>
          <Button size="sm" variant="outline" onClick={() => downloadFile(`/exports/bills.csv?from=${from}&to=${to}`, 'bills.csv').catch((e) => toast.error(e.message))}>
            <Download /> Bills
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isError ? (
          <EmptyState>{error.message}</EmptyState>
        ) : isPending ? (
          <Skeleton className="h-32 w-full" />
        ) : data.rows.length === 0 ? (
          <EmptyState>No money received in this period.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Cash</TableHead>
                <TableHead className="text-right">UPI</TableHead>
                <TableHead className="text-right">Card</TableHead>
                <TableHead className="text-right">Bank</TableHead>
                <TableHead className="text-right">Refunds</TableHead>
                <TableHead className="text-right">Net</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((r) => (
                <TableRow key={r.date}>
                  <TableCell>{formatDayShort(r.date)}</TableCell>
                  {modes.map((m) => (
                    <TableCell key={m} className="text-right tabular-nums">{formatINR(r.byMode[m])}</TableCell>
                  ))}
                  <TableCell className="text-right tabular-nums">{formatINR(r.refunded)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatINR(r.net)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell>Total</TableCell>
                {modes.map((m) => (
                  <TableCell key={m} className="text-right tabular-nums">{formatINR(data.totals.byMode[m])}</TableCell>
                ))}
                <TableCell className="text-right tabular-nums">{formatINR(data.totals.refunded)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatINR(data.totals.net)}</TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}

export function BillingPage() {
  const { user } = useAuth()
  const isFinance = user?.role === 'ADMIN' || user?.role === 'ACCOUNTANT'
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Billing" description="Bills, payments, the price list and collections." />
      <Tabs defaultValue="bills">
        <TabsList>
          <TabsTrigger value="bills">Bills</TabsTrigger>
          <TabsTrigger value="services">Services & prices</TabsTrigger>
          {isFinance && <TabsTrigger value="reports">Collections</TabsTrigger>}
        </TabsList>
        <TabsContent value="bills" className="mt-4">
          <BillsList />
        </TabsContent>
        <TabsContent value="services" className="mt-4">
          <Services canEdit={isFinance} />
        </TabsContent>
        {isFinance && (
          <TabsContent value="reports" className="mt-4">
            <Reports />
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}
