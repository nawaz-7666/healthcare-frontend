import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import type { Doctor } from './types'

/** Active doctors (staff view), cached for a few minutes. */
export function useDoctors(includeInactive = false) {
  return useQuery({
    queryKey: ['doctors', includeInactive],
    queryFn: () => api<Doctor[]>(`/doctors?includeInactive=${includeInactive}`),
    staleTime: 5 * 60_000,
  })
}

export function doctorOptions(doctors: Doctor[] | undefined) {
  return (doctors ?? []).map((d) => ({ value: d.id, label: `${d.fullName} — ${d.specialty.name}` }))
}
