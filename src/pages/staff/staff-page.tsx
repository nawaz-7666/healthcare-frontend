import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Loader2, MoreHorizontal, Pencil, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { EmptyState, Field, PageHeader } from '@/components/page-header'
import { SimpleSelect } from '@/components/simple-select'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { formatDateTime, toOptions } from '@/lib/format'
import { roleLabels, type Role } from '@/lib/roles'
import type { StaffMember } from '@/lib/types'
import { useDoctors } from '@/lib/use-doctors'

export const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{10,128}$/
export const PASSWORD_HINT = 'At least 10 characters, with letters and numbers.'

/** A readable random temporary password, e.g. "Kite-4827-Mango". */
function generateTempPassword() {
  const words = ['Lotus', 'Mango', 'River', 'Cedar', 'Kite', 'Pearl', 'Tiger', 'Amber', 'Maple', 'Coral']
  const pick = () => words[crypto.getRandomValues(new Uint32Array(1))[0] % words.length]
  return `${pick()}-${1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000)}-${pick()}`
}

function useRefreshStaff() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['staff'] })
}

function TempPasswordNotice({ password }: { password: string }) {
  return (
    <div className="rounded-lg border bg-muted/40 p-3 text-sm">
      Temporary password: <code className="rounded bg-background px-1.5 py-0.5 font-mono">{password}</code>
      <p className="mt-1 text-xs text-muted-foreground">Give it to the staff member in person. They must choose their own password when they first sign in.</p>
    </div>
  )
}

