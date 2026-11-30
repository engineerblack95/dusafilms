import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate } from 'react-router-dom'
import { AxiosError } from 'axios'
import { Eye, EyeOff, Lock, LogOut, Save, User } from 'lucide-react'
import {
  Button, Card, CardBody, Input, Label, SectionHeading, toast,
} from '@/components/ui'
import { changePassword, updateSettings } from '@/api/auth'
import { useAuthStore } from '@/store/authStore'
import { getApiErrorMessage } from '@/lib/apiErrors'

const profileSchema = z.object({
  username: z
    .string()
    .min(3, 'At least 3 characters')
    .max(30, 'At most 30 characters')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Letters, numbers, dots, dashes and underscores only'),
  email: z.string().email('Enter a valid email address'),
  first_name: z.string().max(30, 'At most 30 characters').optional().or(z.literal('')),
  last_name: z.string().max(30, 'At most 30 characters').optional().or(z.literal('')),
})
type ProfileValues = z.infer<typeof profileSchema>

const passwordSchema = z
  .object({
    current_password: z.string().min(1, 'Enter your current password'),
    new_password: z.string().min(8, 'Password must be at least 8 characters'),
    new_password2: z.string().min(1, 'Please confirm your password'),
  })
  .refine((values) => values.new_password === values.new_password2, {
    message: 'Passwords do not match',
    path: ['new_password2'],
  })
type PasswordValues = z.infer<typeof passwordSchema>

function firstMessage(data: Record<string, unknown>, key: string): string | null {
  const value = data[key]
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0]
  return null
}

function serverDetail(error: unknown, fallback: string): string {
  return getApiErrorMessage(error, fallback)
}

