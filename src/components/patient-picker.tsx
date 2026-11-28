import { useQuery } from '@tanstack/react-query'
import { Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { AllergyFlag } from '@/components/status-badges'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { ageFrom, fullName, genderShort } from '@/lib/format'
import type { Paged, PatientSummary } from '@/lib/types'

/** Search box + result list for choosing a registered patient. */
export function PatientPicker({
  value,
  onChange,
  initialQuery = '',
}: {
  value: PatientSummary | null
  onChange: (patient: PatientSummary | null) => void
  initialQuery?: string
}) {
  const [text, setText] = useState(initialQuery)
  const [q, setQ] = useState(initialQuery)
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300)
    return () => clearTimeout(t)
  }, [text])

  const { data, isFetching } = useQuery({
    queryKey: ['patients', q, 1, 'picker'],
    queryFn: () => api<Paged<PatientSummary>>(`/patients?${new URLSearchParams({ q, pageSize: '8' })}`),
    enabled: q.length >= 2 && !value,
  })

  if (value) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 p-2 text-sm">
        <div>
          <div className="font-medium">{fullName(value)}</div>
          <div className="text-xs text-muted-foreground">
            {value.uhid} · {ageFrom(value.dateOfBirth)}/{genderShort[value.gender]} · {value.phone}
          </div>
          <AllergyFlag allergies={value.allergies} />
        </div>
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Change patient" onClick={() => onChange(null)}>
          <X />
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search name, mobile or UHID" className="pl-8" aria-label="Search patient" />
      </div>
      {q.length >= 2 && (
        <ul className="max-h-52 overflow-y-auto rounded-lg border" aria-busy={isFetching}>
          {data?.items.length === 0 && <li className="p-2 text-sm text-muted-foreground">No matching patient.</li>}
          {data?.items.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onChange(p)} className="w-full px-2 py-1.5 text-left text-sm hover:bg-muted">
                <span className="font-medium">{fullName(p)}</span>{' '}
                <span className="text-xs text-muted-foreground">
                  {p.uhid} · {ageFrom(p.dateOfBirth)}/{genderShort[p.gender]} · {p.phone}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
