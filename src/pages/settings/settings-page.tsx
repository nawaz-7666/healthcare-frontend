import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { EmptyState, Field, PageHeader } from '@/components/page-header'
import { SimpleSelect } from '@/components/simple-select'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api } from '@/lib/api'
import { downloadFile } from '@/lib/download'
import { formatINR, roomTypeLabels, rupeesToPaise, toOptions } from '@/lib/format'
import type { HospitalProfile, RoomType, RoomWithBeds } from '@/lib/types'

const profileFields: { key: keyof HospitalProfile; label: string; hint?: string; wide?: boolean }[] = [
  { key: 'name', label: 'Hospital name *' },
  { key: 'tagline', label: 'Tagline' },
  { key: 'addressLine', label: 'Address', wide: true },
  { key: 'city', label: 'City' },
  { key: 'state', label: 'State' },
  { key: 'pincode', label: 'PIN code' },
  { key: 'phone', label: 'Phone (shown to patients)' },
  { key: 'email', label: 'Email' },
  { key: 'gstin', label: 'GSTIN', hint: '15 characters, printed on bills. Leave empty if not registered.' },
  { key: 'registrationNumber', label: 'Hospital registration no.', hint: 'e.g. Clinical Establishments Act registration.' },
]

function HospitalDetails() {
  const { data } = useQuery({ queryKey: ['hospital-profile'], queryFn: () => api<HospitalProfile>('/settings/hospital-profile') })
  if (!data) return <Skeleton className="h-64 w-full" />
  return <HospitalDetailsForm profile={data} />
}

