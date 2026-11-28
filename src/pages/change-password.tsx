import { useQueryClient } from '@tanstack/react-query'
import { KeyRound, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Field } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { PASSWORD_HINT, PASSWORD_RULE } from './staff/staff-page'

export function ChangePasswordPage() {
  const { user, logout, replaceToken } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const forced = user?.mustChangePassword

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!PASSWORD_RULE.test(next)) return setError(PASSWORD_HINT)
    if (next !== confirm) return setError('The new passwords do not match')
    if (next === current) return setError('Choose a password different from the current one')
    setSaving(true)
    try {
      // Other devices are signed out; this one gets a fresh token.
      const { accessToken } = await api<{ accessToken: string }>('/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword: current, newPassword: next }) })
      replaceToken(accessToken)
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] })
      toast.success('Password changed. You were signed out on other devices.')
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change password')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex justify-center pt-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <KeyRound className="size-4 text-primary" aria-hidden /> {forced ? 'Choose your password' : 'Change password'}
          </CardTitle>
          <CardDescription>{forced ? 'You signed in with a temporary password. Choose your own to continue.' : PASSWORD_HINT}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
            <Field label={forced ? 'Temporary password' : 'Current password'} htmlFor="cp-current">
              <Input id="cp-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} autoFocus />
            </Field>
            <Field label="New password" htmlFor="cp-new" hint={PASSWORD_HINT}>
              <Input id="cp-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
            </Field>
            <Field label="Confirm new password" htmlFor="cp-confirm">
              <Input id="cp-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </Field>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit" disabled={saving || !current || !next}>
              {saving && <Loader2 className="animate-spin" aria-hidden />}
              Save password
            </Button>
            {forced && (
              <Button type="button" variant="ghost" onClick={logout}>
                Sign out
              </Button>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
