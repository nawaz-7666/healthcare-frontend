import { useState } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/lib/auth'
import { navItemsFor } from '@/lib/navigation'
import { roleLabels } from '@/lib/roles'

function greeting(now: Date) {
  const hour = Number(new Intl.DateTimeFormat('en-IN', { hour: 'numeric', hour12: false, timeZone: 'Asia/Kolkata' }).format(now))
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function DashboardPage() {
  const { user } = useAuth()
  const [now] = useState(() => new Date())
  if (!user) return null
  const today = new Intl.DateTimeFormat('en-IN', { dateStyle: 'full', timeZone: 'Asia/Kolkata' }).format(now)
  const modules = navItemsFor(user.role).filter((item) => item.to !== '/')

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted-foreground">{today}</p>
        <h1 className="text-2xl font-semibold tracking-tight">
          {`${greeting(now)}, ${user.role === 'DOCTOR' ? user.fullName : user.fullName.split(' ')[0]}`}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Signed in as <Badge variant="secondary">{roleLabels[user.role]}</Badge>
        </p>
      </div>

      <section aria-labelledby="modules-heading" className="flex flex-col gap-3">
        <h2 id="modules-heading" className="text-sm font-medium text-muted-foreground">
          Your modules
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((item) => (
            <Link key={item.to} to={item.to} className="group rounded-xl focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <Card className="h-full transition-colors group-hover:border-primary/40">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <item.icon className="size-4 text-primary" aria-hidden />
                    {item.label}
                  </CardTitle>
                  <CardDescription>{item.phase ? `Coming in Phase ${item.phase}` : 'Available'}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
