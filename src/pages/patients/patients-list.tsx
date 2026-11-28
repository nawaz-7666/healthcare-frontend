import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Search, UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { EmptyState, PageHeader } from '@/components/page-header'
import { AllergyFlag } from '@/components/status-badges'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { ageFrom, formatDate, fullName, genderShort } from '@/lib/format'
import type { Paged, PatientSummary } from '@/lib/types'

const PAGE_SIZE = 20

export function canRegisterPatients(role: string | undefined) {
  return role === 'ADMIN' || role === 'RECEPTIONIST' || role === 'NURSE'
}

export function PatientsListPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [text, setText] = useState(params.get('q') ?? '')
  const q = params.get('q') ?? ''
  const page = Number(params.get('page') ?? 1)

  // Search 300 ms after the user stops typing.
  useEffect(() => {
    const timer = setTimeout(() => {
      if (text.trim() !== q) setParams(text.trim() ? { q: text.trim() } : {}, { replace: true })
    }, 300)
    return () => clearTimeout(timer)
  }, [text, q, setParams])

  const { data, isPending, isError, error } = useQuery({
    queryKey: ['patients', q, page],
    queryFn: () => api<Paged<PatientSummary>>(`/patients?${new URLSearchParams({ q, page: String(page), pageSize: String(PAGE_SIZE) })}`),
    placeholderData: keepPreviousData,
  })
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Patients"
        description={data ? `${data.total} ${q ? 'matching' : 'registered'} patient${data.total === 1 ? '' : 's'}` : ' '}
        actions={
          canRegisterPatients(user?.role) && (
            <Link to="/patients/new" className={buttonVariants()}>
              <UserPlus /> Register patient
            </Link>
          )
        }
      />

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search by name, mobile number or UHID"
          className="pl-8"
          aria-label="Search patients"
          autoFocus
        />
      </div>

      {isError ? (
        <EmptyState>{error.message}</EmptyState>
      ) : isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : data.items.length === 0 ? (
        <EmptyState>{q ? `No patient matches “${q}”.` : 'No patients registered yet.'}</EmptyState>
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>UHID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Age / Sex</TableHead>
                <TableHead>Mobile</TableHead>
                <TableHead className="hidden md:table-cell">City</TableHead>
                <TableHead className="hidden lg:table-cell">Registered</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.items.map((p) => (
                <TableRow key={p.id} className="cursor-pointer" onClick={() => navigate(`/patients/${p.id}`)}>
                  <TableCell className="font-mono text-xs">{p.uhid}</TableCell>
                  <TableCell>
                    <Link to={`/patients/${p.id}`} className="font-medium hover:underline" onClick={(e) => e.stopPropagation()}>
                      {fullName(p)}
                    </Link>
                    <div className="mt-1">
                      <AllergyFlag allergies={p.allergies} />
                    </div>
                  </TableCell>
                  <TableCell>
                    {ageFrom(p.dateOfBirth)} / {genderShort[p.gender]}
                  </TableCell>
                  <TableCell>{p.phone}</TableCell>
                  <TableCell className="hidden md:table-cell">{p.city ?? '—'}</TableCell>
                  <TableCell className="hidden lg:table-cell">{formatDate(p.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {data && pages > 1 && (
        <div className="flex items-center justify-end gap-2 text-sm">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setParams({ ...(q && { q }), page: String(page - 1) })}>
            Previous
          </Button>
          <span className="text-muted-foreground">
            Page {page} of {pages}
          </span>
          <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setParams({ ...(q && { q }), page: String(page + 1) })}>
            Next
          </Button>
        </div>
      )}
    </div>
  )
}