function HospitalDetailsForm({ profile }: { profile: HospitalProfile }) {
  const queryClient = useQueryClient()
  const [f, setF] = useState<Record<string, string>>(() => Object.fromEntries(profileFields.map(({ key }) => [key, profile[key] ?? ''])))
  const save = useMutation({
    mutationFn: () => api('/settings/hospital-profile', { method: 'PUT', body: JSON.stringify(Object.fromEntries(profileFields.map(({ key }) => [key, (f[key] ?? '').trim()]))) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['hospital-profile'] })
      toast.success('Hospital details saved')
    },
    onError: (e) => toast.error(e.message),
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Hospital details</CardTitle>
        <CardDescription>Printed on bills, lab reports and prescriptions, and used in appointment emails.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {profileFields.map(({ key, label, hint, wide }) => (
            <Field key={key} label={label} htmlFor={`hp-${key}`} hint={hint} className={wide ? 'sm:col-span-2' : ''}>
              <Input id={`hp-${key}`} value={f[key] ?? ''} onChange={(e) => setF({ ...f, [key]: e.target.value })} />
            </Field>
          ))}
        </div>
        <Button className="w-fit" onClick={() => save.mutate()} disabled={!(f.name ?? '').trim() || save.isPending}>
          {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
          Save details
        </Button>
      </CardContent>
    </Card>
  )
}

function RoomDialog({ room, onClose }: { room?: RoomWithBeds; onClose: () => void }) {
  const queryClient = useQueryClient()
  const [f, setF] = useState({
    roomNumber: room?.roomNumber ?? '',
    type: room?.type ?? ('GENERAL' as RoomType),
    floor: room?.floor != null ? String(room.floor) : '',
    daily: room ? String(room.dailyCharge / 100) : '',
    nursing: room ? String(room.nursingChargePerDay / 100) : '0',
    beds: '',
    isActive: room?.isActive ?? true,
  })
  const save = useMutation({
    mutationFn: () => {
      const common = { type: f.type, floor: f.floor.trim() ? Number(f.floor) : null, dailyCharge: rupeesToPaise(f.daily), nursingChargePerDay: rupeesToPaise(f.nursing) ?? 0 }
      return room
        ? api(`/rooms/${room.id}`, { method: 'PATCH', body: JSON.stringify({ ...common, isActive: f.isActive }) })
        : api('/rooms', {
            method: 'POST',
            body: JSON.stringify({ ...common, roomNumber: f.roomNumber.trim(), beds: f.beds.split(/[\s,]+/).map((b) => b.trim()).filter(Boolean) }),
          })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['rooms'] })
      await queryClient.invalidateQueries({ queryKey: ['beds'] })
      toast.success('Room saved')
      onClose()
    },
    onError: (e) => toast.error(e.message),
  })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{room ? `Edit room ${room.roomNumber}` : 'Add room'}</DialogTitle>
          <DialogDescription>New rates apply to new admissions and bed changes. Patients already in a bed keep their admission rate.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          {!room && (
            <Field label="Room number *" htmlFor="rm-no">
              <Input id="rm-no" value={f.roomNumber} onChange={(e) => setF({ ...f, roomNumber: e.target.value })} placeholder="e.g. G-102" />
            </Field>
          )}
          <Field label="Type">
            <SimpleSelect value={f.type} onChange={(v) => setF({ ...f, type: v as RoomType })} options={toOptions(roomTypeLabels)} />
          </Field>
          <Field label="Floor" htmlFor="rm-floor">
            <Input id="rm-floor" inputMode="numeric" value={f.floor} onChange={(e) => setF({ ...f, floor: e.target.value })} />
          </Field>
          <Field label="Bed charge per day (₹) *" htmlFor="rm-daily">
            <Input id="rm-daily" inputMode="decimal" value={f.daily} onChange={(e) => setF({ ...f, daily: e.target.value })} />
          </Field>
          <Field label="Nursing per day (₹)" htmlFor="rm-nursing">
            <Input id="rm-nursing" inputMode="decimal" value={f.nursing} onChange={(e) => setF({ ...f, nursing: e.target.value })} />
          </Field>
          {!room && (
            <Field label="Beds *" htmlFor="rm-beds" hint="Bed numbers separated by commas, e.g. G-102-A, G-102-B" className="sm:col-span-2">
              <Input id="rm-beds" value={f.beds} onChange={(e) => setF({ ...f, beds: e.target.value })} />
            </Field>
          )}
          {room && (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={f.isActive} onCheckedChange={(c) => setF({ ...f, isActive: c === true })} /> In use
            </label>
          )}
        </div>
        <DialogFooter>
          <Button onClick={() => save.mutate()} disabled={rupeesToPaise(f.daily) == null || (!room && (!f.roomNumber.trim() || !f.beds.trim())) || save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Rooms() {
  const queryClient = useQueryClient()
  const { data, isPending } = useQuery({ queryKey: ['rooms'], queryFn: () => api<RoomWithBeds[]>('/rooms') })
  const [dialog, setDialog] = useState<{ room?: RoomWithBeds } | null>(null)
  const [newBed, setNewBed] = useState<Record<string, string>>({})
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['rooms'] })
    await queryClient.invalidateQueries({ queryKey: ['beds'] })
  }
  const addBed = useMutation({
    mutationFn: ({ roomId, bedNumber }: { roomId: string; bedNumber: string }) => api(`/rooms/${roomId}/beds`, { method: 'POST', body: JSON.stringify({ bedNumber }) }),
    onSuccess: async (_d, v) => {
      await refresh()
      setNewBed({ ...newBed, [v.roomId]: '' })
      toast.success('Bed added')
    },
    onError: (e) => toast.error(e.message),
  })
  const removeBed = useMutation({
    mutationFn: (bedId: string) => api(`/rooms/beds/${bedId}`, { method: 'DELETE' }),
    onSuccess: async () => {
      await refresh()
      toast.success('Bed removed')
    },
    onError: (e) => toast.error(e.message),
  })
  if (isPending) return <Skeleton className="h-48 w-full" />
  const totalBeds = (data ?? []).filter((r) => r.isActive).reduce((s, r) => s + r.beds.length, 0)
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">{totalBeds} beds in use</span>
        <Button className="ml-auto" onClick={() => setDialog({})}>
          <Plus /> Add room
        </Button>
      </div>
      {(data ?? []).length === 0 ? (
        <EmptyState>No rooms yet. Add the hospital's rooms and beds to start admitting patients.</EmptyState>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {data!.map((r) => (
            <Card key={r.id} size="sm" className={r.isActive ? '' : 'opacity-60'}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between text-sm">
                  <span>
                    Room {r.roomNumber} · {roomTypeLabels[r.type]}
                    {r.floor != null && ` · floor ${r.floor}`}
                    {!r.isActive && <Badge variant="secondary" className="ml-2">Closed</Badge>}
                  </span>
                  <Button variant="ghost" size="icon-sm" aria-label={`Edit room ${r.roomNumber}`} onClick={() => setDialog({ room: r })}>
                    <Pencil />
                  </Button>
                </CardTitle>
                <CardDescription>
                  {formatINR(r.dailyCharge)}/day + {formatINR(r.nursingChargePerDay)} nursing
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                <div className="flex flex-wrap gap-2">
                  {r.beds.map((b) => (
                    <Badge key={b.id} variant="outline" className="gap-1">
                      {b.bedNumber}
                      {b.status !== 'OCCUPIED' && (
                        <button type="button" aria-label={`Remove bed ${b.bedNumber}`} className="rounded hover:bg-muted" onClick={() => window.confirm(`Remove bed ${b.bedNumber}?`) && removeBed.mutate(b.id)}>
                          <Trash2 className="size-3" />
                        </button>
                      )}
                    </Badge>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input className="h-7 max-w-40 text-xs" value={newBed[r.id] ?? ''} onChange={(e) => setNewBed({ ...newBed, [r.id]: e.target.value })} placeholder="New bed no." aria-label="New bed number" />
                  <Button size="xs" variant="outline" disabled={!(newBed[r.id] ?? '').trim()} onClick={() => addBed.mutate({ roomId: r.id, bedNumber: newBed[r.id].trim() })}>
                    <Plus /> Add bed
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {dialog && <RoomDialog room={dialog.room} onClose={() => setDialog(null)} />}
    </div>
  )
}

function DataExports() {
  const [busy, setBusy] = useState(false)
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Patient register</CardTitle>
        <CardDescription>Download all registered patients as a spreadsheet (opens in Excel). Every download is recorded in the audit log — store the file securely.</CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          variant="outline"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await downloadFile('/exports/patients.csv', 'patients.csv')
            } catch (e) {
              toast.error(e instanceof Error ? e.message : 'Download failed')
            } finally {
              setBusy(false)
            }
          }}
        >
          {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Download />} Download patient register
        </Button>
      </CardContent>
    </Card>
  )
}

export function SettingsPage() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Hospital settings" description="Hospital details, rooms & beds, and data exports." />
      <Tabs defaultValue="hospital">
        <TabsList>
          <TabsTrigger value="hospital">Hospital details</TabsTrigger>
          <TabsTrigger value="rooms">Rooms & beds</TabsTrigger>
          <TabsTrigger value="data">Data</TabsTrigger>
        </TabsList>
        <TabsContent value="hospital" className="mt-4">
          <HospitalDetails />
        </TabsContent>
        <TabsContent value="rooms" className="mt-4">
          <Rooms />
        </TabsContent>
        <TabsContent value="data" className="mt-4">
          <DataExports />
        </TabsContent>
      </Tabs>
    </div>
  )
}
