import { Construction } from 'lucide-react'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function ComingSoonPage({ title, phase }: { title: string; phase?: number }) {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Construction className="size-4 text-primary" aria-hidden /> Under construction
          </CardTitle>
          <CardDescription>This module is planned for {phase ? `Phase ${phase}` : 'a later phase'} of the build.</CardDescription>
        </CardHeader>
      </Card>
    </div>
  )
}
