import { TriangleAlert } from 'lucide-react'
import { useEffect } from 'react'
import { isRouteErrorResponse, useRouteError } from 'react-router'
import { Button } from '@/components/ui/button'
import { reportError } from '@/lib/monitoring'

/** Shown instead of a blank screen when a page crashes. The error is reported (without patient data). */
export function RouteError() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404
  // A new deploy renames page files; an old tab then fails to load a page — a reload fixes it.
  const staleBuild = error instanceof Error && /dynamically imported module|Importing a module script failed/i.test(error.message)

  useEffect(() => {
    if (!notFound && !staleBuild) reportError(error)
  }, [error, notFound, staleBuild])

  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-3 p-6 text-center">
      <TriangleAlert className="size-8 text-amber-600" aria-hidden />
      <h1 className="text-xl font-semibold">{notFound ? 'Page not found' : staleBuild ? 'A new version is available' : 'Something went wrong'}</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {staleBuild
          ? 'The app was updated. Reload to continue — nothing you saved is lost.'
          : 'Your saved work is safe. Try reloading the page. If this keeps happening, tell the administrator what you were doing.'}
      </p>
      <div className="flex gap-2">
        <Button onClick={() => window.location.reload()}>Reload</Button>
        <Button variant="outline" onClick={() => window.location.assign('/')}>
          Go to dashboard
        </Button>
      </div>
    </div>
  )
}
