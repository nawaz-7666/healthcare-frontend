/** Base URL of the backend API, e.g. https://vithara-api.onrender.com/api */
export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api').replace(/\/$/, '')

const TOKEN_KEY = 'vithara.token'

/**
 * The access token lives in sessionStorage: it is cleared when the browser tab closes,
 * which suits shared computers at the reception desk.
 */
export const tokenStore = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (token: string) => sessionStorage.setItem(TOKEN_KEY, token),
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  readonly status: number
  readonly details: unknown

  constructor(status: number, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.details = details
  }
}

/** Called when the API says the token is no longer valid (expired, user deactivated...). */
let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const token = tokenStore.get()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your internet connection and try again.')
  }

  if (response.status === 204) return undefined as T
  const body = await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 401 && token) onUnauthorized?.()
    throw new ApiError(response.status, errorMessage(response.status, body), body)
  }
  return body as T
}

function errorMessage(status: number, body: unknown): string {
  const message = (body as { message?: unknown } | null)?.message
  if (Array.isArray(message)) return message.join('\n')
  if (typeof message === 'string' && message) return message
  if (status === 429) return 'Too many attempts. Please wait a minute and try again.'
  if (status === 403) return 'You do not have permission to do this.'
  if (status >= 500) return 'Something went wrong on the server. Please try again.'
  return `Request failed (${status})`
}