function ProfileForm() {
  const { user, setUser } = useAuthStore()
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { username: '', email: '', first_name: '', last_name: '' },
  })

  useEffect(() => {
    if (!user) return
    reset({
      username: user.username,
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name,
    })
  }, [user, reset])

  if (!user) return null

  const onSubmit = async (values: ProfileValues) => {
    setServerError(null)
    try {
      const updated = await updateSettings({
        username: values.username,
        email: values.email,
        first_name: values.first_name || '',
        last_name: values.last_name || '',
      })
      // /auth/settings/ intentionally omits is_staff; preserve it locally so
      // the admin link and staff badge survive a profile save.
      setUser({ ...updated, is_staff: user.is_staff })
      reset({
        username: updated.username,
        email: updated.email,
        first_name: updated.first_name,
        last_name: updated.last_name,
      })
      toast.success('Profile settings saved.')
    } catch (err) {
      if (err instanceof AxiosError && err.response) {
        const data = err.response.data as Record<string, unknown>
        let mapped = false
        for (const key of ['username', 'email'] as const) {
          const message = firstMessage(data, key)
          if (message) {
            setError(key, { message })
            mapped = true
          }
        }
        if (!mapped) {
          setServerError(serverDetail(err, 'Could not save your settings.'))
        }
      } else {
        setServerError('Unexpected error. Please try again.')
      }
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      {serverError && (
        <div role="alert" className="rounded-lg border border-brand-red/40 bg-brand-red/10 px-4 py-3 text-sm text-brand-red">
          {serverError}
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Label htmlFor="settings-first">First name</Label>
          <Input id="settings-first" autoComplete="given-name" aria-invalid={!!errors.first_name} {...register('first_name')} />
          {errors.first_name && <p className="mt-1.5 text-xs text-brand-red">{errors.first_name.message}</p>}
        </div>
        <div>
          <Label htmlFor="settings-last">Last name</Label>
          <Input id="settings-last" autoComplete="family-name" aria-invalid={!!errors.last_name} {...register('last_name')} />
          {errors.last_name && <p className="mt-1.5 text-xs text-brand-red">{errors.last_name.message}</p>}
        </div>
      </div>

      <div>
        <Label htmlFor="settings-username">Username</Label>
        <Input id="settings-username" autoComplete="username" aria-invalid={!!errors.username} {...register('username')} />
        {errors.username && <p className="mt-1.5 text-xs text-brand-red">{errors.username.message}</p>}
      </div>

      <div>
        <Label htmlFor="settings-email">Email address</Label>
        <Input id="settings-email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register('email')} />
        {errors.email && <p className="mt-1.5 text-xs text-brand-red">{errors.email.message}</p>}
      </div>

      <Button type="submit" disabled={isSubmitting || !isDirty}>
        <Save className="h-4 w-4" aria-hidden />
        {isSubmitting ? 'Saving…' : 'Save changes'}
      </Button>
    </form>
  )
}

function PasswordForm() {
  const [showPasswords, setShowPasswords] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { current_password: '', new_password: '', new_password2: '' },
  })

  const onSubmit = async (values: PasswordValues) => {
    setServerError(null)
    try {
      await changePassword(values)
      reset()
      toast.success('Password changed.')
    } catch (err) {
      if (err instanceof AxiosError && err.response) {
        const data = err.response.data as Record<string, unknown>
        let mapped = false
        for (const key of ['current_password', 'new_password', 'new_password2'] as const) {
          const message = firstMessage(data, key)
          if (message) {
            setError(key, { message })
            mapped = true
          }
        }
        if (!mapped) {
          setServerError(serverDetail(err, 'Could not change your password.'))
        }
      } else {
        setServerError('Unexpected error. Please try again.')
      }
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      {serverError && (
        <div role="alert" className="rounded-lg border border-brand-red/40 bg-brand-red/10 px-4 py-3 text-sm text-brand-red">
          {serverError}
        </div>
      )}

      <div>
        <Label htmlFor="settings-current-password">Current password</Label>
        <Input
          id="settings-current-password"
          type={showPasswords ? 'text' : 'password'}
          autoComplete="current-password"
          aria-invalid={!!errors.current_password}
          {...register('current_password')}
        />
        {errors.current_password && <p className="mt-1.5 text-xs text-brand-red">{errors.current_password.message}</p>}
      </div>

      <div>
        <Label htmlFor="settings-new-password">New password</Label>
        <Input
          id="settings-new-password"
          type={showPasswords ? 'text' : 'password'}
          autoComplete="new-password"
          aria-invalid={!!errors.new_password}
          {...register('new_password')}
        />
        {errors.new_password && <p className="mt-1.5 text-xs text-brand-red">{errors.new_password.message}</p>}
        <p className="mt-1.5 text-xs text-hint-white">Minimum 8 characters.</p>
      </div>

      <div>
        <Label htmlFor="settings-new-password2">Confirm new password</Label>
        <div className="relative">
          <Input
            id="settings-new-password2"
            type={showPasswords ? 'text' : 'password'}
            autoComplete="new-password"
            aria-invalid={!!errors.new_password2}
            className="pr-11"
            {...register('new_password2')}
          />
          <button
            type="button"
            onClick={() => setShowPasswords((value) => !value)}
            aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-hint-white transition hover:text-white"
          >
            {showPasswords
              ? <EyeOff className="h-5 w-5" aria-hidden />
              : <Eye className="h-5 w-5" aria-hidden />}
          </button>
        </div>
        {errors.new_password2 && <p className="mt-1.5 text-xs text-brand-red">{errors.new_password2.message}</p>}
      </div>

      <Button type="submit" disabled={isSubmitting}>
        <Lock className="h-4 w-4" aria-hidden />
        {isSubmitting ? 'Updating…' : 'Change password'}
      </Button>
    </form>
  )
}

/** /settings — protected account settings for the signed-in user. */
export default function SettingsPage() {
  const { logout } = useAuthStore()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    toast.info('Signed out.')
    navigate('/')
  }

  return (
    <div className="animate-fade-in mx-auto max-w-2xl space-y-8 py-4">
      <SectionHeading title="Settings" />

      <Card>
        <CardBody className="space-y-5 p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-red/10 text-brand-red">
              <User className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h2 className="text-lg font-bold text-pure-white">Profile details</h2>
              <p className="text-xs text-muted-white">How your account appears across Dusafilms.</p>
            </div>
          </div>
          <ProfileForm />
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-5 p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-red/10 text-brand-red">
              <Lock className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h2 className="text-lg font-bold text-pure-white">Password</h2>
              <p className="text-xs text-muted-white">Use at least 8 characters for your new password.</p>
            </div>
          </div>
          <PasswordForm />
        </CardBody>
      </Card>

      <Card>
        <CardBody className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-pure-white">Session</h2>
            <p className="text-xs text-muted-white">Sign out of this device.</p>
          </div>
          <Button variant="secondary" onClick={handleLogout}>
            <LogOut className="h-4 w-4" aria-hidden /> Sign out
          </Button>
        </CardBody>
      </Card>
    </div>
  )
}
