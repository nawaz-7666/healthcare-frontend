import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, FlaskConical, Loader2, Pencil, Plus, Printer, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { LabOrderDialog, ResultsDialog, useLabCatalog } from '@/components/lab-dialogs'
import { EmptyState, Field, PageHeader } from '@/components/page-header'
import { SimpleSelect } from '@/components/simple-select'
import { LabStatusBadge, ResultFlagMark } from '@/components/status-badges'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { addDays, ageFrom, formatDateTime, formatDayShort, formatINR, fullName, genderShort, labStatusLabels, rupeesToPaise, todayIST, toOptions } from '@/lib/format'
import type { LabOrder, LabTest } from '@/lib/types'

function Worklist() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const date = params.get('date') ?? todayIST()
  const status = params.get('status') ?? ''
  const [ordering, setOrdering] = useState(false)
  const [results, setResults] = useState<{ order: LabOrder; itemId: string } | null>(null)
  const isTech = user?.role === 'LAB_TECH'
  const canOrder = ['ADMIN', 'DOCTOR', 'NURSE', 'RECEPTIONIST', 'LAB_TECH'].includes(user?.role ?? '')

  const set = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    setParams(next, { replace: true })
  }

  const { data, isPending, isError, error } = useQuery({
    queryKey: ['lab-orders', date, status],
    queryFn: () => api<LabOrder[]>(`/lab-orders?${new URLSearchParams({ date, ...(status && { status }) })}`),
    refetchInterval: 30_000,
  })
  const action = useMutation({
    mutationFn: ({ order, itemId, kind }: { order: LabOrder; itemId: string; kind: 'collect' | 'cancel' }) =>
      api(`/lab-orders/${order.id}/items/${itemId}/${kind}`, { method: 'POST' }),
    onSuccess: async (_d, v) => {
      await queryClient.invalidateQueries({ queryKey: ['lab-orders'] })
      toast.success(v.kind === 'collect' ? 'Sample collected' : 'Test cancelled')
    },
    onError: (e) => toast.error(e.message),
  })

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Previous day" onClick={() => set({ date: addDays(date, -1) })}>
          <ChevronLeft />
        </Button>
        <Input type="date" value={date} onChange={(e) => e.target.value && set({ date: e.target.value })} className="w-40" aria-label="Date" />
        <Button variant="outline" size="icon" aria-label="Next day" onClick={() => set({ date: addDays(date, 1) })}>
          <ChevronRight />
        </Button>
        <span className="text-sm font-medium">{formatDayShort(date)}</span>
        <SimpleSelect className="w-44" value={status || 'all'} onChange={(v) => set({ status: v === 'all' ? null : v })} options={[{ value: 'all', label: 'All statuses' }, ...toOptions(labStatusLabels)]} />
        {canOrder && (
          <Button className="ml-auto" onClick={() => setOrdering(true)}>
            <Plus /> New lab order
          </Button>
        )}
      </div>

      {isError ? (
        <EmptyState>{error.message}</EmptyState>
      ) : isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : data.length === 0 ? (
        <EmptyState>No lab orders on this day.</EmptyState>
      ) : (
        data.map((o) => (
          <Card key={o.id} size="sm">
            <CardHeader>
              <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>
                  <Link to={`/patients/${o.patient.id}`} className="font-semibold hover:underline">
                    {fullName(o.patient)}
                  </Link>{' '}
                  <span className="font-normal text-muted-foreground">
                    {o.patient.uhid} · {ageFrom(o.patient.dateOfBirth)}/{genderShort[o.patient.gender]} · {o.orderNumber} · {formatDateTime(o.orderedAt)}
                    {o.orderedByDoctor && ` · ${o.orderedByDoctor.fullName}`}
                    {o.admission && ` · IPD ${o.admission.admissionNumber}`}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <LabStatusBadge status={o.status} />
                  {o.items.some((i) => i.status === 'COMPLETED') && (
                    <Link to={`/print/lab/${o.id}`} target="_blank" className="flex items-center gap-1 text-xs font-normal text-primary hover:underline">
                      <Printer className="size-3" aria-hidden /> Report
                    </Link>
                  )}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col divide-y">
              {o.items.map((item) => (
                <div key={item.id} className="flex flex-wrap items-start justify-between gap-2 py-2 text-sm">
                  <div className="min-w-0">
                    <span className="font-medium">{item.labTest.name}</span>{' '}
                    <span className="text-xs text-muted-foreground">{item.labTest.sampleType}</span> <LabStatusBadge status={item.status} />
                    {item.results.length > 0 && (
                      <ul className="mt-1 grid gap-x-4 text-xs sm:grid-cols-2">
                        {item.results.map((r) => (
                          <li key={r.id}>
                            {r.parameterName}: <span className="font-medium">{r.value}</span> {r.unit}
                            <ResultFlagMark flag={r.flag} />
                            <span className="text-muted-foreground"> ({r.referenceRange ?? '—'})</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="flex gap-1">
                    {isTech && item.status === 'ORDERED' && (
                      <Button size="sm" variant="outline" onClick={() => action.mutate({ order: o, itemId: item.id, kind: 'collect' })}>
                        Collect sample
                      </Button>
                    )}
                    {isTech && item.status === 'SAMPLE_COLLECTED' && (
                      <Button size="sm" onClick={() => setResults({ order: o, itemId: item.id })}>
                        Enter results
                      </Button>
                    )}
                    {canOrder && (item.status === 'ORDERED' || item.status === 'SAMPLE_COLLECTED') && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => window.confirm(`Cancel ${item.labTest.name}?`) && action.mutate({ order: o, itemId: item.id, kind: 'cancel' })}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        ))
      )}
      {ordering && <LabOrderDialog onClose={() => setOrdering(false)} />}
      {results && <ResultsDialog order={results.order} itemId={results.itemId} onClose={() => setResults(null)} />}
    </div>
  )
}

interface ParamRow {
  name: string
  unit: string
  refLow: string
  refHigh: string
  referenceText: string
}

function TestDialog({ test, onClose }: { test?: LabTest; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [f, setF] = useState({
    code: test?.code ?? '',
    name: test?.name ?? '',
    category: test?.category ?? '',
    sampleType: test?.sampleType ?? '',
    price: test ? String(test.price / 100) : '',
    turnaroundHours: test?.turnaroundHours != null ? String(test.turnaroundHours) : '',
    isActive: test?.isActive ?? true,
  })
  const [rows, setRows] = useState<ParamRow[]>(
    test?.parameters.map((p) => ({ name: p.name, unit: p.unit ?? '', refLow: p.refLow != null ? String(Number(p.refLow)) : '', refHigh: p.refHigh != null ? String(Number(p.refHigh)) : '', referenceText: p.referenceText ?? '' })) ?? [
      { name: '', unit: '', refLow: '', refHigh: '', referenceText: '' },
    ],
  )
  const [error, setError] = useState<string | null>(null)
  const num = (v: string) => (v.trim() === '' ? null : Number(v))
  const save = useMutation({
    mutationFn: () => {
      const body = {
        code: f.code.trim(),
        name: f.name.trim(),
        category: f.category.trim(),
        sampleType: f.sampleType.trim() || null,
        price: rupeesToPaise(f.price),
        turnaroundHours: f.turnaroundHours.trim() ? Number(f.turnaroundHours) : null,
        parameters: rows.map((r) => ({ name: r.name.trim(), unit: r.unit.trim() || null, refLow: num(r.refLow), refHigh: num(r.refHigh), referenceText: r.referenceText.trim() || null })),
        ...(test && { isActive: f.isActive }),
      }
      return test ? api(`/lab-tests/${test.id}`, { method: 'PATCH', body: JSON.stringify(body) }) : api('/lab-tests', { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['lab-tests'] })
      toast.success('Test saved')
      onClose()
    },
    onError: (e) => setError(e.message),
  })
  const submit = () => {
    setError(null)
    if (!f.code.trim() || !f.name.trim() || !f.category.trim()) return setError('Code, name and category are required')
    if (rupeesToPaise(f.price) == null) return setError('Enter a valid price')
    if (rows.some((r) => !r.name.trim())) return setError('Every result field needs a name')
    if (rows.some((r) => [r.refLow, r.refHigh].some((v) => v.trim() && Number.isNaN(Number(v))))) return setError('Reference limits must be numbers')
    save.mutate()
  }
  const setRow = (i: number, key: keyof ParamRow, value: string) => setRows(rows.map((r, j) => (i === j ? { ...r, [key]: value } : r)))

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{test ? `Edit ${test.name}` : 'Add lab test'}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Code *" htmlFor="t-code">
            <Input id="t-code" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="e.g. CBC" />
          </Field>
          <Field label="Name *" htmlFor="t-name" className="sm:col-span-2">
            <Input id="t-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Category *" htmlFor="t-cat">
            <Input id="t-cat" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} placeholder="e.g. Biochemistry" />
          </Field>
          <Field label="Sample" htmlFor="t-sample">
            <Input id="t-sample" value={f.sampleType} onChange={(e) => setF({ ...f, sampleType: e.target.value })} placeholder="e.g. Blood (Serum)" />
          </Field>
          <Field label="Price (₹) *" htmlFor="t-price">
            <Input id="t-price" inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
          </Field>
          <Field label="Report in (hours)" htmlFor="t-tat">
            <Input id="t-tat" inputMode="numeric" value={f.turnaroundHours} onChange={(e) => setF({ ...f, turnaroundHours: e.target.value })} />
          </Field>
          {test && (
            <label className="flex items-center gap-2 self-end text-sm">
              <Checkbox checked={f.isActive} onCheckedChange={(c) => setF({ ...f, isActive: c === true })} /> Available for ordering
            </label>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">Result fields</p>
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-2 gap-2 sm:grid-cols-[2fr_1fr_1fr_1fr_2fr_auto]">
              <Input value={r.name} onChange={(e) => setRow(i, 'name', e.target.value)} placeholder="Name" aria-label="Field name" />
              <Input value={r.unit} onChange={(e) => setRow(i, 'unit', e.target.value)} placeholder="Unit" aria-label="Unit" />
              <Input value={r.refLow} onChange={(e) => setRow(i, 'refLow', e.target.value)} placeholder="Low" aria-label="Low limit" inputMode="decimal" />
              <Input value={r.refHigh} onChange={(e) => setRow(i, 'refHigh', e.target.value)} placeholder="High" aria-label="High limit" inputMode="decimal" />
              <Input value={r.referenceText} onChange={(e) => setRow(i, 'referenceText', e.target.value)} placeholder="Or text, e.g. Negative" aria-label="Reference text" />
              <Button variant="ghost" size="icon-sm" aria-label="Remove field" disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, j) => j !== i))}>
                <Trash2 />
              </Button>
            </div>
          ))}
          <Button variant="outline" size="sm" className="w-fit" onClick={() => setRows([...rows, { name: '', unit: '', refLow: '', refHigh: '', referenceText: '' }])}>
            <Plus /> Add field
          </Button>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button onClick={submit} disabled={save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Save test
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Catalog() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const { data, isPending } = useLabCatalog(isAdmin)
  const [editing, setEditing] = useState<{ test?: LabTest } | null>(null)
  if (isPending) return <Skeleton className="h-48 w-full" />
  return (
    <div className="flex flex-col gap-3">
      {isAdmin && (
        <Button className="w-fit" onClick={() => setEditing({})}>
          <Plus /> Add test
        </Button>
      )}
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Test</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="hidden md:table-cell">Sample</TableHead>
              <TableHead className="hidden md:table-cell">Results in</TableHead>
              <TableHead className="text-right">Price</TableHead>
              {isAdmin && <TableHead className="w-12" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data ?? []).map((t) => (
              <TableRow key={t.id} className={t.isActive ? '' : 'opacity-50'}>
                <TableCell>
                  <span className="font-medium">{t.name}</span> <span className="font-mono text-xs text-muted-foreground">{t.code}</span>
                </TableCell>
                <TableCell>{t.category}</TableCell>
                <TableCell className="hidden md:table-cell">{t.sampleType ?? '—'}</TableCell>
                <TableCell className="hidden md:table-cell">{t.turnaroundHours ? `${t.turnaroundHours} h` : '—'}</TableCell>
                <TableCell className="text-right tabular-nums">{formatINR(t.price)}</TableCell>
                {isAdmin && (
                  <TableCell>
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${t.name}`} onClick={() => setEditing({ test: t })}>
                      <Pencil />
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      {editing && <TestDialog test={editing.test} onClose={() => setEditing(null)} />}
    </div>
  )
}

export function LabPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={<span className="flex items-center gap-2"><FlaskConical className="size-5 text-primary" aria-hidden /> Laboratory</span>} description="Test orders, samples, results and the test price list." />
      <Tabs defaultValue="worklist">
        <TabsList>
          <TabsTrigger value="worklist">Work list</TabsTrigger>
          <TabsTrigger value="catalog">Tests & prices</TabsTrigger>
        </TabsList>
        <TabsContent value="worklist" className="mt-4">
          <Worklist />
        </TabsContent>
        <TabsContent value="catalog" className="mt-4">
          <Catalog />
        </TabsContent>
      </Tabs>
    </div>
  )
}