function AddStaffDialog({ onClose }: { onClose: () => void }) {
  const refresh = useRefreshStaff()
  const { data: doctors } = useDoctors()
  const [f, setF] = useState({ fullName: '', email: '', phone: '', role: 'RECEPTIONIST' as Role, doctorId: '', temporaryPassword: generateTempPassword() })
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<string | null>(null)
  const unlinkedDoctors = (doctors ?? []).filter((d) => !d.user)

  const save = useMutation({
    mutationFn: () =>
      api('/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName: f.fullName.trim(),
          email: f.email.trim(),
          role: f.role,
          temporaryPassword: f.temporaryPassword,
          ...(f.phone.trim() && { phone: f.phone.trim() }),
          ...(f.role === 'DOCTOR' && f.doctorId && { doctorId: f.doctorId }),
        }),
      }),
    onSuccess: async () => {
      await refresh()
      setCreated(f.temporaryPassword)
    },
    onError: (e) => setError(e.message),
  })

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add staff member</DialogTitle>
          <DialogDescription>They sign in with a temporary password and must change it immediately.</DialogDescription>
        </DialogHeader>
        {created ? (
          <>
            <p className="text-sm">
              <span className="font-medium">{f.fullName}</span> can now sign in as <span className="font-medium">{f.email}</span>.
            </p>
            <TempPasswordNotice password={created} />
            <DialogFooter>
              <Button onClick={onClose}>Done</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Full name *" htmlFor="s-name">
                <Input id="s-name" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} autoFocus />
              </Field>
              <Field label="Role *">
                <SimpleSelect value={f.role} onChange={(v) => setF({ ...f, role: v as Role })} options={toOptions(roleLabels)} />
              </Field>
              <Field label="Email (login) *" htmlFor="s-email">
                <Input id="s-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
              </Field>
              <Field label="Mobile" htmlFor="s-phone">
                <Input id="s-phone" inputMode="numeric" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
              </Field>
              {f.role === 'DOCTOR' && (
                <Field label="Doctor profile" hint="Links this login to the doctor's appointments." className="sm:col-span-2">
                  <SimpleSelect
                    value={f.doctorId || null}
                    onChange={(v) => setF({ ...f, doctorId: v })}
                    options={unlinkedDoctors.map((d) => ({ value: d.id, label: `${d.fullName} — ${d.specialty.name}` }))}
                    placeholder={unlinkedDoctors.length ? 'Choose doctor' : 'All doctors already have logins'}
                  />
                </Field>
              )}
              <Field label="Temporary password" htmlFor="s-pass" hint={PASSWORD_HINT} className="sm:col-span-2">
                <Input id="s-pass" value={f.temporaryPassword} onChange={(e) => setF({ ...f, temporaryPassword: e.target.value })} className="font-mono" />
              </Field>
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <DialogFooter>
              <Button
                disabled={save.isPending}
                onClick={() => {
                  setError(null)
                  if (f.fullName.trim().length < 2) return setError('Enter the full name')
                  if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setError('Enter a valid email')
                  if (!PASSWORD_RULE.test(f.temporaryPassword)) return setError(`Temporary password: ${PASSWORD_HINT}`)
                  save.mutate()
                }}
              >
                {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
                Add staff member
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

const NO_DOCTOR = 'none'

function EditStaffDialog({ member, onClose }: { member: StaffMember; onClose: () => void }) {
  const queryClient = useQueryClient()
  const { data: doctors } = useDoctors()
  const [f, setF] = useState({
    fullName: member.fullName,
    email: member.email,
    phone: member.phone ?? '',
    role: member.role,
    doctorId: member.doctor?.id ?? NO_DOCTOR,
  })
  const [error, setError] = useState<string | null>(null)
  // Doctors without a login, plus the one already linked to this person.
  const doctorChoices = [
    { value: NO_DOCTOR, label: 'Not linked' },
    ...(doctors ?? [])
      .filter((d) => !d.user || d.user.id === member.id)
      .map((d) => ({ value: d.id, label: `${d.fullName} — ${d.specialty.name}` })),
  ]

  // Only send what changed, so the audit log shows exactly what was edited.
  const changes: Record<string, unknown> = {}
  if (f.fullName.trim() !== member.fullName) changes.fullName = f.fullName.trim()
  if (f.email.trim().toLowerCase() !== member.email.toLowerCase()) changes.email = f.email.trim()
  if (f.phone.trim() !== (member.phone ?? '')) changes.phone = f.phone.trim() || null
  if (f.role !== member.role) changes.role = f.role
  const nextDoctor = f.role === 'DOCTOR' && f.doctorId !== NO_DOCTOR ? f.doctorId : null
  if (nextDoctor !== (member.doctor?.id ?? null)) changes.doctorId = nextDoctor
  const endsSessions = 'role' in changes || 'email' in changes || 'doctorId' in changes

  const save = useMutation({
    mutationFn: () => api(`/users/${member.id}`, { method: 'PATCH', body: JSON.stringify(changes) }),
    onSuccess: async () => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['staff'] }), queryClient.invalidateQueries({ queryKey: ['doctors'] })])
      toast.success(`${f.fullName.trim()} updated`)
      onClose()
    },
    onError: (e) => setError(e.message),
  })

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit staff member</DialogTitle>
          <DialogDescription>Changes are recorded in the audit log.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Full name *" htmlFor="e-name">
            <Input id="e-name" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} autoFocus />
          </Field>
          <Field label="Role *">
            <SimpleSelect value={f.role} onChange={(v) => setF({ ...f, role: v as Role })} options={toOptions(roleLabels)} />
          </Field>
          <Field label="Email (login) *" htmlFor="e-email">
            <Input id="e-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </Field>
          <Field label="Mobile" htmlFor="e-phone">
            <Input id="e-phone" inputMode="numeric" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </Field>
          {f.role === 'DOCTOR' && (
            <Field label="Doctor profile" hint="Links this login to the doctor's appointments and prescriptions." className="sm:col-span-2">
              <SimpleSelect value={f.doctorId} onChange={(v) => setF({ ...f, doctorId: v })} options={doctorChoices} />
            </Field>
          )}
        </div>
        {endsSessions && (
          <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            Changing the role, sign-in email or doctor profile signs {member.fullName} out on every device. They sign in again
            {'email' in changes ? ' with the new email' : ''} using their current password.
          </p>
        )}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={save.isPending || Object.keys(changes).length === 0}
            onClick={() => {
              setError(null)
              if (f.fullName.trim().length < 2) return setError('Enter the full name')
              if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setError('Enter a valid email')
              save.mutate()
            }}
          >
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ResetPasswordDialog({ member, onClose }: { member: StaffMember; onClose: () => void }) {
  const [password] = useState(generateTempPassword)
  const [done, setDone] = useState(false)
  const reset = useMutation({
    mutationFn: () => api(`/users/${member.id}/reset-password`, { method: 'POST', body: JSON.stringify({ temporaryPassword: password }) }),
    onSuccess: () => setDone(true),
    onError: (e) => toast.error(e.message),
  })
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reset password — {member.fullName}</DialogTitle>
          <DialogDescription>Their current password stops working. They must set a new one at next sign-in.</DialogDescription>
        </DialogHeader>
        {done && <TempPasswordNotice password={password} />}
        <DialogFooter>
          {done ? (
            <Button onClick={onClose}>Done</Button>
          ) : (
            <Button variant="destructive" onClick={() => reset.mutate()} disabled={reset.isPending}>
              {reset.isPending && <Loader2 className="animate-spin" aria-hidden />}
              Reset password
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function StaffPage() {
  const { user } = useAuth()
  const refresh = useRefreshStaff()
  const [dialog, setDialog] = useState<{ kind: 'add' } | { kind: 'edit' | 'reset'; member: StaffMember } | null>(null)
  const { data, isPending, isError, error } = useQuery({ queryKey: ['staff'], queryFn: () => api<StaffMember[]>('/users') })
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<Pick<StaffMember, 'isActive' | 'role'>> }) => api(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    onSuccess: async () => {
      await refresh()
      toast.success('Staff member updated')
    },
    onError: (e) => toast.error(e.message),
  })

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Staff & access"
        description="Who can sign in, and what their role allows."
        actions={
          <Button onClick={() => setDialog({ kind: 'add' })}>
            <UserPlus /> Add staff
          </Button>
        }
      />
      {isError ? (
        <EmptyState>{error.message}</EmptyState>
      ) : isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="hidden md:table-cell">Last sign-in</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((m) => (
                <TableRow key={m.id} className={m.isActive ? '' : 'opacity-60'}>
                  <TableCell>
                    <div className="font-medium">{m.fullName}</div>
                    <div className="text-xs text-muted-foreground">{m.email}</div>
                  </TableCell>
                  <TableCell>
                    {m.id === user?.id ? (
                      roleLabels[m.role]
                    ) : (
                      <SimpleSelect
                        className="w-40"
                        value={m.role}
                        onChange={(role) => {
                          if (role !== m.role && window.confirm(`Change ${m.fullName}'s role to ${roleLabels[role as Role]}? This changes what they can see and do immediately.`)) {
                            update.mutate({ id: m.id, body: { role: role as Role } })
                          }
                        }}
                        options={toOptions(roleLabels)}
                      />
                    )}
                  </TableCell>
                  <TableCell className="hidden text-xs md:table-cell">{formatDateTime(m.lastLoginAt)}</TableCell>
                  <TableCell>
                    {!m.isActive ? (
                      <Badge variant="destructive">Deactivated</Badge>
                    ) : m.mustChangePassword ? (
                      <Badge variant="outline">Temporary password</Badge>
                    ) : (
                      <Badge variant="secondary">Active</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {m.id !== user?.id && (
                      <DropdownMenu>
                        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${m.fullName}`} />}>
                          <MoreHorizontal />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => setDialog({ kind: 'edit', member: m })}>
                            <Pencil /> Edit details
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setDialog({ kind: 'reset', member: m })}>
                            <KeyRound /> Reset password
                          </DropdownMenuItem>
                          <DropdownMenuItem variant={m.isActive ? 'destructive' : 'default'} onClick={() => update.mutate({ id: m.id, body: { isActive: !m.isActive } })}>
                            {m.isActive ? 'Deactivate (blocks sign-in)' : 'Reactivate'}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      {dialog?.kind === 'add' && <AddStaffDialog onClose={() => setDialog(null)} />}
      {dialog?.kind === 'edit' && <EditStaffDialog member={dialog.member} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'reset' && <ResetPasswordDialog member={dialog.member} onClose={() => setDialog(null)} />}
    </div>
  )
}
