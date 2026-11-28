import { useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { api } from '@/lib/api'
import { formatTime, todayIST } from '@/lib/format'
import type { DaySlots } from '@/lib/types'
import { cn } from '@/lib/utils'

/**
 * Grid of a doctor's time slots for one day. `publicMode` uses the unauthenticated endpoint
 * (which returns only free slots).
 */
export function SlotPicker({
  doctorId,
  date,
  value,
  onChange,
  publicMode = false,
}: {
  doctorId: string | null | undefined
  date: string | null | undefined
  value: string | null | undefined
  onChange: (startTime: string) => void
  publicMode?: boolean
}) {
  const enabled = !!doctorId && !!date
  const { data, isPending, isError, error } = useQuery({
    queryKey: [publicMode ? 'public-slots' : 'slots', doctorId, date],
    queryFn: () => api<DaySlots>(`${publicMode ? '/public' : ''}/doctors/${doctorId}/slots?date=${date}`),
    enabled,
    staleTime: 10_000,
  })

  if (!enabled) return <p className="text-sm text-muted-foreground">Choose a doctor and a date to see available times.</p>
  if (isPending)
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden /> Loading available times…
      </p>
    )
  if (isError) return <p className="text-sm text-destructive">{error.message}</p>
  if (data.onLeave) return <p className="text-sm text-amber-700">The doctor is on leave on this day. Please choose another date.</p>
  const free = data.slots.filter((s) => s.available).length
  if (free === 0) {
    const message =
      date === todayIST()
        ? 'No more times are available today. Please choose another date.'
        : publicMode
          ? 'No times are available on this day. Please choose another date.'
          : data.slots.length === 0
            ? 'The doctor has no consultation hours on this day.'
            : 'All slots on this day are booked. Please choose another date.'
    return <p className="text-sm text-muted-foreground">{message}</p>
  }

  return (
    <div role="radiogroup" aria-label="Available times" className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
      {data.slots.map((slot) => {
        const selected = value === slot.startTime
        return (
          <button
            key={slot.startTime}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={!slot.available}
            onClick={() => onChange(slot.startTime)}
            className={cn(
              'rounded-lg border px-2 py-1.5 text-sm transition-colors',
              slot.available ? 'hover:border-primary hover:text-primary' : 'cursor-not-allowed bg-muted text-muted-foreground line-through',
              selected && 'border-primary bg-primary text-primary-foreground hover:text-primary-foreground',
            )}
          >
            {formatTime(slot.startTime)}
          </button>
        )
      })}
    </div>
  )
}
