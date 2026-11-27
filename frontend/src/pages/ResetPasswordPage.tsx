import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Eye, EyeOff, Lock } from 'lucide-react'
import { AxiosError } from 'axios'
import { Button, Input, Label, toast } from '@/components/ui'
import { Logo } from '@/components/Logo'
import { confirmPasswordReset } from '@/api/auth'

const schema = z
  .object({
    new_password: z.string().min(8, 'Password must be at least 8 characters'),
    new_password2: z.string().min(1, 'Please confirm your password'),
  })
  .refine((values) => values.new_password === values.new_password2, {
    message: 'Passwords do not match',
    path: ['new_password2'],
  })
type FormValues = z.infer<typeof schema>

function firstMessage(data: Record<string, unknown>, key: string): string | null {
  const value = data[key]
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0]
  return null
}

/** /reset-password — consumes the uid/token link emailed by the API. */
export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const uid = params.get('uid') ?? ''
  const token = params.get('token') ?? ''
  const [showPassword, setShowPassword] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { new_password: '', new_password2: '' },
  })

  const validLink = Boolean(uid && token)

  const onSubmit = async (values: FormValues) => {
    setServerError(null)
    try {
      await confirmPasswordReset({
        uid,
        token,
        new_password: values.new_password,
        new_password2: values.new_password2,
      })
      setDone(true)
      toast.success('Password reset. You can now sign in.')
    } catch (err) {
      if (err instanceof AxiosError && err.response) {
        const data = err.response.data as Record<string, unknown>
        let mapped = false
        for (const key of ['new_password', 'new_password2'] as const) {
          const message = firstMessage(data, key)
          if (message) {
            setError(key, { message })
            mapped = true
          }
        }
        setServerError(
          firstMessage(data, 'token')
          ?? (mapped ? null : 'This reset link is invalid or has expired.'),
        )
      } else {
        setServerError('Unexpected error. Please try again.')
      }
    }
  }

  if (done) {
    return (
      <div className="animate-fade-in mx-auto flex min-h-[70vh] max-w-md flex-col justify-center py-10">
        <div className="mb-8 text-center">
          <Logo />
        </div>
        <div className="space-y-4 rounded-lg border border-ink-border bg-ink-surface p-6 text-center sm:p-8">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-red/10 text-brand-red">
            <Lock className="h-6 w-6" aria-hidden />
          </span>
          <h1 className="text-lg font-bold text-pure-white">Password updated</h1>
          <p className="text-sm text-muted-white">You can now sign in with your new password.</p>
          <Link to="/login" className="inline-block text-sm font-semibold text-brand-red hover:underline">
            Go to sign in
          </Link>
        </div>
      </div>
    )
  }

  if (!validLink) {
    return (
      <div className="animate-fade-in mx-auto flex min-h-[70vh] max-w-md flex-col justify-center py-10">
        <div className="mb-8 text-center">
          <Logo />
        </div>
        <div className="space-y-4 rounded-lg border border-brand-red/40 bg-brand-red/10 p-6 text-center sm:p-8">
          <h1 className="text-lg font-bold text-pure-white">Invalid reset link</h1>
          <p className="text-sm text-muted-white">
            This link is missing its token. Request a new one to continue.
          </p>
          <Link to="/forgot-password" className="inline-block text-sm font-semibold text-brand-red hover:underline">
            Request a new link
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="animate-fade-in mx-auto flex min-h-[70vh] max-w-md flex-col justify-center py-10">
      <div className="mb-8 text-center">
        <Logo />
        <h1 className="mt-6 text-2xl font-bold tracking-tight">Choose a new password</h1>
        <p className="mt-1 text-sm text-muted-white">Use at least 8 characters.</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 rounded-lg border border-ink-border bg-ink-surface p-6 sm:p-8" noValidate>
        {serverError && (
          <div role="alert" className="rounded-lg border border-brand-red/40 bg-brand-red/10 px-4 py-3 text-sm text-brand-red">
            {serverError}
          </div>
        )}

        <div>
          <Label htmlFor="reset-new-password">New password</Label>
          <Input
            id="reset-new-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            autoFocus
            aria-invalid={!!errors.new_password}
            {...register('new_password')}
          />
          {errors.new_password && (
            <p className="mt-1.5 text-xs text-brand-red">{errors.new_password.message}</p>
          )}
        </div>

        <div>
          <Label htmlFor="reset-new-password2">Confirm new password</Label>
          <div className="relative">
            <Input
              id="reset-new-password2"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              aria-invalid={!!errors.new_password2}
              className="pr-11"
              {...register('new_password2')}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-hint-white transition hover:text-white"
            >
              {showPassword
                ? <EyeOff className="h-5 w-5" aria-hidden />
                : <Eye className="h-5 w-5" aria-hidden />}
            </button>
          </div>
          {errors.new_password2 && (
            <p className="mt-1.5 text-xs text-brand-red">{errors.new_password2.message}</p>
          )}
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          <Lock className="h-5 w-5" aria-hidden />
          {isSubmitting ? 'Updating…' : 'Reset password'}
        </Button>

        <p className="text-center text-sm text-muted-white">
          <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-brand-red hover:underline">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back to sign in
          </Link>
        </p>
      </form>
    </div>
  )
}
