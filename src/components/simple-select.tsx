import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'

export interface Option {
  value: string
  label: string
}

/** A dropdown with a fixed list of options (wraps the Base UI select so the chosen label is shown). */
export function SimpleSelect({
  id,
  value,
  onChange,
  options,
  placeholder = 'Select…',
  className,
  disabled,
  'aria-invalid': ariaInvalid,
}: {
  id?: string
  value: string | null | undefined
  onChange: (value: string) => void
  options: Option[]
  placeholder?: string
  className?: string
  disabled?: boolean
  'aria-invalid'?: boolean
}) {
  return (
    <Select
      items={options}
      value={value ?? null}
      onValueChange={(next) => {
        if (typeof next === 'string') onChange(next)
      }}
      disabled={disabled}
    >
      <SelectTrigger id={id} className={cn('w-full', className)} aria-invalid={ariaInvalid}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
