import { API_URL, ApiError, tokenStore } from './api'

/** Downloads a file from the API with the staff member's token (e.g. a CSV export). */
export async function downloadFile(path: string, fallbackName: string) {
  const token = tokenStore.get()
  const response = await fetch(`${API_URL}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const message = (body as { message?: unknown } | null)?.message
    throw new ApiError(response.status, Array.isArray(message) ? message.join('\n') : typeof message === 'string' ? message : 'Download failed')
  }
  const name = response.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1] ?? fallbackName
  const url = URL.createObjectURL(await response.blob())
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
