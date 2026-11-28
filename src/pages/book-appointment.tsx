import { CalendarPlus, Phone } from 'lucide-react'
import { Link } from 'react-router'
import { Brand } from '@/components/brand'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

/** Public page — no login. The booking form arrives in Phase 1. */
export function BookAppointmentPage() {
  return (
    <div className="flex min-h-svh flex-col items-center gap-6 bg-muted/40 p-4 pt-16">
      <Brand />
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CalendarPlus className="size-5 text-primary" aria-hidden /> Book an appointment
          </CardTitle>
          <CardDescription>Online booking is coming soon.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-2 text-sm text-muted-foreground">
          <Phone className="size-4" aria-hidden /> Until then, please call the hospital reception to book.
        </CardContent>
      </Card>
      <Link to="/login" className="text-sm text-muted-foreground hover:underline">
        Staff sign in
      </Link>
    </div>
  )
}
