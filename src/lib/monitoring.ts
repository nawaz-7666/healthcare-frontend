import * as Sentry from '@sentry/react'

/**
 * Browser error monitoring. Off unless VITE_SENTRY_DSN is set at build time.
 * No breadcrumbs (they would record clicks, URLs and console output), no request data, only the staff id.
 */
const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined

const PHONE = /(?<!\d)(\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g
const scrub = (s?: string) => s?.split('\n')[0].slice(0, 300).replace(EMAIL, '[email]').replace(PHONE, '[phone]')

export function initMonitoring() {
  if (!dsn) return
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    tracesSampleRate: 0,
    dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
    beforeBreadcrumb: () => null,
    beforeSend(event) {
      if (event.request?.url) event.request = { url: event.request.url.split('?')[0] }
      event.user = event.user?.id ? { id: event.user.id } : undefined
      delete event.extra
      event.message = scrub(event.message)
      for (const ex of event.exception?.values ?? []) ex.value = scrub(ex.value)
      return event
    },
  })
}

export function setMonitoringUser(id: string | null) {
  if (dsn) Sentry.setUser(id ? { id } : null)
}

export function reportError(error: unknown) {
  if (dsn) Sentry.captureException(error)
}
